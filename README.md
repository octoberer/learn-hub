# 系统群岛

围绕智能割草机器人业务和开源项目组织学习内容的 Learn Hub，使用 Next.js App Router。需要 Node.js 22 或更新版本。

## 本地启动

从项目目录启动服务。

```sh
npm ci
npm run dev
```

打开 [本地系统群岛](http://127.0.0.1:46827/)。验证生产版时先运行 `npm run build`，再运行 `npm start`。

## 在 Hub 里交付学习内容

[知识全景](http://127.0.0.1:46827/atlas) 是业务学习入口。首页和顶部导航都能进入，专题、基础学科、推演和资料索引有各自的站内地址。

- 在 `content/atlas.json` 中维护业务方向、专题、资料和推演关系。新专题直接加入相应方向的 `topics`，使用稳定的 `slug`，关联已有专题和来源。目录、数量、详情和相关链接由同一份数据生成。
- 推演页面的交互组件放在 `components/atlas/labs.jsx`，由 `reader.jsx` 按 `slug` 注册。概念、实际业务、假设情境和未来探索应清楚区分。
- 站内页面是持续更新的版本。初版 PDF 是 2026 年 12 月的存档，登录后可从全景页下载。链接使用站内路径，避免依赖电脑上的文件地址。
- 调整目录后，运行 `node --test tests/*.test.mjs` 和 `npm run build` 检查引用和构建。

## Fleet 多机调度路径

[八章学习路径](http://127.0.0.1:46827/fleet) 用两台车、四块地与 40 分钟的教学窗口串起单机覆盖、多机分工、事件、断联、评估和系统设计。示例数值和规则不代表产品承诺。章节可自由选读，自测只给反馈，进度由学习者自行标记。

章节索引和进度逻辑位于 `lib/fleet.js`，教材与定向阅读提示位于 `content/fleet.js`，原文共用知识全景资料索引。`lib/fleet-model.js` 中的调度计算由第三章、第七章和全景推演共用。笔记与完成标记按账号保存在当前浏览器，可在航行日志中查看和导出。

## 配置飞书登录

1. 在飞书开放平台选择或创建企业自建应用。将它的 App ID 和 App Secret 填入项目下的 `.env`。如没有 `.env`，从 `.env.example` 复制一份。从飞书工作台进入游戏时，再为应用配置「网页应用」入口。
2. 在应用的「安全设置」添加完整的「重定向 URL」 `http://127.0.0.1:46827/auth/feishu/callback`。在「权限管理」启用用户身份的「获取用户基本信息」权限 `contact:user.base:readonly`。让应用版本生效，并把要登录的飞书账号加入应用可用范围。
3. 修改 `.env` 后重启 Next.js。本机访问地址需要和飞书回调使用相同的主机和端口。

参考 [通过飞书登录 Web 应用](https://www.feishu.cn/content/7317091221654224898)和[获取访问凭证](https://open.feishu.cn/document/server-docs/api-call-guide/calling-process/get-access-token?lang=zh-CN)。

## 登录与存档

- Next.js 的 Route Handlers 用飞书授权码换取身份。授权状态和会话由绑定到站点域名的加密 Cookie 保存。退出会清除当前浏览器的会话 Cookie。Cookie 到期或飞书应用凭证变更后无法继续使用。
- 关卡进度和航行记录保存在当前浏览器，按飞书账号区分。航行日志可以导出。
- 在同一浏览器和本机地址已有旧的匿名进度时，可在「航行日志」将其导入空的账号存档。
- 项目地图位于 `/`。首个世界 `/worlds/zustand` 将 Zustand v5.0.11 的状态读取、写入通知和取消订阅拆成三关。每关提供定点源码入口，并用真实 Zustand API 运行预测。
- 航行日志位于 `/log`。旧挑战仍可从 `/map`、`/quests` 及原有井号链接访问。

自行放到 HTTPS 反向代理后运行时，将 `ARCHIPELAGO_ORIGIN` 设为最终入口的协议和域名。让代理保留请求的原始 Host，并在飞书后台为该入口添加对应的 `/auth/feishu/callback`。

## 在 Vercel 自行部署

在 Vercel 导入 GitHub 仓库，Root Directory 使用仓库根目录，Framework Preset 选择 Next.js，构建命令使用 `npm run build`。如果原项目曾手动将 Output Directory 设为 `public`，清除该覆盖并启用 Next.js 默认输出目录。 [Next.js 部署文档](https://nextjs.org/docs/app/getting-started/deploying)

在 Vercel 项目的 Production 环境变量中添加 `FEISHU_APP_ID`、`FEISHU_APP_SECRET` 和 `ARCHIPELAGO_ORIGIN`。例如，入口是 `https://learn-hub.example.com` 时，将 `ARCHIPELAGO_ORIGIN` 设为该地址，在飞书开放平台添加 `https://learn-hub.example.com/auth/feishu/callback`。本机测试可继续使用原来的回调。保存环境变量后创建新的部署。 [Vercel 环境变量文档](https://vercel.com/docs/environment-variables)
