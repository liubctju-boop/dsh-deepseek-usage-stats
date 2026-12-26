# DeepSeek 用量统计

一个 DeepSeek Harness（DSH）插件：在消息输入框下方显示当前 DeepSeek 账号的**今日花费**、**账户余额**和用量概览。点击打开详情浮层，可以看到近 30 天的花费与 token、每日花费柱状图、缓存命中率和模型用量分布；每 60 秒自动刷新。

## 安装

从 GitHub 源码安装（DSH Web profile）：

```sh
dsh plugin --profile web add github:liubctju-boop/dsh-deepseek-usage-stats
```

DSH Desktop 可在「插件」页使用「添加插件」，填入仓库地址或选择本仓库目录。当前尚未发布 npm 包。

要求：DSH `^0.3.0-rc.5`，并已在 DSH 的「设置 → 账号与余额」中登录 DeepSeek。它读取的是 DSH 自己的 DeepSeek 账号登录，而不是 `DEEPSEEK_API_KEY`。

## 界面

- **收起状态**：显示图标与 `今日 ¥0.31`，完整名称和余额在按钮的提示与无障碍标签里。窄屏（≤ 620px）进一步收成只有图标，点击仍可打开完整详情。
- **详情浮层**：
  - 账户余额：合计、充值余额、赠金余额（按币种）
  - 今日：花费、token 数、请求次数
  - 近 30 天：花费、token 数、请求次数、缓存命中率
  - 每日花费柱状图，标明最高一天与首尾日期
  - 按模型拆分的前 3 个模型及其 token 数、花费和占比
  - 最近更新时间、手动刷新按钮、「官方用量」链接
- **状态提示**：未登录、登录失效、账户服务不可用、接口限流、超时、网络错误等；暂时失败时保留上次成功的数据，并标记为「过期」。余额或用量其中一项失败时，另一项仍会显示。
- **自动刷新**：页面可见时每 60 秒刷新，标签页隐藏时暂停，回到页面后会在距上次请求超过 30 秒时补拉。

示例（假数据）：

```text
今日 ¥0.31  （收起状态，仅显示图标与今日花费）

余额 ¥12.34
充值余额 ¥12.00 · 赠金余额 ¥0.34
今日 ¥0.31 · 1.2M tok · 7 次请求
近 30 天 ¥3.21 · 14.8M tok · 42 次请求 · 缓存命中 97%
```

## 数据来源

余额来自 DSH 自己的 `deepseekAccount` 服务：插件的 Host 调用该服务的 `getBalance()`，它通过 DSH 保存的 DeepSeek Platform 授权读取 `/api/v0/users/get_user_summary`。

用量明细使用同一账号的 `getPlatformSession()`，由 Host 读取当前登录的 Platform 会话，然后向 DeepSeek Platform 发只读请求：

```http
GET /api/v0/usage/by_api_key/amount?start=<unix>&end=<unix>&tz=<offset>
GET /api/v0/usage/by_api_key/cost?start=<unix>&end=<unix>&tz=<offset>
```

这是 DeepSeek Platform 用量页使用的内部接口，不是公开文档化的 API。主接口失败时会尝试按月回退：

```http
GET /api/v0/usage/amount?month=<month>&year=<year>
GET /api/v0/usage/cost?month=<month>&year=<year>
```

主接口按本机时区的「今天 + 往前 29 天」取数，回退接口显示「本月」。接口返回的成本、token 分类和请求数在 Host 内规范化后才会交给页面；原始响应、账号标识、cookie 和 token 不会发送到浏览器。

## 安全与隐私

- DeepSeek Platform 会话 token 只在 DSH Host 进程内使用；请求头中的 token 不会写入快照、日志或错误信息。
- 快照来自 DSH Host 的 `GET /plugin-deepseek-usage/snapshot`，要求已认证的 DSH owner 会话（`auth: 'required'`）。
- 上游请求不跟随重定向，12 秒超时，响应体上限 1 MiB；错误响应正文不会被转发或记录。
- 插件不持久化任何 token、账号信息或用量快照；页面状态只在当前标签页的内存里。
- 没有向模型暴露任何工具，也不会发起模型请求。

## 限制

- 只显示 DSH 中已登录 DeepSeek 账号的数据；不会读取 `~/.codex`、浏览器 cookie 或 `DEEPSEEK_API_KEY`。
- DeepSeek 没有 Codex 式的额度窗口和重置时间；这里展示的是账户余额、花费、token 与请求统计。
- 用量页面接口是 DeepSeek 的非公开接口，字段或地址可能变化。主接口失效时会回退到月度接口；都失败时只显示余额并提示用量明细不可用。
- 金额按接口返回的币种和数值显示，不做汇率换算；费用与用量可能有平台统计延迟。
- 不保存历史明细。「今日」和「近 30 天」以浏览器本地时区计算。

## 兼容性与权限

- **目标版本**：DSH `^0.3.0-rc.5`
- **运行环境**：DSH Desktop / Web，需要 `deepseekAccount` 与 `webServer` 服务
- **外部服务**：`https://platform.deepseek.com`（DeepSeek Platform 账户与用量接口）
- **数据权限**：读取当前已登录 DeepSeek 账号的余额和用量
- **许可证**：MIT，见 [LICENSE](LICENSE)
- **持久化**：无第三方存储，不产生模型请求

## 开发与测试

包只包含普通 ESM 与浏览器模块，不需要构建，也没有第三方依赖。

```sh
node --test test/usage.test.mjs
# 本机 PATH 没有 node 时，在 DSH shell 中使用内置 Node：
ELECTRON_RUN_AS_NODE=1 "$DSH_NODE_EXECUTABLE" --test test/usage.test.mjs
```

测试使用假的账户服务与假的 `fetch`，覆盖 30 天窗口、月度回退、钱包汇总、token/请求/费用聚合、认证失败、超时、部分失败和 Host 路由集成，不访问真实账号。
