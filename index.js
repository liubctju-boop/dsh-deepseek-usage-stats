import { DEEPSEEK_ROUTE, getDeepSeekUsage, normalizeTimezoneOffset } from './deepseek-usage.js'

export const name = 'deepseek-usage'
export const inject = ['deepseekAccount', 'webServer']

function jsonResponse(payload) {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  })
}

export function apply(ctx) {
  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: DEEPSEEK_ROUTE,
    auth: 'required',
    resource: async (request) => {
      let payload
      try {
        const url = new URL(request.url)
        const locale = (url.searchParams.get('locale') ?? 'en').slice(0, 32)
        payload = await getDeepSeekUsage(ctx.deepseekAccount, {
          signal: request.signal,
          timezoneOffsetSeconds: normalizeTimezoneOffset(url.searchParams.get('tz')),
          locale,
        })
      } catch (error) {
        // Never include a response body, credential, or request header here.
        ctx.logger?.warn?.('deepseek-usage: snapshot failed (%s)', error?.name ?? 'Error')
        payload = { ok: false, code: 'internal-error' }
      }
      return jsonResponse(payload)
    },
  }), 'deepseek-usage: snapshot route')
}
