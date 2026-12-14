# 系统群岛

在本机运行的研发技术闯关游戏。使用 Node.js 22 或更新版本。

## 配置飞书登录

1. 在飞书开放平台选择或创建企业自建应用。将它的 App ID 和 App Secret 填入项目下的 `.env`。如没有 `.env`，从 `.env.example` 复制一份。从飞书工作台进入游戏时，再为应用配置「网页应用」入口。
2. 在应用的「安全设置」添加完整的「重定向 URL」 `http://127.0.0.1:46827/auth/feishu/callback`。在「权限管理」启用用户身份的「获取用户基本信息」权限 `contact:user.base:readonly`。让应用版本生效，并把要登录的飞书账号加入应用可用范围。
3. 在项目目录运行 `node server.mjs`，用本机浏览器打开 [系统群岛](http://127.0.0.1:46827/)。修改 `.env` 后重新启动服务，并使用与飞书回调同一个地址和端口访问。

参考 [通过飞书登录 Web 应用](https://www.feishu.cn/content/7317091221654224898)和[获取访问凭证](https://open.feishu.cn/document/server-docs/api-call-guide/calling-process/get-access-token?lang=zh-CN)。

## 登录与存档

- 服务端使用飞书授权码换取身份。会话保存账号标识、显示名称和到期时间。本地进程重启后需要重新登录。
- 关卡进度和航行记录保存在当前浏览器，按飞书账号区分。航行日志可以导出。
- 在同一浏览器和本机地址已有旧的匿名进度时，可在「航行日志」将其导入空的账号存档。

自行放到 HTTPS 反向代理后运行时，将 `ARCHIPELAGO_ORIGIN` 设为最终入口的协议和域名。让代理保留请求的原始 Host，并在飞书后台为该入口添加对应的 `/auth/feishu/callback`。默认监听地址是 `127.0.0.1`。

## 在 Vercel 自行部署

在 Vercel 导入 GitHub 仓库，Root Directory 使用仓库根目录，Framework Preset 选择 Other。构建命令留空，输出目录按 `vercel.json` 使用 `public`。首页和飞书登录由 Node.js Function 处理。 [Vercel Node.js Function 文档](https://vercel.com/docs/functions/runtimes/node-js)

在 Vercel 项目的 Production 环境变量中添加 `FEISHU_APP_ID`、`FEISHU_APP_SECRET` 和 `ARCHIPELAGO_ORIGIN`。例如，入口是 `https://learn-hub.example.com` 时，将 `ARCHIPELAGO_ORIGIN` 设为该地址，在飞书开放平台添加 `https://learn-hub.example.com/auth/feishu/callback`。本机测试可继续使用原来的回调。保存环境变量后创建新的部署。 [Vercel 环境变量文档](https://vercel.com/docs/environment-variables)

Vercel 的授权状态和会话使用绑定到站点域名的加密 Cookie。退出会清除当前浏览器的会话 Cookie。Cookie 到期或飞书应用凭证变更后无法继续使用。
