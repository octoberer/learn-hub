import { catalog } from "../../../lib/catalog.js";
import { Saved } from "../../../components/saved.jsx";
import { topics } from "../../../content/topics.js";

export const metadata = { title: "我的资料" };
export default async function SavedPage({ searchParams }) {
  const { tab } = await searchParams;
  const data = await catalog(undefined, tab === "trash" ? "trash" : "saved");
  if (!data) return null;
  return <>{data.warning && <p className="warning" role="alert">{data.warning}</p>}
    <Saved sources={data.sources} topics={topics} trash={data.trash} /></>;
}
