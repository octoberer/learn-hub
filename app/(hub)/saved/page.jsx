import { catalog } from "../../../lib/catalog.js";
import { Saved } from "../../../components/saved.jsx";
import { topics } from "../../../content/topics.js";
import { currentSession } from "../../../lib/current-session.js";
import { siteOrigins } from "../../../lib/origins.js";

export const metadata = { title: "我的资料" };
export default async function SavedPage() {
  const data = await catalog();
  if (!data) return null;
  const { origin } = await currentSession();
  const { primary, legacy } = siteOrigins();
  return <>{data.warning && <p className="warning" role="alert">{data.warning}</p>}
    {legacy && <p className="description">{origin === primary.origin
      ? <>旧站的收藏和笔记保存在原浏览器中。<a href={legacy.origin + "/saved"}>打开旧站查看或导出</a></>
      : <>这里保留了当前浏览器在旧站的个人记录。<a href={primary.origin + "/saved"}>前往新站</a></>}
    </p>}
    <Saved sources={data.sources} topics={topics} /></>;
}
