# Learn Hub

围绕割草机器人业务问题组织外部原始资料的研发资料库，使用 Next.js App Router。需要 Node.js 22 或更新版本。

## 本地启动

从项目目录启动服务。

```sh
npm ci
npm run dev
```

打开 [本地 Learn Hub](http://127.0.0.1:46827/)。验证生产版时先运行 `npm run build`，再运行 `npm start`。

## 在 Hub 里交付学习内容

[资料库](http://127.0.0.1:46827/) 提供问题和原文索引，可按业务主题、来源、语言和类型筛选。读者点开一个问题，可以查看原文位置、它与业务的关系、适用范围和相关问题。点原文标题可以直接在新标签页打开外部文档。

- [Fleet 多机调度](http://127.0.0.1:46827/fleet)、[RTK 版](http://127.0.0.1:46827/rtk) 和 [激光版](http://127.0.0.1:46827/laser) 共用 `content/library.js` 的资料目录。一份原文可挂在多个主题下，只保留一个稳定 ID。
- 优先收录公开易读的中文一手资料，直接链接到示例、图表或小节。保留外文时，给出便于在页面查找的原文关键词，说明它们的含义。发布前在普通浏览器核对标题、语言、正文和小节锚点。
- 站内只做问题索引和选材说明。厂商案例注明背景，通用技术资料写明适用边界。每条 `related` 包含另一条资料的 ID 和关联理由，读者可以自由选择。
- 新主题还要在 `lib/paths.js` 的登录返回地址中列出。运行 `node --test tests/*.test.mjs` 和 `npm run build` 检查目录、登录路径、存储兼容性和构建。

## 配置飞书登录

1. 在飞书开放平台选择或创建企业自建应用。将它的 App ID 和 App Secret 填入项目下的 `.env`。如没有 `.env`，从 `.env.example` 复制一份。从飞书工作台访问资料库时，再为应用配置「网页应用」入口。
2. 在应用的「安全设置」添加完整的「重定向 URL」 `http://127.0.0.1:46827/auth/feishu/callback`。在「权限管理」启用用户身份的「获取用户基本信息」权限 `contact:user.base:readonly`。让应用版本生效，并把要登录的飞书账号加入应用可用范围。
3. 修改 `.env` 后重启 Next.js。本机访问地址需要和飞书回调使用相同的主机和端口。

参考 [通过飞书登录 Web 应用](https://www.feishu.cn/content/7317091221654224898)和[获取访问凭证](https://open.feishu.cn/document/server-docs/api-call-guide/calling-process/get-access-token?lang=zh-CN)。

## 登录与存档

- Next.js 的 Route Handlers 用飞书授权码换取身份。授权状态和会话由绑定到站点域名的加密 Cookie 保存。退出会清除当前浏览器的会话 Cookie。Cookie 到期或飞书应用凭证变更后无法继续使用。
- [我的资料](http://127.0.0.1:46827/saved) 按飞书账号在当前浏览器的本地存储中保留收藏、笔记和最近打开的原文。收藏和笔记可以一起导出为 Markdown。换浏览器或访问域名后不会自动同步。
- 旧版按账号保存的目标和文字笔记可在「早期笔记」查看和导出。旧数据只读，匿名记录不会自动归入任何账号。旧入口的跳转在 `next.config.mjs` 中维护。

自行放到 HTTPS 反向代理后运行时，将 `ARCHIPELAGO_ORIGIN` 设为最终入口的协议和域名。让代理保留请求的原始 Host，并在飞书后台为该入口添加对应的 `/auth/feishu/callback`。

## 在 Vercel 自行部署

在 Vercel 导入 GitHub 仓库，Root Directory 使用仓库根目录，Framework Preset 选择 Next.js，构建命令使用 `npm run build`。如果原项目曾手动将 Output Directory 设为 `public`，清除该覆盖并启用 Next.js 默认输出目录。 [Next.js 部署文档](https://nextjs.org/docs/app/getting-started/deploying)

在 Vercel 项目的 Production 环境变量中添加 `FEISHU_APP_ID`、`FEISHU_APP_SECRET` 和 `ARCHIPELAGO_ORIGIN`。例如，入口是 `https://learn-hub.example.com` 时，将 `ARCHIPELAGO_ORIGIN` 设为该地址，在飞书开放平台添加 `https://learn-hub.example.com/auth/feishu/callback`。本机测试可继续使用原来的回调。保存环境变量后创建新的部署。 [Vercel 环境变量文档](https://vercel.com/docs/environment-variables)
