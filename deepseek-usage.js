/**
 * Host-side DeepSeek account and usage adapter.
 *
 * Wallet balances come through DSH's DeepSeekAccount service. Detailed usage
 * comes from the account's DeepSeek Platform session; the token stays on the
 * Host and is never placed in the snapshot returned to the browser.
 */

export const DEEPSEEK_ROUTE = '/plugin-deepseek-usage/snapshot'
export const DEEPSEEK_CLIENT_VERSION = '0.3.0-rc.5'

const SCOPE_DAYS = 30
const REQUEST_TIMEOUT_MS = 12_000
const MAX_RESPONSE_BYTES = 1024 * 1024
const MAX_RETRY_AFTER_MS = 15 * 60_000
const MAX_MODELS = 8

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function array(value) {
  return Array.isArray(value) ? value : []
}

function numberValue(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function roundCost(value) {
  return Number.isFinite(value) ? Math.round(value * 1e8) / 1e8 : 0
}

function safeModel(value) {
  if (typeof value !== 'string' || value.trim() === '') return 'unknown'
  return value.trim().slice(0, 120)
}

function usageError(code, extra = {}) {
  const error = new Error(code)
  error.name = 'DeepSeekUsageError'
  error.code = code
  Object.assign(error, extra)
  return error
}

export function failure(code, extra = {}) {
  return { ok: false, code, ...extra }
}

export function normalizeTimezoneOffset(value) {
  const parsed = numberValue(value)
  if (parsed === null) return -new Date().getTimezoneOffset() * 60
  return Math.max(-14 * 3600, Math.min(14 * 3600, Math.round(parsed)))
}

export function dateKeyFromEpoch(epochSeconds, timezoneOffsetSeconds) {
  return new Date((epochSeconds + timezoneOffsetSeconds) * 1000).toISOString().slice(0, 10)
}

function createDailyMap(startEpoch, endEpoch, timezoneOffsetSeconds) {
  const daily = new Map()
  for (let epoch = startEpoch; epoch < endEpoch; epoch += 86_400) {
    const date = dateKeyFromEpoch(epoch, timezoneOffsetSeconds)
    daily.set(date, { date, cost: 0, tokens: 0, requests: 0 })
  }
  return daily
}

/** Calendar windows in the caller's fixed UTC offset, matching the Platform usage API. */
export function buildUsageWindow(nowMs, timezoneOffsetSeconds) {
  const tz = normalizeTimezoneOffset(timezoneOffsetSeconds)
  const todayEpoch = Math.floor((Math.floor(nowMs / 1000) + tz) / 86_400) * 86_400 - tz
  const endEpoch = todayEpoch + 86_400
  const local = new Date(nowMs + tz * 1000)
  const year = local.getUTCFullYear()
  const month = local.getUTCMonth() + 1
  const monthStartEpoch = Math.floor(Date.UTC(year, month - 1, 1) / 1000) - tz
  const last30StartEpoch = todayEpoch - (SCOPE_DAYS - 1) * 86_400
  return {
    timezoneOffsetSeconds: tz,
    year,
    month,
    todayEpoch,
    todayKey: dateKeyFromEpoch(todayEpoch, tz),
    last30: {
      startEpoch: last30StartEpoch,
      endEpoch,
      startDate: dateKeyFromEpoch(last30StartEpoch, tz),
      endDate: dateKeyFromEpoch(todayEpoch, tz),
      days: SCOPE_DAYS,
    },
    month: {
      startEpoch: monthStartEpoch,
      endEpoch,
      startDate: dateKeyFromEpoch(monthStartEpoch, tz),
      endDate: dateKeyFromEpoch(todayEpoch, tz),
      days: Math.round((todayEpoch - monthStartEpoch) / 86_400) + 1,
    },
  }
}

/**
 * Convert the account service's normal/bonus wallet lists into at most one
 * paid, bonus, and total balance number per currency.
 */
export function normalizeWallets(normalWallets, bonusWallets) {
  const paid = new Map()
  const bonus = new Map()
  const add = (map, wallets) => {
    for (const wallet of array(wallets)) {
      if (!isObject(wallet) || typeof wallet.currency !== 'string') continue
      const amount = numberValue(wallet.balance)
      if (amount === null) continue
      const currency = wallet.currency.toUpperCase()
      map.set(currency, (map.get(currency) ?? 0) + amount)
    }
  }
  add(paid, normalWallets)
  add(bonus, bonusWallets)
  const currencies = [...new Set([...paid.keys(), ...bonus.keys()])]
  currencies.sort((a, b) => (a === 'CNY' ? -1 : b === 'CNY' ? 1 : a.localeCompare(b)))
  return currencies.map((currency) => {
    const paidValue = roundCost(paid.get(currency) ?? 0)
    const bonusValue = roundCost(bonus.get(currency) ?? 0)
    return {
      currency,
      paid: paidValue,
      bonus: bonusValue,
      total: roundCost(paidValue + bonusValue),
    }
  })
}

function readBizData(payload) {
  if (!isObject(payload)) throw usageError('invalid-response')
  const code = numberValue(payload.code)
  if (code !== null && code !== 0) {
    if (code === 40002 || code === 40003) throw usageError('unauthorized')
    throw usageError('upstream-error')
  }
  if (!isObject(payload.data)) throw usageError('invalid-response')
  const bizCode = numberValue(payload.data.biz_code)
  if (bizCode !== null && bizCode !== 0) {
    if (bizCode === 40002 || bizCode === 40003) throw usageError('unauthorized')
    throw usageError('upstream-error')
  }
  return payload.data.biz_data
}

function addAmounts(totals, usage) {
  let tokens = 0
  let requests = 0
  let cacheHitTokens = 0
  let responseTokens = 0
  if (isObject(usage)) {
    for (const [rawType, rawAmount] of Object.entries(usage)) {
      const amount = numberValue(rawAmount)
      if (amount === null) continue
      const type = rawType.toUpperCase()
      if (type === 'REQUEST') requests += amount
      else if (type.endsWith('_TOKEN')) {
        tokens += amount
        if (type === 'PROMPT_CACHE_HIT_TOKEN') cacheHitTokens += amount
        else if (type === 'RESPONSE_TOKEN') responseTokens += amount
      }
    }
  }
  tokens = Math.max(0, Math.round(tokens))
  requests = Math.max(0, Math.round(requests))
  cacheHitTokens = Math.min(tokens, Math.max(0, Math.round(cacheHitTokens)))
  responseTokens = Math.min(tokens, Math.max(0, Math.round(responseTokens)))
  totals.tokens += tokens
  totals.requests += requests
  totals.cacheHitTokens += cacheHitTokens
  totals.responseTokens += responseTokens
  return { tokens, requests, cacheHitTokens, responseTokens }
}

function addArrayAmounts(totals, usageList) {
  let tokens = 0
  let requests = 0
  let cacheHitTokens = 0
  let responseTokens = 0
  for (const item of array(usageList)) {
    if (!isObject(item)) continue
    const amount = numberValue(item.amount)
    if (amount === null) continue
    const type = typeof item.type === 'string' ? item.type.toUpperCase() : ''
    if (type === 'REQUEST') requests += amount
    else if (type.endsWith('_TOKEN')) {
      tokens += amount
      if (type === 'PROMPT_CACHE_HIT_TOKEN') cacheHitTokens += amount
      else if (type === 'RESPONSE_TOKEN') responseTokens += amount
    }
  }
  tokens = Math.max(0, Math.round(tokens))
  requests = Math.max(0, Math.round(requests))
  cacheHitTokens = Math.min(tokens, Math.max(0, Math.round(cacheHitTokens)))
  responseTokens = Math.min(tokens, Math.max(0, Math.round(responseTokens)))
  totals.tokens += tokens
  totals.requests += requests
  totals.cacheHitTokens += cacheHitTokens
  totals.responseTokens += responseTokens
  return { tokens, requests, cacheHitTokens, responseTokens }
}

function countFunctionCalls(usage) {
  if (!isObject(usage)) return 0
  let calls = 0
  for (const [rawType, rawAmount] of Object.entries(usage)) {
    if (!rawType.toUpperCase().endsWith('FUNCTION_CALL')) continue
    const amount = numberValue(rawAmount)
    if (amount !== null) calls += amount
  }
  return Math.max(0, Math.round(calls))
}

function bucketCost(bucket) {
  if (!isObject(bucket)) return null
  const raw = isObject(bucket.cost) ? (bucket.cost.value ?? bucket.cost.amount) : bucket.cost
  return numberValue(raw)
}

function costFromArray(usageList) {
  let cost = 0
  for (const item of array(usageList)) {
    if (!isObject(item)) continue
    const type = typeof item.type === 'string' ? item.type.toUpperCase() : ''
    if (type === 'REQUEST') continue
    const amount = numberValue(item.amount)
    if (amount !== null) cost += amount
  }
  return cost
}

function chooseCostBlockByKey(blocks, startEpoch, endEpoch) {
  const list = array(blocks).filter(isObject)
  if (list.length === 0) return null
  const hasActivity = (block) => array(block.series).some((series) => array(series.buckets).some((bucket) => {
    const time = numberValue(bucket?.time)
    const cost = bucketCost(bucket)
    return time !== null && time >= startEpoch && time < endEpoch && cost !== null && cost !== 0
  }))
  const active = list.filter(hasActivity)
  const candidates = active.length > 0 ? active : list
  return candidates.find((block) => String(block.currency).toUpperCase() === 'USD') ?? candidates[0]
}

function chooseCostBlockByDate(blocks, allowedDates) {
  const list = array(blocks).filter(isObject)
  if (list.length === 0) return null
  const activity = (block) => {
    let sum = 0
    for (const day of array(block.days)) {
      if (!isObject(day) || !allowedDates.has(day.date)) continue
      for (const model of array(day.data)) {
        sum += Math.abs(costFromArray(model?.usage))
      }
    }
    return sum
  }
  const active = list.filter((block) => activity(block) > 0)
  const candidates = active.length > 0 ? active : list
  return candidates.find((block) => String(block.currency).toUpperCase() === 'USD') ?? candidates[0]
}

function finishUsage(dailyMap, { period, currency, cacheHitTokens, responseTokens, models, modelCount }) {
  const daily = [...dailyMap.values()].map((day) => ({
    date: day.date,
    cost: roundCost(day.cost),
    tokens: Math.max(0, Math.round(day.tokens)),
    requests: Math.max(0, Math.round(day.requests)),
  }))
  const total = { cost: 0, tokens: 0, requests: 0 }
  for (const day of daily) {
    total.cost += day.cost
    total.tokens += day.tokens
    total.requests += day.requests
  }
  total.cost = roundCost(total.cost)
  const today = daily.length > 0
    ? { cost: daily[daily.length - 1].cost, tokens: daily[daily.length - 1].tokens, requests: daily[daily.length - 1].requests }
    : { cost: 0, tokens: 0, requests: 0 }
  const promptTokens = Math.max(0, total.tokens - Math.max(0, Math.round(responseTokens)))
  const topModels = array(models)
    .filter((model) => model.tokens > 0 || model.cost !== 0)
    .sort((left, right) => right.tokens - left.tokens || right.cost - left.cost || left.model.localeCompare(right.model))
    .slice(0, MAX_MODELS)
  return {
    period,
    currency: typeof currency === 'string' && currency.trim() !== '' ? currency.trim().toUpperCase() : 'CNY',
    daily,
    today,
    total: {
      cost: total.cost,
      tokens: total.tokens,
      requests: total.requests,
      cacheHitTokens: Math.min(total.tokens, Math.max(0, Math.round(cacheHitTokens))),
      promptTokens,
    },
    models: topModels,
    modelCount: Math.max(modelCount, topModels.length),
  }
}

function modelState(models, rawName) {
  const model = safeModel(rawName)
  let state = models.get(model)
  if (state === undefined) {
    state = { model, tokens: 0, cost: 0 }
    models.set(model, state)
  }
  return state
}

/** Parse the primary `by_api_key` usage pair for the last 30 local days. */
export function normalizeByApiKeyUsage(amountPayload, costPayload, range) {
  const amountBiz = readBizData(amountPayload)
  const costBiz = readBizData(costPayload)
  if (!isObject(amountBiz)) throw usageError('invalid-response')
  // The by-api-key cost endpoint wraps its currency blocks in `data`. The
  // monthly variant returns the block array directly, so accept both shapes.
  const costBlocks = Array.isArray(costBiz) ? costBiz : isObject(costBiz) ? array(costBiz.data) : null
  if (costBlocks === null) throw usageError('invalid-response')

  const tz = range.timezoneOffsetSeconds
  const daily = createDailyMap(range.startEpoch, range.endEpoch, tz)
  const totals = { tokens: 0, requests: 0, cacheHitTokens: 0, responseTokens: 0 }
  const models = new Map()
  const costBlock = chooseCostBlockByKey(costBlocks, range.startEpoch, range.endEpoch)

  for (const series of array(amountBiz.series)) {
    if (!isObject(series)) continue
    const state = modelState(models, series.model)
    for (const bucket of array(series.buckets)) {
      const time = numberValue(bucket?.time)
      if (time === null || time < range.startEpoch || time >= range.endEpoch) continue
      const entry = daily.get(dateKeyFromEpoch(time, tz))
      if (entry === undefined) continue
      const amounts = addAmounts(totals, bucket.usage)
      entry.tokens += amounts.tokens
      entry.requests += amounts.requests
      state.tokens += amounts.tokens
    }
  }

  for (const series of array(amountBiz.function_series)) {
    for (const bucket of array(series?.buckets)) {
      const time = numberValue(bucket?.time)
      if (time === null || time < range.startEpoch || time >= range.endEpoch) continue
      const entry = daily.get(dateKeyFromEpoch(time, tz))
      if (entry === undefined) continue
      entry.requests += countFunctionCalls(bucket.usage)
    }
  }

  for (const series of array(costBlock?.series)) {
    const state = modelState(models, series?.model)
    for (const bucket of array(series?.buckets)) {
      const time = numberValue(bucket?.time)
      if (time === null || time < range.startEpoch || time >= range.endEpoch) continue
      const cost = bucketCost(bucket)
      if (cost === null) continue
      const entry = daily.get(dateKeyFromEpoch(time, tz))
      if (entry === undefined) continue
      entry.cost += cost
      state.cost += cost
    }
  }

  const modelEntries = [...models.values()].map((model) => ({ ...model, cost: roundCost(model.cost) }))
  return finishUsage(daily, {
    period: 'last30',
    currency: costBlock?.currency,
    cacheHitTokens: totals.cacheHitTokens,
    responseTokens: totals.responseTokens,
    models: modelEntries,
    modelCount: modelEntries.length,
  })
}

/** Parse the monthly fallback (`/usage/amount` and `/usage/cost`). */
export function normalizeMonthlyUsage(amountPayload, costPayload, range) {
  const amountBiz = readBizData(amountPayload)
  const costBiz = readBizData(costPayload)
  if (!isObject(amountBiz)) throw usageError('invalid-response')
  const costBlocks = Array.isArray(costBiz) ? costBiz : isObject(costBiz) ? [costBiz] : []

  const tz = range.timezoneOffsetSeconds
  const daily = createDailyMap(range.startEpoch, range.endEpoch, tz)
  const allowedDates = new Set(daily.keys())
  const totals = { tokens: 0, requests: 0, cacheHitTokens: 0, responseTokens: 0 }
  const models = new Map()
  const costBlock = chooseCostBlockByDate(costBlocks, allowedDates)

  for (const day of array(amountBiz.days)) {
    if (!isObject(day) || typeof day.date !== 'string') continue
    const entry = daily.get(day.date)
    if (entry === undefined) continue
    for (const modelUsage of array(day.data)) {
      if (!isObject(modelUsage)) continue
      const state = modelState(models, modelUsage.model)
      const amounts = addArrayAmounts(totals, modelUsage.usage)
      entry.tokens += amounts.tokens
      entry.requests += amounts.requests
      state.tokens += amounts.tokens
    }
  }

  for (const day of array(costBlock?.days)) {
    if (!isObject(day) || typeof day.date !== 'string') continue
    const entry = daily.get(day.date)
    if (entry === undefined) continue
    for (const modelUsage of array(day.data)) {
      if (!isObject(modelUsage)) continue
      const state = modelState(models, modelUsage.model)
      const cost = costFromArray(modelUsage.usage)
      entry.cost += cost
      state.cost += cost
    }
  }

  const modelEntries = [...models.values()].map((model) => ({ ...model, cost: roundCost(model.cost) }))
  return finishUsage(daily, {
    period: 'month',
    currency: costBlock?.currency,
    cacheHitTokens: totals.cacheHitTokens,
    responseTokens: totals.responseTokens,
    models: modelEntries,
    modelCount: modelEntries.length,
  })
}

function usageLocale(locale) {
  return String(locale ?? '').toLowerCase().startsWith('zh') ? 'zh_CN' : 'en_US'
}

function usageHeaders(session, timezoneOffsetSeconds, locale) {
  return {
    ...(isObject(session.requestHeaders) ? session.requestHeaders : {}),
    accept: 'application/json',
    'x-client-bundle-id': '',
    'x-client-locale': usageLocale(locale),
    'x-client-platform': 'web',
    'x-client-timezone-offset': String(timezoneOffsetSeconds),
    'x-client-version': DEEPSEEK_CLIENT_VERSION,
    'x-dsh-auth-token': session.token,
    'user-agent': 'dsh-deepseek-usage-stats/1.0.0',
  }
}

function usageOrigin(session) {
  let origin
  try {
    origin = new URL(session.origin)
  } catch {
    throw usageError('invalid-response')
  }
  const loopback = origin.hostname === '127.0.0.1' || origin.hostname === 'localhost' || origin.hostname === '[::1]'
  if (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && loopback)) throw usageError('invalid-response')
  return origin.origin
}

function retryDelayFromHeaders(headers) {
  const raw = headers?.get?.('retry-after')
  if (typeof raw !== 'string' || raw.trim() === '') return null
  const seconds = Number(raw)
  if (Number.isFinite(seconds)) return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, Math.round(seconds * 1000)))
  const at = Date.parse(raw)
  if (Number.isFinite(at)) return Math.min(MAX_RETRY_AFTER_MS, Math.max(0, at - Date.now()))
  return null
}

async function readTextWithLimit(response, limit) {
  const declared = Number(response.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > limit) return null
  if (!response.body || typeof response.body.getReader !== 'function') {
    const text = await response.text()
    return new TextEncoder().encode(text).byteLength > limit ? null : text
  }
  const reader = response.body.getReader()
  const chunks = []
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      if (!(value instanceof Uint8Array)) continue
      total += value.byteLength
      if (total > limit) {
        try { await reader.cancel() } catch {}
        return null
      }
      chunks.push(value)
    }
  } finally {
    try { reader.releaseLock?.() } catch {}
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder().decode(merged)
}

async function fetchPlatformJson(session, path, params, { fetchImpl, signal, timeoutMs, timezoneOffsetSeconds, locale, now }) {
  const origin = usageOrigin(session)
  const url = new URL(path, origin)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value))
  const timeout = AbortSignal.timeout(timeoutMs)
  const requestSignal = signal === undefined ? timeout : AbortSignal.any([signal, timeout])
  let response
  try {
    response = await fetchImpl(url.href, {
      method: 'GET',
      headers: usageHeaders(session, timezoneOffsetSeconds, locale),
      redirect: 'manual',
      signal: requestSignal,
    })
  } catch {
    if (timeout.aborted) throw usageError('timeout')
    throw usageError('network')
  }

  if (response.status === 401 || response.status === 403) throw usageError('unauthorized')
  if (response.status === 429) {
    throw usageError('rate-limited', { retryAfterMs: retryDelayFromHeaders(response.headers) })
  }
  if (response.status >= 500) throw usageError('upstream-unavailable', { httpStatus: response.status })
  if (!response.ok) throw usageError('upstream-error', { httpStatus: response.status })

  let text
  try {
    text = await readTextWithLimit(response, MAX_RESPONSE_BYTES)
  } catch {
    throw usageError('network')
  }
  if (text === null) throw usageError('invalid-response')
  let payload
  try {
    payload = JSON.parse(text)
  } catch {
    throw usageError('invalid-response')
  }
  return payload
}

async function requestUsage(session, window, options) {
  const base = {
    fetchImpl: options.fetchImpl,
    signal: options.signal,
    timeoutMs: options.timeoutMs,
    timezoneOffsetSeconds: window.timezoneOffsetSeconds,
    locale: options.locale,
    now: options.now,
  }
  try {
    const [amount, cost] = await Promise.all([
      fetchPlatformJson(session, '/api/v0/usage/by_api_key/amount', {
        start: window.last30.startEpoch,
        end: window.last30.endEpoch,
        tz: window.timezoneOffsetSeconds,
      }, base),
      fetchPlatformJson(session, '/api/v0/usage/by_api_key/cost', {
        start: window.last30.startEpoch,
        end: window.last30.endEpoch,
        tz: window.timezoneOffsetSeconds,
      }, base),
    ])
    return normalizeByApiKeyUsage(amount, cost, {
      startEpoch: window.last30.startEpoch,
      endEpoch: window.last30.endEpoch,
      timezoneOffsetSeconds: window.timezoneOffsetSeconds,
    })
  } catch (primaryError) {
    if (primaryError?.code === 'unauthorized' || options.signal?.aborted) throw primaryError
    try {
      const [amount, cost] = await Promise.all([
        fetchPlatformJson(session, '/api/v0/usage/amount', { month: window.month, year: window.year }, base),
        fetchPlatformJson(session, '/api/v0/usage/cost', { month: window.month, year: window.year }, base),
      ])
      return normalizeMonthlyUsage(amount, cost, {
        startEpoch: window.month.startEpoch,
        endEpoch: window.month.endEpoch,
        timezoneOffsetSeconds: window.timezoneOffsetSeconds,
      })
    } catch (fallbackError) {
      if (fallbackError?.code === 'unauthorized') throw fallbackError
      throw primaryError
    }
  }
}

function safeUsageUrl(value) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (url.username || url.password) return null
    return url.href
  } catch {
    return null
  }
}

/**
 * Read the signed-in DeepSeek account's wallets and its usage statistics.
 * Calls the official DSH account service for balance and the account's
 * Platform session for the usage API; neither token leaves the Host.
 */
export async function getDeepSeekUsage(deepseekAccount, {
  now = Date.now,
  fetchImpl = globalThis.fetch,
  signal,
  timezoneOffsetSeconds,
  locale = 'en',
  timeoutMs = REQUEST_TIMEOUT_MS,
} = {}) {
  const capturedAt = now()
  const tz = normalizeTimezoneOffset(timezoneOffsetSeconds)

  let state
  try {
    state = await deepseekAccount.getState()
  } catch {
    return failure('account-unavailable')
  }
  if (!isObject(state) || state.status !== 'credential-stored') return failure('not-connected')

  const client = {
    version: DEEPSEEK_CLIENT_VERSION,
    locale: String(locale ?? 'en'),
    timezoneOffsetSeconds: tz,
  }
  let balance
  try {
    balance = await deepseekAccount.getBalance(client)
  } catch {
    return failure('account-unavailable')
  }
  if (balance === null) return failure('unauthorized')

  let wallets = []
  let balanceUnavailable = false
  if (isObject(balance) && balance.status === 'ready') {
    wallets = normalizeWallets(balance.value, balance.bonusWallets)
    if (wallets.length === 0) balanceUnavailable = true
  } else {
    balanceUnavailable = true
  }

  let session = null
  try {
    session = await deepseekAccount.getPlatformSession()
  } catch {
    session = null
  }

  let usage = null
  let usageError = null
  if (isObject(session) && typeof session.token === 'string' && session.token !== ''
    && typeof session.origin === 'string') {
    try {
      const window = buildUsageWindow(capturedAt, tz)
      usage = await requestUsage(session, window, {
        fetchImpl, signal, timeoutMs, locale: client.locale, now,
      })
    } catch (error) {
      usageError = typeof error?.code === 'string' ? error.code : 'upstream-error'
    }
  } else {
    usageError = 'unauthorized'
  }

  if (usage === null && balanceUnavailable) return failure(usageError ?? 'upstream-error')

  return {
    ok: true,
    snapshot: {
      capturedAt,
      timezoneOffsetSeconds: tz,
      balanceUnavailable,
      wallets,
      usage,
      usageError,
      usageUrl: safeUsageUrl(state?.links?.usageUrl),
    },
  }
}
