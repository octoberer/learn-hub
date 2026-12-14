# 系统群岛

在本机运行的研发技术闯关游戏。使用 Node.js 22 或更新版本。

## 配置飞书登录

1. 在飞书开放平台选择或创建企业自建应用。将它的 App ID 和 App Secret 填入项目下的 `.env`。如没有 `.env`，从 `.env.example` 复制一份。从飞书工作台进入游戏时，再为应用配置「网页应用」入口。
2. 在应用的「安全设置」添加完整的「重定向 URL」 `http://127.0.0.1:46827/auth/feishu/callback`。在「权限管理」启用用户身份的「获取用户基本信息」权限 `contact:user.base:readonly`。让应用版本生效，并把要登录的飞书账号加入应用可用范围。
3. 在项目目录运行 `node server.mjs`，用本机浏览器打开 [系统群岛](http://127.0.0.1:46827/)。修改 `.env` 后重新启动服务，并使用与飞书回调同一个地址和端口访问。

参考 [通过飞书登录 Web 应用](https://www.feishu.cn/content/7317091221654224898)和[获取访问凭证](https://open.feishu.cn/document/server-docs/api-call-guide/calling-process/get-access-token?lang=zh-CN)。

## 登录与存档

- 飞书授权码由本地服务换取身份。应用仅保留本地会话所需的账号标识、显示名称和会话到期时间。重启服务后重新登录。
- 关卡进度和航行记录保存在当前浏览器，按飞书账号区分。航行日志可以导出。
- 在同一浏览器和本机地址已有旧的匿名进度时，可在「航行日志」将其导入空的账号存档。

自行放到 HTTPS 反向代理后运行时，将 `ARCHIPELAGO_ORIGIN` 设为最终入口的协议和域名。让代理保留请求的原始 Host，并在飞书后台为该入口添加对应的 `/auth/feishu/callback`。默认监听地址是 `127.0.0.1`。
