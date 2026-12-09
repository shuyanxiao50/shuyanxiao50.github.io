# PAYATHON 2026 · Vibe Pay 赛道｜提交填写版

> 复制下面内容到报名/提交表单。  
> **公开 Demo**：https://shuyanxiao50.github.io/payathon/  
> **Vibe Pay 页**：https://shuyanxiao50.github.io/payathon/#vibe  
> **一键支付**：https://shuyanxiao50.github.io/payathon/#vibe-pay  
> **66 秒视频**：https://shuyanxiao50.github.io/payathon/demo.mp4

---

## 项目名

**NANYANG/EDIT × Vibe Pay**

## 表单字段

- **赛道**：Vibe Pay（主赛道）
- **交付形态**：网页
- **接入能力**：AI 应用收款（AI 网页应用收款）
- **作品链接**：https://shuyanxiao50.github.io/payathon/
- **演示视频**：https://shuyanxiao50.github.io/payathon/demo.mp4
- **封面图**：https://shuyanxiao50.github.io/payathon/screenshots/00-cover.png
- **团队规模**：1–5 人（按实际填写）

## 一句话介绍

一个为广州女装工作室打造的 AI 原生新马独立站：新加坡/马来西亚消费者用 Alipay、PayNow、GrabPay、FPX、Touch 'n Go 等本地方式付款，商家通过一个 Vibe Pay 接口完成收款、退款和 SGD 结算。

## 赛道

**Vibe Pay**

## 项目简介（100–200 字）

NANYANG/EDIT 是一个面向新加坡与马来西亚 22–34 岁女性的现代中式女装独立站，卖马面裙、娘惹 Kebaya、Mandarin Kurung 和现代立领上衣。站点由 AI 生成、人工审稿，包含商品规格变价、三币种切换、购物袋、运费估算、条款页和样品表单。结账接入 Vibe Pay sandbox：一个 cashier 覆盖 6 种本地支付方式，支付成功后生成 payment ID 和 order ID，merchant view 可查看 GMV、AOV、支付成功率并执行退款。它证明“AI 把站做出来”之后，Vibe Pay 能把站变成有收入的生意。

## 解决什么问题

- 新马买家的支付习惯碎片化：新加坡用 PayNow/GrabPay，马来西亚用 FPX/Touch 'n Go，跨境买家可能用 Alipay。
- 小商家单独接 6 个支付方式，开发和対账成本高。
- Vibe Pay 把 create order、cashier、payment status、refund、settlement 收成一个接口和一个后台。

## 现场 demo 路径

1. 打开 https://shuyanxiao50.github.io/payathon/#vibe
2. 点 **Run a S$87 demo payment**
3. 选 **Alipay / PayNow / FPX**
4. 点 **Pay SGD 87.00** → 看到 payment ID、order ID、SGD T+1
5. 点 **Merchant view** → 看到 sandbox ledger → 点 **Refund**

## 技术

- HTML/CSS/Vanilla JS，无框架、无构建、无外部依赖。
- 单页 hash 路由 + 本地 assets；移动端 390px 无横滚。
- Vibe Pay adapter：demo 模式不发起网络请求；live 模式接 `server/` 的 `/api/vibe-pay/create`。
- `server/` 是零依赖 Node 支付宝适配器：RSA2 签名、`alipay.trade.page.pay`（官方 AI 网页应用收款，PC/H5 通用）、notify 验签、query、refund、退款查询、close、幂等订单；已用本地 RSA2 密钥测试签名和 signed notify。
- 订单/支付状态存 localStorage（demo）或 `server/data/orders.json`（live demo）；merchant ledger 可退款。
- 生产需要：支付宝开放平台应用、RSA2 密钥、签约产品、公网 HTTPS 域名、`notify_url` / `return_url`、数据库、退款 API、对账。

## 商业模型（假设）

- 目标 AOV：S$150
- 目标贡献毛利：52–60%
- CAC 上限：S$35
- 保本 ROAS：≈4.3x
- Vibe Pay 价值：少一次结账流失 + 少 5 个单独集成 + 一个退款/对账后台

## 团队

- [姓名]：品牌/市场/英文文案
- [姓名]：前端/支付流程/QA
- [姓名]：视觉/AI 图片/路演

## 用了哪些 AI 工具

- [Accio Work / Claude / ChatGPT / Cursor]：结构、代码、文案初稿、QA
- [即梦 / Midjourney]：场景图
- [其他]

## 诚实说明

- **支付宝接入代码已完成**：`server/` 里是零依赖 Node 适配器，RSA2 签名、`alipay.trade.page.pay`、notify 验签、query、refund、退款查询、close 都实现并本地测试过。
- **线上公开站是 sandbox**：不扣款、不收集卡号、不发送真实订单。真实扣款需要你的支付宝开放平台 AppID、RSA2 密钥、seller ID 和公网 HTTPS 服务器。
- Merchant ledger 前 3 条是 **sample rows**，已标注 `sandbox sample`；你自己跑的 checkout 会排在最上面。
- 商品图是 AI styling study，价格/规格是竞赛演示数据。

## 真实支付宝沙箱怎么跑（有凭据时）

1. 在支付宝 AI 付控制台/活动页领取沙箱配置，得到 `AIPAY_APP_ID`、`AIPAY_PRIVATE_PKCS_KEY`、`AIPAY_ALIPAY_PUBLIC_KEY`，或直接下载 `.alipay-sandbox.json`。
2. 把 `.alipay-sandbox.json` 放到项目根（`payathon-vibe/.alipay-sandbox.json`），不要提交到 Git。
3. 启动服务端：

```bash
cd server
node server.js
```

4. 打开 `http://localhost:8787/`，把 `index.html` 里的 `CONFIG.vibe.mode` 改成 `"live"`，`endpoint` 改成 `"/api/vibe-pay/create"`。
5. 用官方沙箱买家账号在支付宝沙箱收银台付款；服务端会验签 `notify` 并更新订单。`return_url` 只做展示，不作为支付成功依据。

## 提交前检查

- [ ] 报名已生效，赛道选 **Vibe Pay**
- [ ] 作品链接 200：https://shuyanxiao50.github.io/payathon/
- [ ] 视频 200：https://shuyanxiao50.github.io/payathon/demo.mp4
- [ ] 封面 1200×630：https://shuyanxiao50.github.io/payathon/screenshots/00-cover.png
- [ ] 交付形态选 **网页**
- [ ] 接入能力选 **AI 应用收款**
- [ ] 团队 1–5 人，信息真实
- [ ] 作品说明中明确“公开站是 sandbox；真实支付宝接入代码在 server/”
- [ ] 在 **12.09 23:59:59** 前点提交，不要卡点

## 评委可能问的问题

**Q：这是真的支付吗？**  
A：这是 Vibe Pay sandbox。真实扣款需要 merchant ID 和 create-order endpoint；UI、状态机、ledger、refund 是同一套。

**Q：为什么是做服装，不是做支付工具？**  
A：支付赛道最好的证明不是再做一个收银台，而是让一个真实的 AI 原生小商家收到第一笔钱。服装站有明确商品、价格、条款和跨境场景，能把 Vibe Pay 的价值讲清楚。

**Q：为什么是新马？**  
A：新加坡和马来西亚的支付方式高度本地化，正好证明 Vibe Pay 的“一个接口覆盖本地方式”不是抽象概念。
