import test from 'node:test'
import assert from 'node:assert/strict'

import {
  DEEPSEEK_ROUTE,
  buildUsageWindow,
  getDeepSeekUsage,
  normalizeByApiKeyUsage,
  normalizeMonthlyUsage,
  normalizeWallets,
} from '../deepseek-usage.js'
import { apply } from '../index.js'

const CAPTURED_AT = 1_798_257_176_000
const TZ = 28_800
const WINDOW = buildUsageWindow(CAPTURED_AT, TZ)

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  })
}

function envelope(bizData) {
  return { code: 0, msg: '', data: { biz_code: 0, biz_msg: '', biz_data: bizData } }
}

function byKeyFixtures() {
  const today = WINDOW.todayEpoch
  const yesterday = today - 86_400
  const outside = WINDOW.last30.startEpoch - 86_400
  const amount = envelope({
    series: [
      {
        model: 'deepseek-chat',
        buckets: [
          { time: yesterday, usage: { RESPONSE_TOKEN: 6, REQUEST: 1, PROMPT_CACHE_HIT_TOKEN: 50, PROMPT_CACHE_MISS_TOKEN: 20 } },
          { time: today, usage: { RESPONSE_TOKEN: 4, REQUEST: 2, PROMPT_CACHE_HIT_TOKEN: 100, PROMPT_CACHE_MISS_TOKEN: 10 } },
          { time: outside, usage: { RESPONSE_TOKEN: 999, REQUEST: 50, PROMPT_CACHE_HIT_TOKEN: 777 } },
        ],
      },
      {
        model: 'deepseek-reasoner',
        buckets: [{ time: today, usage: { RESPONSE_TOKEN: 3, REQUEST: 1, PROMPT_CACHE_HIT_TOKEN: 20, PROMPT_CACHE_MISS_TOKEN: 5 } }],
      },
    ],
    function_series: [{ model: 'tool-search', buckets: [{ time: today, usage: { FUNCTION_CALL: 3 } }] }],
  })
  const cost = envelope({
    data: [{
      currency: 'CNY',
      series: [
        { model: 'deepseek-chat', buckets: [{ time: yesterday, cost: '0.001' }, { time: today, cost: '0.0123' }, { time: outside, cost: '65' }] },
        { model: 'deepseek-reasoner', buckets: [{ time: today, cost: '0.0045' }] },
      ],
    }],
  })
  return { amount, cost }
}

function monthlyFixtures() {
  const usage = (hit, miss, response, requests) => [
    { type: 'PROMPT_TOKEN', amount: '0' },
    { type: 'PROMPT_CACHE_HIT_TOKEN', amount: String(hit) },
    { type: 'PROMPT_CACHE_MISS_TOKEN', amount: String(miss) },
    { type: 'RESPONSE_TOKEN', amount: String(response) },
    { type: 'REQUEST', amount: String(requests) },
  ]
  const amount = envelope({
    total: [],
    days: [
      { date: '2026-11-30', data: [{ model: 'deepseek-chat', usage: usage(99999, 99999, 99999, 100) }] },
      { date: '2026-12-01', data: [{ model: 'deepseek-chat', usage: usage(1000, 100, 20, 3) }] },
      { date: WINDOW.todayKey, data: [{ model: 'deepseek-chat', usage: usage(200, 50, 10, 2) }] },
    ],
  })
  const cost = envelope([{
    currency: 'CNY',
    total: [],
    days: [
      { date: '2026-11-30', data: [{ model: 'deepseek-chat', usage: [{ type: 'PROMPT_CACHE_HIT_TOKEN', amount: '99' }] }] },
      { date: '2026-12-01', data: [{ model: 'deepseek-chat', usage: [{ type: 'PROMPT_CACHE_HIT_TOKEN', amount: '0.1234' }] }] },
      { date: WINDOW.todayKey, data: [{ model: 'deepseek-chat', usage: [{ type: 'PROMPT_CACHE_HIT_TOKEN', amount: '0.0456' }] }] },
    ],
  }])
  return { amount, cost }
}

function monthlyRange() {
  return {
    startEpoch: WINDOW.month.startEpoch,
    endEpoch: WINDOW.month.endEpoch,
    timezoneOffsetSeconds: TZ,
  }
}

test('builds 30-day and month windows at the caller timezone', () => {
  assert.equal(WINDOW.todayKey, '2026-12-26')
  assert.equal(WINDOW.last30.startDate, '2026-11-27')
  assert.equal(WINDOW.last30.days, 30)
  assert.equal(WINDOW.month.startDate, '2026-12-01')
  assert.equal(WINDOW.month.days, 26)
  assert.equal(WINDOW.last30.startEpoch, 1_795_708_800)
  assert.equal(WINDOW.last30.endEpoch, 1_798_300_800)
})

test('normalizes DeepSeek wallet and bonus balances by currency', () => {
  assert.deepEqual(normalizeWallets(
    [{ currency: 'USD', balance: '1.25' }, { currency: 'CNY', balance: '10.50' }, { currency: 'CNY', balance: '0.01' }],
    [{ currency: 'CNY', balance: '0.2500000000' }],
  ), [
    { currency: 'CNY', paid: 10.51, bonus: 0.25, total: 10.76 },
    { currency: 'USD', paid: 1.25, bonus: 0, total: 1.25 },
  ])
  assert.deepEqual(normalizeWallets([], []), [])
})

test('aggregates by-api-key token, request, cost, model, and daily statistics', () => {
  const { amount, cost } = byKeyFixtures()
  const usage = normalizeByApiKeyUsage(amount, cost, {
    startEpoch: WINDOW.last30.startEpoch,
    endEpoch: WINDOW.last30.endEpoch,
    timezoneOffsetSeconds: TZ,
  })

  assert.equal(usage.period, 'last30')
  assert.equal(usage.currency, 'CNY')
  assert.equal(usage.daily.length, 30)
  assert.equal(usage.daily[0].date, '2026-11-27')
  assert.deepEqual(usage.daily.at(-1), { date: '2026-12-26', cost: 0.0168, tokens: 142, requests: 6 })
  assert.equal(usage.daily.at(-2).tokens, 76)
  assert.equal(usage.total.cost, 0.0178)
  assert.equal(usage.total.tokens, 218)
  assert.equal(usage.total.requests, 7)
  assert.equal(usage.total.cacheHitTokens, 170)
  assert.equal(usage.total.promptTokens, 205)
  assert.equal(usage.today.tokens, 142)
  assert.equal(usage.models[0].model, 'deepseek-chat')
  assert.equal(usage.models[0].tokens, 190)
  assert.equal(usage.models[1].model, 'deepseek-reasoner')
  assert.equal(usage.modelCount, 2)
  assert.ok(!JSON.stringify(usage).includes('deepseek-flash'))
})

test('normalizes the monthly fallback and ignores out-of-window dates', () => {
  const { amount, cost } = monthlyFixtures()
  const usage = normalizeMonthlyUsage(amount, cost, monthlyRange())
  assert.equal(usage.period, 'month')
  assert.equal(usage.daily.length, 26)
  assert.equal(usage.daily[0].date, '2026-12-01')
  assert.equal(usage.daily.at(-1).date, WINDOW.todayKey)
  assert.equal(usage.total.tokens, 1_380)
  assert.equal(usage.total.requests, 5)
  assert.equal(usage.total.cost, 0.169)
  assert.equal(usage.today.cost, 0.0456)
  assert.equal(usage.today.tokens, 260)
  assert.equal(usage.total.cacheHitTokens, 1_200)
  assert.equal(usage.total.promptTokens, 1_350)
})

test('classifies Platform authentication and malformed responses', () => {
  const { amount, cost } = byKeyFixtures()
  assert.throws(() => normalizeByApiKeyUsage(
    { code: 40003, msg: 'failed', data: null }, cost, monthlyRange(),
  ), (error) => error.code === 'unauthorized')
  assert.throws(() => normalizeByApiKeyUsage(
    { code: 0, data: { biz_code: 0, biz_data: [] } }, cost, monthlyRange(),
  ), (error) => error.code === 'invalid-response')
  assert.throws(() => normalizeByApiKeyUsage(
    amount, { code: 2, data: null }, monthlyRange(),
  ), (error) => error.code === 'upstream-error')
})

function accountService(overrides = {}) {
  const calls = { state: 0, balance: 0, session: 0, balanceClient: null }
  const service = {
    async getState() {
      calls.state += 1
      return {
        status: 'credential-stored',
        links: { usageUrl: 'https://platform.deepseek.com/usage', topUpUrl: 'https://platform.deepseek.com/top_up' },
      }
    },
    async getBalance(client) {
      calls.balance += 1
      calls.balanceClient = client
      return {
        status: 'ready',
        value: [{ currency: 'CNY', balance: '10.50' }, { currency: 'USD', balance: '1.25' }],
        bonusWallets: [{ currency: 'CNY', balance: '0.25' }],
      }
    },
    async getPlatformSession() {
      calls.session += 1
      return {
        origin: 'https://platform.deepseek.com',
        token: 'secret-platform-token',
        requestHeaders: { cookie: 'session-route=keep-me' },
      }
    },
    ...overrides,
  }
  return { service, calls }
}

function usageFetch(fixtures) {
  const requests = []
  const fetchImpl = async (url, init) => {
    requests.push({ url, init })
    const pathname = new URL(url).pathname
    if (pathname.endsWith('/api/v0/usage/by_api_key/amount')) return jsonResponse(fixtures.amount)
    if (pathname.endsWith('/api/v0/usage/by_api_key/cost')) return jsonResponse(fixtures.cost)
    throw new Error(`unexpected URL: ${url}`)
  }
  return { fetchImpl, requests }
}

test('reads balance and usage with the Platform token kept on the Host', async () => {
  const { service, calls } = accountService()
  const fixtures = byKeyFixtures()
  const { fetchImpl, requests } = usageFetch(fixtures)
  const result = await getDeepSeekUsage(service, {
    fetchImpl,
    now: () => CAPTURED_AT,
    timezoneOffsetSeconds: TZ,
    locale: 'zh',
  })

  assert.equal(result.ok, true)
  assert.deepEqual(result.snapshot.wallets, [
    { currency: 'CNY', paid: 10.5, bonus: 0.25, total: 10.75 },
    { currency: 'USD', paid: 1.25, bonus: 0, total: 1.25 },
  ])
  assert.equal(result.snapshot.usage.today.tokens, 142)
  assert.equal(result.snapshot.usage.period, 'last30')
  assert.equal(result.snapshot.usageUrl, 'https://platform.deepseek.com/usage')
  assert.equal(result.snapshot.usageError, null)
  assert.equal(result.snapshot.balanceUnavailable, false)
  assert.equal(result.snapshot.capturedAt, CAPTURED_AT)
  assert.equal(calls.balanceClient.timezoneOffsetSeconds, TZ)
  assert.equal(calls.balanceClient.locale, 'zh')
  assert.equal(calls.balanceClient.version, '0.3.0-rc.5')
  assert.equal(requests.length, 2)
  for (const { url, init } of requests) {
    const parsed = new URL(url)
    assert.equal(parsed.searchParams.get('start'), String(WINDOW.last30.startEpoch))
    assert.equal(parsed.searchParams.get('end'), String(WINDOW.last30.endEpoch))
    assert.equal(parsed.searchParams.get('tz'), String(TZ))
    assert.equal(init.headers['x-dsh-auth-token'], 'secret-platform-token')
    assert.equal(init.headers['x-client-platform'], 'web')
    assert.equal(init.headers['x-client-locale'], 'zh_CN')
    assert.equal(init.headers['x-client-timezone-offset'], String(TZ))
    assert.equal(init.headers.cookie, 'session-route=keep-me')
    assert.equal(init.redirect, 'manual')
  }
  const json = JSON.stringify(result)
  assert.ok(!json.includes('secret-platform-token'))
  assert.ok(!json.includes('keep-me'))
})

test('not-connected and failed sign-in paths do not query usage', async () => {
  let balanceCalls = 0
  const signedOut = await getDeepSeekUsage({
    getState: async () => ({ status: 'signed-out' }),
    getBalance: async () => { balanceCalls += 1 },
    getPlatformSession: async () => { throw new Error('should not be called') },
  }, { now: () => CAPTURED_AT })
  assert.deepEqual(signedOut, { ok: false, code: 'not-connected' })
  assert.equal(balanceCalls, 0)

  const expired = await getDeepSeekUsage({
    getState: async () => ({ status: 'credential-stored' }),
    getBalance: async () => null,
    getPlatformSession: async () => { throw new Error('should not be called') },
  }, { now: () => CAPTURED_AT })
  assert.deepEqual(expired, { ok: false, code: 'unauthorized' })
})

test('keeps usage when the balance query fails, and reports a failed usage query', async () => {
  const fixtures = byKeyFixtures()
  const { service } = accountService({ async getBalance() { return { status: 'failed' } } })
  const { fetchImpl } = usageFetch(fixtures)
  const partial = await getDeepSeekUsage(service, {
    fetchImpl, now: () => CAPTURED_AT, timezoneOffsetSeconds: TZ,
  })
  assert.equal(partial.ok, true)
  assert.equal(partial.snapshot.balanceUnavailable, true)
  assert.deepEqual(partial.snapshot.wallets, [])
  assert.equal(partial.snapshot.usage.today.tokens, 142)

  const normal = accountService()
  const failing = await getDeepSeekUsage(normal.service, {
    fetchImpl: async () => new Response('', { status: 503 }),
    now: () => CAPTURED_AT,
    timezoneOffsetSeconds: TZ,
  })
  assert.equal(failing.ok, true)
  assert.equal(failing.snapshot.usage, null)
  assert.equal(failing.snapshot.usageError, 'upstream-unavailable')
  assert.ok(failing.snapshot.wallets.length > 0)
})

test('falls back to the monthly usage windows when the per-key pair fails', async () => {
  const { service } = accountService()
  const month = monthlyFixtures()
  const requested = []
  const fetchImpl = async (url) => {
    const parsed = new URL(url)
    requested.push(parsed.pathname)
    if (parsed.pathname.includes('/by_api_key/')) return new Response('', { status: 404 })
    if (parsed.pathname.endsWith('/api/v0/usage/amount')) return jsonResponse(month.amount)
    if (parsed.pathname.endsWith('/api/v0/usage/cost')) return jsonResponse(month.cost)
    throw new Error(`unexpected URL: ${url}`)
  }
  const result = await getDeepSeekUsage(service, {
    fetchImpl,
    now: () => CAPTURED_AT,
    timezoneOffsetSeconds: TZ,
    locale: 'en',
  })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.usage.period, 'month')
  assert.equal(result.snapshot.usage.today.tokens, 260)
  assert.ok(requested.includes('/api/v0/usage/amount'))
  assert.ok(requested.includes('/api/v0/usage/cost'))
  assert.equal(requested.filter((path) => path.includes('/by_api_key/')).length, 2)
})

test('a slow usage request is reported as a timeout without losing the balance', async () => {
  const { service } = accountService()
  const result = await getDeepSeekUsage(service, {
    now: () => CAPTURED_AT,
    timezoneOffsetSeconds: TZ,
    timeoutMs: 15,
    fetchImpl: async (_url, init) => new Promise((_resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')), { once: true })
    }),
  })
  assert.equal(result.ok, true)
  assert.equal(result.snapshot.usage, null)
  assert.equal(result.snapshot.usageError, 'timeout')
})

test('the Host route is exact, authenticated, and never returns the account token', async () => {
  const routes = []
  const { service } = accountService()
  const amount = envelope({ series: [], function_series: [] })
  const cost = envelope([{ currency: 'CNY', series: [] }])
  const originalFetch = globalThis.fetch
  const seen = []
  try {
    globalThis.fetch = async (url, init) => {
      seen.push(String(url))
      if (String(url).includes('/by_api_key/amount')) return jsonResponse(amount)
      if (String(url).includes('/by_api_key/cost')) return jsonResponse(cost)
      throw new Error(`unexpected URL: ${url}`)
    }
    const ctx = {
      deepseekAccount: service,
      webServer: {
        register(route) {
          routes.push(route)
          return () => {}
        },
      },
      effect(callback) { return callback() },
      logger: { warn() {} },
    }
    apply(ctx)
    assert.equal(routes.length, 1)
    assert.equal(routes[0].kind, 'exact')
    assert.equal(routes[0].path, DEEPSEEK_ROUTE)
    assert.equal(routes[0].auth, 'required')

    const request = new Request(`http://127.0.0.1:59921${DEEPSEEK_ROUTE}?tz=28800&locale=zh`, {
      signal: new AbortController().signal,
    })
    const response = await routes[0].resource(request)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    const body = await response.json()
    assert.equal(body.ok, true)
    assert.equal(body.snapshot.usage.period, 'last30')
    assert.equal(body.snapshot.usage.daily.length, 30)
    assert.equal(seen.length, 2)
    assert.ok(seen.every((url) => url.includes('tz=28800')))
    const text = JSON.stringify(body)
    assert.ok(!text.includes('secret-platform-token'))
    assert.ok(!text.includes('keep-me'))
  } finally {
    globalThis.fetch = originalFetch
  }
})
