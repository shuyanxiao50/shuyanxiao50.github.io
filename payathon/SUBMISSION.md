# NANYANG/EDIT × Vibe Pay

**PAYATHON 2026 · Vibe Pay 主赛道 · 参赛项目说明**  
**交付形态**：网页 · **接入能力**：AI 网页应用收款 · **团队**：1–5 人

**公开 Demo**：https://shuyanxiao50.github.io/payathon/  
**Vibe Pay 页**：https://shuyanxiao50.github.io/payathon/#vibe  
**一键支付**：https://shuyanxiao50.github.io/payathon/#vibe-pay  
**66 秒 Demo 视频**：https://shuyanxiao50.github.io/payathon/demo.mp4  
**支付宝服务端接入代码**：https://github.com/shuyanxiao50/shuyanxiao50.github.io/tree/main/payathon/server

---

## 1. 一句话

一个为广州女装工作室打造的 AI 原生独立站：新加坡和马来西亚消费者用自己熟悉的本地方式付款，商家通过一个 Vibe Pay 接口完成收款、退款和结算。

**From prompt to paid order.**

---

## 2. 卖什么、卖给谁

- **卖什么**：面向新加坡/马来西亚年轻女性的现代马面裙、娘惹 Kebaya、Mandarin Kurung 和现代立领上衣。
- **卖给谁**：新加坡与马来西亚 22–34 岁都市女性；首站新加坡 + 西马。
- **价格带**：S$49–109（当前演示价），目标 AOV S$150。
- **为什么现在**：传统服饰在热带太厚、太难穿；快时尚便宜但洗一次就散褶；本地定制贵且慢。这个站把“传统”重新剪成能穿去办公室、午餐和婚礼的衣服。

---

## 3. 为什么是 Vibe Pay 赛道

Vibe Pay 解决的不是“多一个支付按钮”，而是 AI 原生小商家的**第一笔真实收入**：

1. **AI 把站做出来，Vibe Pay 把站变成生意。** 站点由 AI 生成、人工审稿；支付是最后一道转化。
2. **一个接口，覆盖新马本地方式。** Alipay、Visa/Mastercard、PayNow、GrabPay、FPX、Touch 'n Go eWallet。
3. **一个后台，看清钱。** 订单、支付状态、退款、SGD 结算在同一个 merchant view 里。
4. **从 demo 到 live 的路径清楚。** 当前是 sandbox；配置 merchant ID 和 create-order endpoint 后，同一套 UI 可以切到 live cashier。

---

## 4. 现场 90 秒演示

1. 打开 `/#vibe`，看到 **From prompt to paid order.**
2. 点 **Run a S$87 demo payment**。
3. 在 Vibe Pay cashier 选 **Alipay / PayNow / GrabPay / FPX / Touch 'n Go**。
4. 点 **Pay SGD 87.00**，看到 payment ID、order ID、SGD · T+1 settlement。
5. 点 **Merchant view**，看到 sandbox ledger；点 **Refund**，状态变成 Refunded。
6. 回店铺，选规格/尺码、切货币、加购物袋，证明这不是一张支付截图，是一个完整店铺。

**快速链接**

- 首页：`/`
- Vibe Pay 赛道页：`/#vibe`
- 一键支付 demo：`/#vibe-pay`
- 店铺：`/#shop`
- 条款：`/#policies`

---

## 5. 已经能点通的功能

- 4 个店铺页面（Home / Shop / Policies / About）+ Vibe Pay 赛道页。
- 商品规格/尺码选择，价格随规格变。
- SGD / MYR / USD 货币切换，全站价格跟着变。
- 购物袋 localStorage 持久化，数量增减、删除、小计。
- 运费与时效估算（新加坡 / 西马 / 东马）。
- Vibe Pay cashier：6 种本地支付方式、支付中状态、成功 receipt、payment ID。
- Merchant ledger：sandbox 订单、GMV、AOV、支付成功率、退款。
- 一键 `#vibe-pay` 直接打开 cashier，方便评委 10 秒看到支付。
- 移动端 390px 无横向滚动；桌面 1440px 正常。

---

## 6. 技术架构

```text
Browser (HTML/CSS/Vanilla JS)
        |
        |  cart total + currency + market
        v
Vibe Pay adapter  (demo now / live endpoint later)
        |
        |  create order -> checkout -> payment status
        v
Sandbox ledger (localStorage)  ->  Merchant view / refund / settlement
```

- 无框架、无构建步骤、无外部依赖；单页 hash 路由 + 本地 assets。
- 演示模式不发起网络请求，不收集卡号/银行登录，不移动真实资金。
- `server/` 里是一个**可运行的支付宝适配器**（Node 18+，零依赖）：RSA2 签名、官方 AI 网页应用收款唯一默认接口 `alipay.trade.page.pay`（PC/H5 通用，`FAST_INSTANT_TRADE_PAY`）、`notify` 验签、`trade.query`、`trade.refund`、退款查询、关闭交易、幂等订单状态。已用本地 RSA2 密钥测试签名和 signed notify。
- 前端 live 分支：`CONFIG.vibe.mode = "live"`，`CONFIG.vibe.endpoint = "/api/vibe-pay/create"`；服务端返回签好名的 Alipay 参数，前端自动 POST 到支付宝网关。
- 生产环境需要：支付宝开放平台应用、RSA2 密钥、签约产品、公网 HTTPS 域名、`notify_url` / `return_url`、数据库、监控与对账。真实密钥不能进浏览器或公开仓库。

---

## 7. 商业模型（假设，不是承诺）

| 项目 | 数值 | 说明 |
|---|---|---|
| 目标 AOV | S$150 | 靠套装、两件套、加购拉高 |
| 目标贡献毛利 | 52–60% | COGS 22–28%、履约 8–12%、支付 3–4%、退货 4–6% |
| CAC 上限 | S$35 | 首单贡献毛利 × 现金流系数 |
| 保本 ROAS | ≈4.3x | AOV 150 × 55% ≈ 82.5；150 / 35 ≈ 4.3 |
| Vibe Pay 价值 | 少一次结账流失 | 本地支付方式 + 一次集成 + 统一退款/对账 |

**为什么小商家愿意付**：独立站最贵的不是建站，是“建完收不到钱”。Vibe Pay 把支付、退款、结算打包成一个可理解的月费/费率，比单独接 6 个支付方式便宜。

---

## 8. AI 工具与人工分工

- **AI**：站点结构、页面代码、英文文案初稿、商品数据、支付 UI、QA 清单。
- **人**：市场判断、价格、条款、支付边界、真实素材、最终审美与合规。
- **原则**：AI 不编评价、不编认证、不编税率；demo 数据明确标注 sandbox。

---

## 9. 当前边界（诚实说明）

- 支付是 **sandbox**：不扣款、不收集卡号、不发送真实订单。
- 商品图是 AI styling study；价格和规格是竞赛演示数据。
- Merchant ledger 里的 3 条初始记录是 **sample rows**，已标注 `sandbox sample`；你自己跑的 checkout 会出现在最上面。
- 真实上线需要：merchant 账号、支付通道、库存、物流、退货地址、隐私/条款审阅。

---

## 10. 下一步 30 天

1. 接 Vibe Pay live merchant，跑通第一笔 S$1 测试支付 + 退款。
2. 用真实样衣替换 AI 图，补齐尺码/克重/洗护。
3. 在新马各找 20 位试穿者，收集真实评价。
4. 上线 WhatsApp 客服和 7 天换码。
5. 用 Meta/TikTok 小预算测试 3 条素材，目标 CAC < S$35。

---

## 11. 提交信息模板

```text
项目名：NANYANG/EDIT × Vibe Pay
赛道：Vibe Pay
一句话：AI 原生新马女装独立站，用 Vibe Pay 让本地消费者一键付款。
Demo：https://shuyanxiao50.github.io/payathon/
代码/压缩包：https://github.com/shuyanxiao50/shuyanxiao50.github.io/tree/main/payathon
团队：<姓名 + 分工>
AI 工具：<Accio Work / Claude / ChatGPT / 即梦 / Midjourney 等>
```
