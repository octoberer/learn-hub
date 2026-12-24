# Learn Hub

结合割草机器人业务与个人技术成长的研发资料库，使用 Next.js App Router。需要 Node.js 22 或更新版本。

## 本地启动

从项目目录启动服务。

```sh
npm ci
npm run dev
```

打开 [本地 Learn Hub](http://127.0.0.1:46827/)。验证生产版时先运行 `npm run build`，再运行 `npm start`。

## 在 Hub 里交付学习内容

[资料库](http://127.0.0.1:46827/) 按[业务领域](http://127.0.0.1:46827/business)、[专业技术](http://127.0.0.1:46827/engineering)、[基础学科](http://127.0.0.1:46827/foundations)、[技术探索](http://127.0.0.1:46827/exploration)组织。可以叠加 [Fleet 多机调度](http://127.0.0.1:46827/fleet)、[RTK 版](http://127.0.0.1:46827/rtk) 或 [激光版](http://127.0.0.1:46827/laser) 产品线筛选，再按来源、语言和类型缩小范围。点开一个问题，可以查看原文位置、它与业务的关系、适用范围和关联资料。

- 在 `content/topics.js` 维护分类和产品线，页面路由和登录返回地址共用这份定义。在 `content/library.js` 维护精选资料。每份原文保留一个稳定 ID，`topics[0]` 为主主题，后续为关联主题。旧上传按原顺序读取。维度从主题推导，`direction` 只能属于主主题。维度和主题包含关联资料，同一份资料在一个维度内只计一次。`products` 选填，`tags` 参与搜索。
- 优先收录公开易读的中文一手资料，直接链接到示例、图表或小节。保留外文时，给出便于在页面查找的原文关键词，说明它们的含义。发布前在普通浏览器核对标题、语言、正文和小节锚点。
- 站内只做问题索引和选材说明。厂商案例注明背景，通用技术资料写明适用边界。图中用 `label` 显示短标题。`related` 的每一项依次填入目标资料 ID、关联理由和类型。旧数据省略类型时显示为「补充阅读」。
- 运行 `node --test tests/*.test.mjs` 和 `npm run build` 检查目录、登录路径、上传校验、存储兼容性和构建。

## 资料关系图

从目录或资料详情页打开[关系图](http://127.0.0.1:46827/network/routes)。目录入口以当前第一条结果为中心。点选节点可查看资料和关联理由，用「设为中心」继续展开。关系图不规定阅读顺序。

- 「资料关联」显示编辑或上传者明确添加的关系，包括直接关联、分支之间的连接和向外延伸一层的资料。引用方向不同的两条说明可以分别保留。共同指向的一份资料只显示一次。
- 「共同主题」通过知识主题寻找其他原文。同主题不会自动生成资料之间的关联。
- 每页最多显示 6 个直接分支，向外延伸部分在电脑端每页最多显示 12 份，窄屏每页最多 3 份。翻页仅调整展示范围。

## 成员上传与共享

飞书登录后可在[上传资料](http://127.0.0.1:46827/upload)发布 HTTPS 链接或单个文件。填写标题，选择一个维度和一个主主题，可选细分方向、跨维度关联主题和技术标签。上传者可在资料详情页修改分类。产品线、推荐理由、原文位置都可选填。可关联多份资料，逐条选择「原理与应用」「方案对照」「场景案例」「环节衔接」或「补充阅读」。上传者可在自己的资料详情页修改关联，无法改动他人在其他资料上添加的关联。

- 支持 PDF、DOCX、PPTX、XLSX、Markdown、TXT、CSV、PNG、JPG、JPEG、WebP。文件上限 25 MB，每段最多 3 MB，全部到齐后才加入目录。文件通过登录校验后以附件形式下载。
- 所有可登录该站的成员都能看到已发布资料和上传者姓名。上传者可在[我的上传](http://127.0.0.1:46827/saved?tab=uploads)打开详情，移除本人的资料及关联。请确认飞书应用的可用范围和资料分享权限。
- 本机未设置 R2 时，上传内容存入项目下的 `.learn-hub-data/`，仅适合单进程本地开发。该目录不随 Git 或 Vercel 发布。Vercel 环境或 R2 配置不全时不会退回本地存储。若团队存储不可用，站点保留精选资料并暂停上传。

### Cloudflare R2

使用私有存储桶，只给服务端密钥授予该桶的对象读写权限。将 `R2_ACCOUNT_ID`、`R2_BUCKET`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY` 配置为 Vercel 对应环境的 Secret。浏览器只访问站内 `/api/uploads` 接口，无需开放存储桶的公共访问。

资料索引保存在桶内的 `library/catalog.json`，通过 ETag 条件写入处理并发更新。上传清单和文件分段也在 `library/` 下。备份时应保留整个目录。

## 资料质量

登录成员可以在[资料详情](http://127.0.0.1:46827/sources/transaction#quality)选择「推荐」「可参考」或「有问题」，再选填理由。每个飞书账号对一份资料只有一票，可修改或撤回。目录中的质量筛选可查找有人推荐、有人反馈问题、本人已评价或暂无评价的资料。同一份资料可以同时有人推荐和反馈问题。

团队可见各档人数和各理由票数。多人选择多个理由时，理由总票数可能多于评价人数。除自己的选择外，浏览器不会收到其他评价人的账号或逐票记录。在人数很少的小组里仍可能根据计数变化推断是谁投了票。

评价通过同站登录会话写入私有存储。服务端以内部账号标识区分投票，精选资料用独立的 `library/quality.json`，上传资料的评价随资料保存在 `library/catalog.json` 并随删除一起移除。和上传一样，R2 遇到并发写入会用最新版本重试。本机使用 `.learn-hub-data/` 下的同名文件。无需新增环境变量。

## 配置飞书登录

1. 在飞书开放平台选择或创建企业自建应用。将它的 App ID 和 App Secret 填入项目下的 `.env`。如没有 `.env`，从 `.env.example` 复制一份。从飞书工作台访问资料库时，再为应用配置「网页应用」入口。
2. 在应用的「安全设置」添加完整的「重定向 URL」 `http://127.0.0.1:46827/auth/feishu/callback`。在「权限管理」启用用户身份的「获取用户基本信息」权限 `contact:user.base:readonly`。让应用版本生效，并把要登录的飞书账号加入应用可用范围。
3. 修改 `.env` 后重启 Next.js。本机访问地址需要和飞书回调使用相同的主机和端口。

参考 [通过飞书登录 Web 应用](https://www.feishu.cn/content/7317091221654224898)和[获取访问凭证](https://open.feishu.cn/document/server-docs/api-call-guide/calling-process/get-access-token?lang=zh-CN)。

当应用所有者能登录、其他同事被飞书拒绝时，先确认同事使用的企业身份，再核对飞书管理后台的应用可用范围与禁用名单，以及开发者后台已发布版本的可用范围。由管理员按需调整，或在开发者后台按发布页给出的审核规则提交版本。详见[飞书自建应用发布与审核](https://open.feishu.cn/document/best-practices/intro-to-custom-app-review?lang=zh-CN)。

## 登录与存档

- Next.js 的 Route Handlers 用飞书授权码换取身份。授权状态和会话由绑定到站点域名的加密 Cookie 保存。退出会清除当前浏览器的会话 Cookie。Cookie 到期或飞书应用凭证变更后无法继续使用。
- [我的资料](http://127.0.0.1:46827/saved) 按飞书账号在当前浏览器的本地存储中保留收藏、笔记和最近打开的原文。收藏和笔记可以一起导出为 Markdown。换浏览器或访问域名后不会自动同步。
- 旧版按账号保存的目标和文字笔记可在「早期笔记」查看和导出。旧数据只读，匿名记录不会自动归入任何账号。旧入口的跳转在 `next.config.mjs` 中维护。

自行放到 HTTPS 反向代理后运行时，将 `ARCHIPELAGO_ORIGIN` 设为最终入口的协议和域名。让代理保留请求的原始 Host，并在飞书后台为该入口添加对应的 `/auth/feishu/callback`。

### 迁移到自定义域名

[Learn Hub 正式入口](https://learn.pandag.com/) 使用 Production 的 `LEARN_HUB_ORIGIN`。迁移期间，`ARCHIPELAGO_ORIGIN` 保留旧站地址，两个域名都要在飞书登记各自的 `/auth/feishu/callback`。域名变更后需要重新构建，项目沿用 Git 自动发布。

旧站首页、主题、原文详情、资料关系图和上传页会临时重定向到新站。浏览器按域名隔离登录状态与个人记录，需在新站重新登录。团队资料共用原来的 R2 桶。请在原浏览器打开[旧站我的资料](https://learn-hub-gules-beta.vercel.app/saved)查看或导出旧收藏和笔记。迁移期间保留旧域名的解析、绑定与飞书回调。

## 在 Vercel 自行部署

在 Vercel 导入 GitHub 仓库，Root Directory 使用仓库根目录，Framework Preset 选择 Next.js，构建命令使用 `npm run build`。如果原项目曾手动将 Output Directory 设为 `public`，清除该覆盖并启用 Next.js 默认输出目录。 [Next.js 部署文档](https://nextjs.org/docs/app/getting-started/deploying)

在 Vercel 项目的 Production 环境变量中添加 `FEISHU_APP_ID`、`FEISHU_APP_SECRET` 和 `ARCHIPELAGO_ORIGIN`。例如，入口是 `https://learn-hub.example.com` 时，将 `ARCHIPELAGO_ORIGIN` 设为该地址，在飞书开放平台添加 `https://learn-hub.example.com/auth/feishu/callback`。本机测试可继续使用原来的回调。保存环境变量后创建新的部署。 [Vercel 环境变量文档](https://vercel.com/docs/environment-variables)
