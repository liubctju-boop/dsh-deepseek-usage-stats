window.__ModuleLoader__.load({
  id: 'dsh-deepseek-usage-stats',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')
    const h = React.createElement
    const { useCallback, useEffect, useId, useRef, useState } = React

    const NS = 'dsh-deepseek-usage-stats'
    const ENDPOINT = '/plugin-deepseek-usage/snapshot'
    const POLL_MS = 60_000
    const CLOCK_MS = 30_000
    const FOCUS_REFRESH_MS = 30_000

    const ZH = {
      title: 'DeepSeek 用量',
      loading: '正在读取用量…',
      refreshing: '正在刷新…',
      refresh: '刷新',
      close: '关闭',
      loadingHint: '正在读取 DeepSeek 账户余额与用量。',
      stale: '过期',
      staleHint: '这是上次成功获取的数据。',
      notConnected: '未登录',
      notConnectedHint: '尚未在 DSH 中登录 DeepSeek。请在「设置 → 账号与余额」中登录。',
      unauthorized: '登录已失效',
      unauthorizedHint: '请在「设置 → 账号与余额」中重新登录 DeepSeek。',
      accountUnavailable: '无法读取账户',
      accountUnavailableHint: 'DSH 的 DeepSeek 账户服务暂时不可用，请稍后重试。',
      rateLimited: '接口暂时限流',
      rateLimitedHint: 'DeepSeek 用量接口正在限流，稍后会自动重试。',
      upstreamUnavailable: '服务暂时不可用',
      upstreamUnavailableHint: 'DeepSeek 服务暂时不可用，稍后会自动重试。',
      upstreamError: '用量查询失败',
      upstreamErrorHint: 'DeepSeek 用量接口返回了错误，稍后会自动重试。',
      timeout: '查询超时',
      timeoutHint: '请求超时，稍后会自动重试。',
      network: '无法连接 DeepSeek 服务',
      networkHint: '无法连接 DeepSeek 用量接口，请检查网络后重试。',
      clientNetwork: '无法连接到 DSH 后台',
      clientNetworkHint: '请确认 DSH 正在运行，然后重试。',
      invalidResponse: '用量响应异常',
      invalidResponseHint: '接口返回了无法识别的数据，稍后会自动重试。',
      internalError: '获取用量失败',
      internalErrorHint: 'DSH 后台处理请求时出错，请稍后重试。',
      hostAuth: 'DSH 登录状态已失效',
      hostAuthHint: '请重新登录当前 DSH Host，然后刷新页面。',
      hostHttp: 'DSH 后台错误（{status}）',
      hostHttpHint: '请稍后重试。',
      genericError: '获取用量失败',
      genericErrorHint: '稍后会自动重试。',
      usageUnavailable: '用量明细暂时不可用',
      usageUnavailableShort: '用量不可用',
      balanceUnavailable: '余额暂时不可用',
      balanceUnavailableHint: '用量仍可查看，余额稍后会自动重试。',
      balance: '余额',
      paidBalance: '充值余额',
      bonusBalance: '赠金余额',
      today: '今日',
      last30: '近 30 天',
      thisMonth: '本月',
      tokensUnit: '{value} tok',
      requests: '{n} 次请求',
      cacheHit: '缓存命中 {percent}%',
      dailySpendLast30: '每日花费 · 近 30 天',
      dailySpendMonth: '每日花费 · 本月',
      dailySpendPeak: '最高 {amount}',
      chartAria: '每日花费：总计 {total}，最高 {peak}',
      modelsTitle: '模型用量',
      moreModels: '另有 {n} 个模型',
      updatedAt: '更新于 {time}',
      notUpdated: '尚未更新',
      officialUsage: '官方用量',
      summaryToday: '今日 {amount}',
      summaryBalance: '余额 {amount}',
      noUsage: '没有可显示的用量明细。',
    }

    const EN = {
      title: 'DeepSeek usage',
      loading: 'Loading usage…',
      refreshing: 'Refreshing…',
      refresh: 'Refresh',
      close: 'Close',
      loadingHint: 'Reading your DeepSeek account balance and usage.',
      stale: 'Outdated',
      staleHint: 'Showing the last successful result.',
      notConnected: 'Not connected',
      notConnectedHint: 'DeepSeek is not signed in to DSH. Sign in under Settings → Account & balance.',
      unauthorized: 'Sign-in expired',
      unauthorizedHint: 'Sign in to DeepSeek again under Settings → Account & balance.',
      accountUnavailable: 'Could not read account',
      accountUnavailableHint: 'The DSH DeepSeek account service is unavailable right now. Try again shortly.',
      rateLimited: 'Rate limited',
      rateLimitedHint: 'The DeepSeek usage endpoint is rate limiting requests; it will retry automatically.',
      upstreamUnavailable: 'Service unavailable',
      upstreamUnavailableHint: 'DeepSeek is temporarily unavailable; it will retry automatically.',
      upstreamError: 'Usage request failed',
      upstreamErrorHint: 'The DeepSeek usage endpoint returned an error; it will retry automatically.',
      timeout: 'Request timed out',
      timeoutHint: 'The request timed out; it will retry automatically.',
      network: 'Could not reach DeepSeek',
      networkHint: 'Could not connect to the DeepSeek usage endpoint. Check your connection and try again.',
      clientNetwork: 'Could not reach the DSH host',
      clientNetworkHint: 'Check that DSH is running, then try again.',
      invalidResponse: 'Unrecognized usage response',
      invalidResponseHint: 'The endpoint returned unexpected data. It will retry automatically.',
      internalError: 'Could not load usage',
      internalErrorHint: 'The DSH host failed while handling the request. Try again shortly.',
      hostAuth: 'DSH session expired',
      hostAuthHint: 'Sign in to this DSH host again, then refresh the page.',
      hostHttp: 'DSH host error ({status})',
      hostHttpHint: 'Try again shortly.',
      genericError: 'Could not load usage',
      genericErrorHint: 'It will retry automatically.',
      usageUnavailable: 'Detailed usage unavailable',
      usageUnavailableShort: 'Usage unavailable',
      balanceUnavailable: 'Balance unavailable',
      balanceUnavailableHint: 'Usage is still shown; the balance will retry automatically.',
      balance: 'Balance',
      paidBalance: 'Paid balance',
      bonusBalance: 'Bonus balance',
      today: 'Today',
      last30: 'Last 30 days',
      thisMonth: 'This month',
      tokensUnit: '{value} tok',
      requests: '{n} requests',
      cacheHit: '{percent}% cache hit',
      dailySpendLast30: 'Daily spend · last 30 days',
      dailySpendMonth: 'Daily spend · this month',
      dailySpendPeak: 'Peak {amount}',
      chartAria: 'Daily spend: total {total}, peak {peak}',
      modelsTitle: 'Usage by model',
      moreModels: '{n} more models',
      updatedAt: 'Updated {time}',
      notUpdated: 'Not updated yet',
      officialUsage: 'Usage page',
      summaryToday: '{amount} today',
      summaryBalance: '{amount} balance',
      noUsage: 'No usage details to show.',
    }

    const FAILURES = {
      'not-connected': ['notConnected', 'notConnectedHint'],
      unauthorized: ['unauthorized', 'unauthorizedHint'],
      'account-unavailable': ['accountUnavailable', 'accountUnavailableHint'],
      'rate-limited': ['rateLimited', 'rateLimitedHint'],
      'upstream-unavailable': ['upstreamUnavailable', 'upstreamUnavailableHint'],
      'upstream-error': ['upstreamError', 'upstreamErrorHint'],
      timeout: ['timeout', 'timeoutHint'],
      network: ['network', 'networkHint'],
      'client-network': ['clientNetwork', 'clientNetworkHint'],
      'invalid-response': ['invalidResponse', 'invalidResponseHint'],
      'internal-error': ['internalError', 'internalErrorHint'],
      'host-auth': ['hostAuth', 'hostAuthHint'],
      'host-http': ['hostHttp', 'hostHttpHint'],
    }

    const TONES = {
      brand: 'var(--dsw-alias-brand-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
      idle: 'var(--dsw-alias-state-idle-primary)',
    }

    const CSS = `
.dsu-root {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  font-size: calc(var(--dsh-content-font-size-secondary, 13px) - 1px);
  line-height: calc(20px + var(--dsh-content-font-delta-secondary, 0px));
}
.dsu-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  box-sizing: border-box;
  min-width: 0;
  max-width: 100%;
  padding: 1px 2px;
  border: none;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  font-variant-numeric: tabular-nums;
  line-height: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.dsu-pill:hover,
.dsu-pill[aria-expanded="true"] {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
.dsu-pill:focus-visible,
.dsu-close:focus-visible,
.dsu-refresh:focus-visible,
.dsu-external:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsu-glyph {
  width: 14px;
  height: 14px;
  flex: none;
  color: var(--dsu-tone, var(--dsw-alias-brand-primary));
}
.dsu-name {
  display: none;
  flex: none;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsu-sep-name {
  display: none;
}
.dsu-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dsu-sep {
  flex: none;
  margin: 0 1px;
  color: var(--dsw-alias-separator-primary, var(--dsw-alias-border-l2));
}
.dsu-stale {
  flex: none;
  color: var(--dsu-tone, var(--dsw-alias-state-error-primary));
}
.dsu-chevron {
  width: 12px;
  height: 12px;
  flex: none;
  opacity: 0.72;
  transition: transform 120ms ease;
}
.dsu-pill[aria-expanded="true"] .dsu-chevron {
  transform: rotate(180deg);
}
.dsu-spinner {
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  flex: none;
  border: 1.5px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: dsu-spin 800ms linear infinite;
}
@keyframes dsu-spin {
  to { transform: rotate(360deg); }
}
.dsu-panel {
  position: fixed;
  z-index: 30000;
  box-sizing: border-box;
  width: min(380px, calc(100vw - 24px));
  padding: 16px;
  border: 0;
  border-radius: var(--dsw-radius-lg, 12px);
  background: var(--dsw-specific-menu, var(--dsw-alias-bg-overlay));
  backdrop-filter: var(--dsw-menu-backdrop-filter, none);
  --dsw-elevation-stroke-color: var(--dsw-alias-border-l1);
  box-shadow: var(--dsw-elevation-prominent, 0 8px 24px var(--dsw-alias-border-l2));
  font-size: 12px;
  line-height: 18px;
  color: var(--dsw-alias-label-secondary);
  cursor: default;
  max-height: calc(100dvh - 12px - max(12px, var(--dsh-frame-overlay-top, 12px)));
  overflow-x: hidden;
  overflow-y: auto;
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: calc(anchor(top) + 8px);
  left: anchor(left);
  right: 12px;
  position-try-fallbacks: --dsu-stat-window, --dsu-stat-opposite, --dsu-stat-wide-opposite, --dsu-stat-tall, --dsu-stat-viewport;
  align-self: end;
  justify-self: start;
  height: fit-content;
  min-height: 0;
  margin: 0;
}
.dsu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsu-head-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.dsu-head-title .dsu-glyph {
  width: 16px;
  height: 16px;
  color: var(--dsw-alias-brand-primary);
}
.dsu-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex: none;
  margin: -2px -4px 0 0;
  padding: 0;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsu-close:hover {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
.dsu-rule {
  margin-bottom: 10px;
  border-top: 0.5px solid var(--dsw-alias-border-l2);
}
.dsu-notice {
  margin: 0 0 10px;
  padding: 8px 10px;
  border: 0.5px solid var(--dsw-alias-state-warn-primary);
  border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
}
.dsu-notice[data-tone="error"] {
  border-color: var(--dsw-alias-state-error-primary);
}
.dsu-notice[data-tone="neutral"] {
  border-color: var(--dsw-alias-border-l2);
}
.dsu-notice-title {
  font-weight: 500;
}
.dsu-notice-text {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
}
.dsu-empty {
  padding: 2px 0 4px;
  color: var(--dsw-alias-label-secondary);
}
.dsu-balance {
  margin-bottom: 12px;
}
.dsu-balance-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.dsu-balance-label {
  color: var(--dsw-alias-label-secondary);
}
.dsu-balance-value {
  color: var(--dsw-alias-label-primary);
  font-size: 20px;
  font-weight: 500;
  line-height: 26px;
  font-variant-numeric: tabular-nums;
}
.dsu-balance-sub {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.dsu-balance-extra {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.dsu-stats {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
  margin-top: 4px;
}
.dsu-stat {
  min-width: 0;
  padding: 8px 10px 9px;
  border-radius: var(--dsw-radius-sm, 6px);
  background: var(--dsw-alias-bg-layer-2);
}
.dsu-stat-label {
  display: block;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
}
.dsu-stat-value {
  display: block;
  margin-top: 1px;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-size: 18px;
  font-weight: 500;
  line-height: 24px;
  font-variant-numeric: tabular-nums;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsu-stat-meta {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.dsu-section {
  margin-top: 14px;
}
.dsu-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.dsu-section-note {
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.dsu-chart {
  padding: 0 1px;
}
.dsu-chart-bars {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 54px;
}
.dsu-chart-bar {
  flex: 1 1 0;
  min-width: 0;
  border-radius: 2px 2px 0 0;
  background: var(--dsw-alias-brand-primary);
  opacity: 0.52;
  transition: opacity 120ms ease;
}
.dsu-chart-bar[data-today="true"] {
  opacity: 1;
}
.dsu-chart-bar[data-zero="true"] {
  opacity: 0.2;
}
.dsu-chart-axis {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.dsu-models {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.dsu-model-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}
.dsu-model-name {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsu-model-cost {
  flex: none;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
}
.dsu-model-meta {
  margin-top: 1px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
}
.dsu-model-track {
  height: 3px;
  margin-top: 4px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-2);
}
.dsu-model-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--dsw-alias-brand-primary);
  opacity: 0.6;
}
.dsu-model-more {
  margin-top: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11px;
}
.dsu-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 12px;
  margin-top: 14px;
  color: var(--dsw-alias-label-secondary);
}
.dsu-updated {
  font-variant-numeric: tabular-nums;
}
.dsu-footer-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.dsu-external {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: none;
  padding: 3px 4px;
  border-radius: var(--dsw-radius-sm, 6px);
  color: var(--dsw-alias-label-secondary);
  text-decoration: none;
  white-space: nowrap;
}
.dsu-external:hover {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
.dsu-refresh {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex: none;
  margin: -3px -6px -3px 0;
  padding: 3px 6px;
  border: 0;
  border-radius: var(--dsw-radius-sm, 6px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  font: inherit;
  white-space: nowrap;
  cursor: pointer;
}
.dsu-refresh:hover:not(:disabled):not([aria-disabled="true"]) {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  color: var(--dsw-alias-label-primary);
}
.dsu-refresh:disabled,
.dsu-refresh[aria-disabled="true"] {
  opacity: 0.55;
  cursor: default;
}
.dsu-refresh svg {
  width: 12px;
  height: 12px;
}
.dsu-refresh .dsu-spinner {
  width: 12px;
  height: 12px;
}
@media (max-width: 760px) {
  .dsu-panel {
    width: min(380px, calc(100vw - 24px));
  }
  .dsu-chart-bars { gap: 1px; }
}
@media (max-width: 620px) {
  .dsu-root { flex: 0 0 auto; }
  .dsu-pill { gap: 0; justify-content: center; min-width: 24px; min-height: 20px; padding: 1px 3px; }
  .dsu-pill > .dsu-label,
  .dsu-pill > .dsu-chevron,
  .dsu-pill > .dsu-stale,
  .dsu-pill > .dsu-sep,
  .dsu-sep-name,
  .dsu-name { display: none; }
}
@media (prefers-reduced-motion: reduce) {
  .dsu-spinner { animation: none; }
  .dsu-chevron,
  .dsu-chart-bar { transition: none; }
}
@position-try --dsu-stat-window {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: calc(anchor(top) + 8px);
  left: 12px;
  right: 12px;
  margin: 0;
  align-self: safe end;
  justify-self: safe end;
}
@position-try --dsu-stat-opposite {
  top: calc(anchor(bottom) + 8px);
  bottom: 12px;
  align-self: start;
}
@position-try --dsu-stat-wide-opposite {
  top: calc(anchor(bottom) + 8px);
  bottom: 12px;
  left: 12px;
  right: 12px;
  align-self: start;
  justify-self: safe end;
}
@position-try --dsu-stat-tall {
  position-area: none;
  top: max(12px, var(--dsh-frame-overlay-top, 12px));
  bottom: 12px;
  left: anchor(left);
  right: 12px;
  margin: 0;
  align-self: safe start;
  justify-self: start;
}
@position-try --dsu-stat-viewport {
  position-area: none;
  inset: max(12px, var(--dsh-frame-overlay-top, 12px)) 12px 12px;
  margin: 0;
  align-self: safe start;
  justify-self: safe end;
}
`

    function isObject(value) {
      return typeof value === 'object' && value !== null && !Array.isArray(value)
    }

    function finite(value) {
      return typeof value === 'number' && Number.isFinite(value)
    }

    function isUsage(value) {
      if (!isObject(value) || !['last30', 'month'].includes(value.period)) return false
      if (typeof value.currency !== 'string') return false
      if (!finite(value.today?.cost) || !finite(value.today?.tokens) || !finite(value.today?.requests)) return false
      if (!finite(value.total?.cost) || !finite(value.total?.tokens) || !finite(value.total?.requests)) return false
      if (!finite(value.total?.cacheHitTokens) || !finite(value.total?.promptTokens)) return false
      if (!Array.isArray(value.daily) || !Array.isArray(value.models)) return false
      if (!value.daily.every((day) => isObject(day) && typeof day.date === 'string'
        && finite(day.cost) && finite(day.tokens) && finite(day.requests))) return false
      if (!value.models.every((model) => isObject(model) && typeof model.model === 'string'
        && finite(model.tokens) && finite(model.cost))) return false
      return true
    }

    function isSnapshot(value) {
      if (!isObject(value) || !Number.isFinite(value.capturedAt) || !Number.isFinite(value.timezoneOffsetSeconds)) return false
      if (typeof value.balanceUnavailable !== 'boolean' || !Array.isArray(value.wallets)) return false
      if (!value.wallets.every((wallet) => isObject(wallet) && typeof wallet.currency === 'string'
        && finite(wallet.paid) && finite(wallet.bonus) && finite(wallet.total))) return false
      if (value.usage !== null && !isUsage(value.usage)) return false
      if (value.usageError !== null && typeof value.usageError !== 'string') return false
      if (value.usageUrl != null && typeof value.usageUrl !== 'string') return false
      return true
    }

    function localizedLocale(locale) {
      return locale === 'zh' ? 'zh-CN' : locale
    }

    function formatInt(value, locale) {
      try {
        return new Intl.NumberFormat(localizedLocale(locale)).format(Math.round(value))
      } catch {
        return String(Math.round(value))
      }
    }

    function formatTokens(value) {
      const amount = Math.max(0, Number(value) || 0)
      const units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]
      for (const [size, unit] of units) {
        if (amount >= size) {
          const scaled = amount / size
          const rounded = scaled >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10
          return `${rounded}${unit}`
        }
      }
      return String(Math.round(amount))
    }

    function currencyPrefix(currency) {
      if (currency === 'CNY') return '¥'
      if (currency === 'USD') return '$'
      return null
    }

    function formatMoney(value, currency, locale) {
      if (!finite(value)) return '—'
      const digits = value !== 0 && Math.abs(value) < 0.01 ? 4 : 2
      let text
      try {
        text = new Intl.NumberFormat(localizedLocale(locale), {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(value)
      } catch {
        text = value.toFixed(digits)
      }
      const prefix = currencyPrefix(currency)
      return prefix === null ? `${currency} ${text}` : `${prefix}${text}`
    }

    function formatClock(ms, locale) {
      if (!Number.isFinite(ms)) return null
      try {
        return new Intl.DateTimeFormat(localizedLocale(locale), {
          hour: '2-digit',
          minute: '2-digit',
        }).format(new Date(ms))
      } catch {
        return null
      }
    }

    function shortDate(date, locale) {
      const parts = typeof date === 'string' ? date.split('-').map(Number) : []
      if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return date
      try {
        return new Intl.DateTimeFormat(localizedLocale(locale), { month: 'short', day: 'numeric' })
          .format(new Date(parts[0], parts[1] - 1, parts[2]))
      } catch {
        return date
      }
    }

    function failureCopy(failure, t) {
      if (!isObject(failure)) return { title: t('genericError'), hint: t('genericErrorHint') }
      const pair = FAILURES[failure.code] ?? ['genericError', 'genericErrorHint']
      return {
        title: t(pair[0], { status: failure.httpStatus ?? '' }),
        hint: t(pair[1], { status: failure.httpStatus ?? '' }),
      }
    }

    function toneFor(snapshot, failure) {
      if (failure !== null) {
        if (snapshot === null) return failure.code === 'not-connected' ? 'idle' : 'warn'
        return 'error'
      }
      if (snapshot === null) return 'brand'
      if (snapshot.balanceUnavailable || snapshot.usageError !== null) return 'warn'
      if (snapshot.wallets.length > 0 && snapshot.wallets[0].total <= 0) return 'warn'
      return 'brand'
    }

    function Glyph({ size }) {
      const dimension = size ?? 14
      return h('svg', {
        className: 'dsu-glyph',
        viewBox: '0 0 36 36',
        width: dimension,
        height: dimension,
        'aria-hidden': true,
        focusable: 'false',
      },
        h('circle', { cx: 18, cy: 18, r: 12, fill: 'none', stroke: 'currentColor', strokeOpacity: 0.25, strokeWidth: 2.4 }),
        h('circle', {
          cx: 18, cy: 18, r: 12, fill: 'none', stroke: 'currentColor', strokeWidth: 2.4,
          strokeLinecap: 'round', strokeDasharray: '56 19.4', transform: 'rotate(-90 18 18)',
        }),
        h('rect', { x: 13, y: 18, width: 2.6, height: 6, rx: 1.3, fill: 'currentColor' }),
        h('rect', { x: 16.7, y: 15.2, width: 2.6, height: 8.8, rx: 1.3, fill: 'currentColor' }),
        h('rect', { x: 20.4, y: 12.4, width: 2.6, height: 11.6, rx: 1.3, fill: 'currentColor' }),
      )
    }

    function Chevron() {
      return h('svg', {
        className: 'dsu-chevron', viewBox: '0 0 12 12', width: 12, height: 12,
        'aria-hidden': true, focusable: 'false',
      }, h('path', {
        d: 'M3 4.5 6 7.5 9 4.5', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function CloseIcon() {
      return h('svg', {
        viewBox: '0 0 12 12', width: 12, height: 12, 'aria-hidden': true, focusable: 'false',
      }, h('path', {
        d: 'M2.5 2.5l7 7M9.5 2.5l-7 7', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5,
        strokeLinecap: 'round',
      }))
    }

    function RefreshIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 12, height: 12, 'aria-hidden': true, focusable: 'false',
      }, h('path', {
        d: 'M13 8a5 5 0 1 1-1.46-3.54M13 2.8v2.8h-2.8', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function useDialogSeat(open, setOpen) {
      const rootRef = useRef(null)
      const panelRef = useRef(null)
      const triggerRef = useRef(null)
      const initialFocusRef = useRef(null)
      const reactId = useId().replace(/[^\w-]/g, '')
      const anchorName = `--dsu-anchor-${reactId}`
      const panelId = `dsu-panel-${reactId}`

      useEffect(() => {
        if (!open) return undefined
        initialFocusRef.current?.focus({ preventScroll: true })
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
            triggerRef.current?.focus()
            return
          }
          if (event.key !== 'Tab') return
          const panel = panelRef.current
          if (!panel) return
          const focusable = Array.from(panel.querySelectorAll(
            'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
          )).filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0)
          if (focusable.length === 0) {
            event.preventDefault()
            return
          }
          const first = focusable[0]
          const last = focusable[focusable.length - 1]
          if (event.shiftKey) {
            if (document.activeElement === first || !panel.contains(document.activeElement)) {
              event.preventDefault()
              last.focus()
            }
          } else if (document.activeElement === last || !panel.contains(document.activeElement)) {
            event.preventDefault()
            first.focus()
          }
        }
        const onPointerDown = (event) => {
          const target = event.target
          if (!(target instanceof Node)) return
          if (rootRef.current?.contains(target) || panelRef.current?.contains(target)) return
          setOpen(false)
        }
        document.addEventListener('keydown', onKeyDown)
        document.addEventListener('pointerdown', onPointerDown, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          document.removeEventListener('pointerdown', onPointerDown, true)
        }
      }, [open, setOpen])

      return { rootRef, panelRef, triggerRef, initialFocusRef, anchorName, panelId }
    }

    function createDeepSeekUsage(ctx, t) {
      return function DeepSeekUsage() {
        const [snapshot, setSnapshot] = useState(null)
        const [failure, setFailure] = useState(null)
        const [refreshing, setRefreshing] = useState(false)
        const [open, setOpen] = useState(false)
        const [, setLocaleRevision] = useState(0)

        const seqRef = useRef(0)
        const inFlightRef = useRef(false)
        const abortRef = useRef(null)
        const lastAttemptRef = useRef(0)
        const nextAllowedRef = useRef(0)
        const seat = useDialogSeat(open, setOpen)

        const load = useCallback(async () => {
          if (inFlightRef.current) return
          inFlightRef.current = true
          const run = ++seqRef.current
          const controller = new AbortController()
          abortRef.current = controller
          lastAttemptRef.current = Date.now()
          setRefreshing(true)

          let outcome
          try {
            const params = new URLSearchParams({
              tz: String(-new Date().getTimezoneOffset() * 60),
              locale: ctx.locale.getLocale().active,
            })
            const response = await fetch(`${ENDPOINT}?${params.toString()}`, {
              method: 'GET',
              credentials: 'same-origin',
              cache: 'no-store',
              headers: { Accept: 'application/json' },
              signal: controller.signal,
            })
            if (!response.ok) {
              outcome = {
                ok: false,
                code: response.status === 401 || response.status === 403 ? 'host-auth' : 'host-http',
                httpStatus: response.status,
              }
            } else {
              let data = null
              try { data = await response.json() } catch { data = null }
              if (isObject(data) && data.ok === true && isSnapshot(data.snapshot)) {
                outcome = { ok: true, snapshot: data.snapshot }
              } else if (isObject(data) && data.ok === false && typeof data.code === 'string') {
                outcome = {
                  ok: false,
                  code: data.code,
                  retryAfterMs: Number.isFinite(data.retryAfterMs) ? data.retryAfterMs : undefined,
                  httpStatus: Number.isFinite(data.httpStatus) ? data.httpStatus : undefined,
                }
              } else {
                outcome = { ok: false, code: 'invalid-response' }
              }
            }
          } catch {
            if (!controller.signal.aborted) outcome = { ok: false, code: 'client-network' }
          }

          if (run !== seqRef.current) return
          inFlightRef.current = false
          abortRef.current = null
          setRefreshing(false)
          if (outcome === undefined) return

          if (outcome.ok) {
            setSnapshot(outcome.snapshot)
            setFailure(null)
            nextAllowedRef.current = 0
          } else {
            if (outcome.code === 'not-connected' || outcome.code === 'unauthorized') setSnapshot(null)
            setFailure({
              code: outcome.code,
              retryAfterMs: outcome.retryAfterMs,
              httpStatus: outcome.httpStatus,
            })
            if (outcome.code === 'rate-limited' && Number.isFinite(outcome.retryAfterMs)) {
              nextAllowedRef.current = Date.now() + Math.max(0, outcome.retryAfterMs)
            } else {
              nextAllowedRef.current = 0
            }
          }
        }, [])

        useEffect(() => {
          void load()
          const poll = window.setInterval(() => {
            if (document.visibilityState !== 'visible') return
            if (Date.now() < nextAllowedRef.current) return
            if (Date.now() - lastAttemptRef.current < FOCUS_REFRESH_MS) return
            void load()
          }, POLL_MS)
          const syncOnFocus = () => {
            if (document.visibilityState !== 'visible') return
            if (Date.now() < nextAllowedRef.current) return
            if (Date.now() - lastAttemptRef.current < FOCUS_REFRESH_MS) return
            void load()
          }
          document.addEventListener('visibilitychange', syncOnFocus)
          window.addEventListener('focus', syncOnFocus)
          return () => {
            window.clearInterval(poll)
            document.removeEventListener('visibilitychange', syncOnFocus)
            window.removeEventListener('focus', syncOnFocus)
            seqRef.current += 1
            abortRef.current?.abort()
            abortRef.current = null
            inFlightRef.current = false
          }
        }, [load])

        useEffect(() => {
          const unsubscribe = ctx.locale.subscribe(() => setLocaleRevision((revision) => revision + 1))
          return unsubscribe
        }, [])

        const locale = ctx.locale.getLocale().active
        const activeFailure = failure
        const usage = snapshot?.usage ?? null
        const wallets = snapshot?.wallets ?? []
        const primaryWallet = wallets.length > 0 ? wallets[0] : null
        const tone = toneFor(snapshot, activeFailure)
        const copy = activeFailure !== null ? failureCopy(activeFailure, t) : null
        const stale = activeFailure !== null && snapshot !== null

        const todayAmount = usage !== null ? formatMoney(usage.today.cost, usage.currency, locale) : null
        const primaryBalance = primaryWallet !== null ? formatMoney(primaryWallet.total, primaryWallet.currency, locale) : null

        const summaryPieces = []
        if (usage !== null) summaryPieces.push(t('summaryToday', { amount: todayAmount }))
        else if (primaryBalance !== null) summaryPieces.push(t('summaryBalance', { amount: primaryBalance }))
        else if (activeFailure !== null) summaryPieces.push(copy.title)
        else if (snapshot !== null) summaryPieces.push(t('usageUnavailableShort'))
        else summaryPieces.push(t('loading'))
        const usageText = summaryPieces.join(' · ')

        let accessibleLabel = `${t('title')} · ${usageText}`
        if (usage !== null && primaryBalance !== null) accessibleLabel += ` · ${t('summaryBalance', { amount: primaryBalance })}`
        if (stale) accessibleLabel += ` · ${t('stale')}`

        let stateName = 'loading'
        if (activeFailure !== null) stateName = stale ? 'stale' : activeFailure.code
        else if (snapshot !== null) stateName = 'ok'

        const closeDialog = () => {
          setOpen(false)
          seat.triggerRef.current?.focus()
        }
        const toggleOpen = () => {
          if (open) closeDialog()
          else setOpen(true)
        }

        const notice = activeFailure === null
          ? null
          : h('div', {
            className: 'dsu-notice',
            'data-tone': tone === 'error' ? 'error' : tone === 'warn' ? 'warn' : 'neutral',
            role: 'status',
          },
            h('div', { className: 'dsu-notice-title' }, copy.title),
            h('div', { className: 'dsu-notice-text' }, copy.hint),
            stale ? h('div', { className: 'dsu-notice-text' }, t('staleHint')) : null,
          )

        const extraNotices = []
        if (activeFailure === null && snapshot !== null && snapshot.usageError !== null) {
          const usageCopy = failureCopy({ code: snapshot.usageError }, t)
          extraNotices.push(h('div', {
            key: 'usage-error',
            className: 'dsu-notice',
            'data-tone': snapshot.usageError === 'unauthorized' ? 'error' : 'warn',
            role: 'status',
          },
            h('div', { className: 'dsu-notice-title' }, t('usageUnavailable')),
            h('div', { className: 'dsu-notice-text' }, usageCopy.hint),
          ))
        }
        if (activeFailure === null && snapshot !== null && snapshot.balanceUnavailable) {
          extraNotices.push(h('div', {
            key: 'balance-error',
            className: 'dsu-notice',
            'data-tone': 'neutral',
            role: 'status',
          },
            h('div', { className: 'dsu-notice-title' }, t('balanceUnavailable')),
            h('div', { className: 'dsu-notice-text' }, t('balanceUnavailableHint')),
          ))
        }

        let balanceNodes = null
        if (snapshot !== null && !snapshot.balanceUnavailable && primaryWallet !== null) {
          balanceNodes = h('section', { className: 'dsu-balance', 'aria-label': t('balance') },
            h('div', { className: 'dsu-balance-head' },
              h('span', { className: 'dsu-balance-label' }, t('balance')),
              h('span', { className: 'dsu-balance-value' }, primaryBalance),
            ),
            h('div', { className: 'dsu-balance-sub' },
              h('span', null, `${t('paidBalance')} ${formatMoney(primaryWallet.paid, primaryWallet.currency, locale)}`),
              h('span', null, `${t('bonusBalance')} ${formatMoney(primaryWallet.bonus, primaryWallet.currency, locale)}`),
            ),
            wallets.slice(1).map((wallet) => h('div', { key: wallet.currency, className: 'dsu-balance-extra' },
              `${wallet.currency} ${formatMoney(wallet.total, wallet.currency, locale)} · ${t('paidBalance')} ${formatMoney(wallet.paid, wallet.currency, locale)} · ${t('bonusBalance')} ${formatMoney(wallet.bonus, wallet.currency, locale)}`,
            )),
          )
        }

        let statsNodes = null
        if (usage !== null) {
          const todayTokens = t('tokensUnit', { value: formatTokens(usage.today.tokens) })
          const todayRequests = t('requests', { n: formatInt(usage.today.requests, locale) })
          const totalTokens = t('tokensUnit', { value: formatTokens(usage.total.tokens) })
          const totalRequests = t('requests', { n: formatInt(usage.total.requests, locale) })
          const cachePercent = usage.total.promptTokens > 0
            ? Math.min(100, Math.max(0, Math.round((usage.total.cacheHitTokens / usage.total.promptTokens) * 100)))
            : null
          statsNodes = h('div', { className: 'dsu-stats' },
            h('section', { className: 'dsu-stat' },
              h('span', { className: 'dsu-stat-label' }, t('today')),
              h('span', { className: 'dsu-stat-value' }, todayAmount),
              h('div', { className: 'dsu-stat-meta' }, `${todayTokens} · ${todayRequests}`),
            ),
            h('section', { className: 'dsu-stat' },
              h('span', { className: 'dsu-stat-label' }, usage.period === 'month' ? t('thisMonth') : t('last30')),
              h('span', { className: 'dsu-stat-value' }, formatMoney(usage.total.cost, usage.currency, locale)),
              h('div', { className: 'dsu-stat-meta' }, `${totalTokens} · ${totalRequests}`),
              cachePercent !== null
                ? h('div', { className: 'dsu-stat-meta' }, t('cacheHit', { percent: cachePercent }))
                : null,
            ),
          )
        }

        let chartNodes = null
        if (usage !== null && usage.daily.length > 0) {
          const peak = usage.daily.reduce((highest, day) => Math.max(highest, day.cost), 0)
          const chartTitle = usage.period === 'month' ? t('dailySpendMonth') : t('dailySpendLast30')
          chartNodes = h('section', { className: 'dsu-section dsu-chart' },
            h('div', { className: 'dsu-section-head' },
              h('span', null, chartTitle),
              h('span', { className: 'dsu-section-note' }, t('dailySpendPeak', {
                amount: formatMoney(peak, usage.currency, locale),
              })),
            ),
            h('div', {
              className: 'dsu-chart-bars',
              role: 'img',
              'aria-label': t('chartAria', {
                total: formatMoney(usage.total.cost, usage.currency, locale),
                peak: formatMoney(peak, usage.currency, locale),
              }),
            }, usage.daily.map((day, index) => {
              const ratio = peak > 0 ? Math.max(0, day.cost) / peak : 0
              return h('span', {
                key: day.date,
                className: 'dsu-chart-bar',
                'data-zero': day.cost === 0 ? 'true' : undefined,
                'data-today': index === usage.daily.length - 1 ? 'true' : undefined,
                style: { height: `${Math.max(2, Math.round(ratio * 100))}%` },
                title: `${shortDate(day.date, locale)} · ${formatMoney(day.cost, usage.currency, locale)}`,
                'aria-hidden': true,
              })
            })),
            h('div', { className: 'dsu-chart-axis', 'aria-hidden': true },
              h('span', null, shortDate(usage.daily[0].date, locale)),
              h('span', null, shortDate(usage.daily[usage.daily.length - 1].date, locale)),
            ),
          )
        }

        let modelNodes = null
        if (usage !== null && usage.models.length > 0) {
          const shown = usage.models.slice(0, 3)
          modelNodes = h('section', { className: 'dsu-section' },
            h('div', { className: 'dsu-section-head' }, h('span', null, t('modelsTitle'))),
            h('div', { className: 'dsu-models' }, shown.map((model) => {
              const share = usage.total.tokens > 0
                ? Math.min(100, Math.max(0, Math.round((model.tokens / usage.total.tokens) * 100)))
                : 0
              return h('div', { key: model.model, className: 'dsu-model' },
                h('div', { className: 'dsu-model-top' },
                  h('span', { className: 'dsu-model-name', title: model.model }, model.model),
                  h('span', { className: 'dsu-model-cost' }, formatMoney(model.cost, usage.currency, locale)),
                ),
                h('div', { className: 'dsu-model-meta' }, t('tokensUnit', { value: formatTokens(model.tokens) })),
                h('div', { className: 'dsu-model-track', 'aria-hidden': true },
                  h('div', { className: 'dsu-model-fill', style: { width: `${share}%` } }),
                ),
              )
            })),
            usage.modelCount > shown.length
              ? h('div', { className: 'dsu-model-more' }, t('moreModels', { n: usage.modelCount - shown.length }))
              : null,
          )
        }

        const updated = snapshot !== null ? formatClock(snapshot.capturedAt, locale) : null
        const footer = h('div', { className: 'dsu-footer' },
          h('span', { className: 'dsu-updated' }, updated === null ? t('notUpdated') : t('updatedAt', { time: updated })),
          h('div', { className: 'dsu-footer-actions' },
            snapshot?.usageUrl != null
              ? h('a', {
                className: 'dsu-external',
                href: snapshot.usageUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
              }, t('officialUsage'), h('span', { 'aria-hidden': true }, '↗'))
              : null,
            h('button', {
              type: 'button',
              className: 'dsu-refresh',
              'aria-disabled': refreshing,
              onClick: () => {
                if (!refreshing) void load()
              },
            }, refreshing ? h('span', { className: 'dsu-spinner', 'aria-hidden': true }) : h(RefreshIcon, null),
              refreshing ? t('refreshing') : t('refresh')),
          ),
        )

        const panel = open
          ? h('div', {
            ref: seat.panelRef,
            id: seat.panelId,
            className: 'dsu-panel',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': t('title'),
            'data-deepseek-usage-dialog': '',
            'data-deepseek-usage-state': stateName,
            style: { positionAnchor: seat.anchorName },
          },
          h('div', { className: 'dsu-head' },
            h('span', { className: 'dsu-head-title' },
              h(Glyph, { size: 16 }),
              h('span', null, t('title')),
            ),
            h('button', {
              ref: seat.initialFocusRef,
              type: 'button',
              className: 'dsu-close',
              'aria-label': t('close'),
              onClick: closeDialog,
            }, h(CloseIcon, null)),
          ),
          h('div', { className: 'dsu-rule', 'aria-hidden': true }),
          notice,
          extraNotices,
          snapshot === null && activeFailure === null
            ? h('div', { className: 'dsu-empty' }, t('loadingHint'))
            : null,
          balanceNodes,
          statsNodes,
          chartNodes,
          modelNodes,
          footer,
        )
          : null

        return h('span', {
          ref: seat.rootRef,
          className: 'dsu-root',
          'data-deepseek-usage': '',
          'data-deepseek-usage-state': stateName,
          style: { '--dsu-tone': TONES[tone] },
        },
        h('style', null, CSS),
        h('button', {
          ref: seat.triggerRef,
          type: 'button',
          className: 'dsu-pill',
          'data-deepseek-usage-trigger': '',
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-controls': open ? seat.panelId : undefined,
          'aria-label': accessibleLabel,
          title: accessibleLabel,
          style: { anchorName: seat.anchorName },
          onClick: toggleOpen,
        },
        refreshing || (snapshot === null && activeFailure === null)
          ? h('span', { className: 'dsu-spinner', 'aria-hidden': true })
          : h(Glyph, null),
        h('span', { className: 'dsu-name' }, 'DeepSeek'),
        h('span', { className: 'dsu-sep dsu-sep-name', 'aria-hidden': true }, '·'),
        h('span', { className: 'dsu-label' }, usageText),
        stale
          ? h(React.Fragment, null,
            h('span', { className: 'dsu-sep', 'aria-hidden': true }, '·'),
            h('span', { className: 'dsu-stale' }, t('stale')),
          )
          : null,
        h(Chevron, null),
        ),
        open ? createPortal(panel, document.body) : null,
        )
      }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'deepseek-usage: client dictionaries')
        const DeepSeekUsage = createDeepSeekUsage(ctx, t)
        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'deepseek-usage',
          order: 3,
          label: () => t('title'),
        }, DeepSeekUsage))
      },
    }
  },
})
