import { notFound } from "next/navigation";
import { catalog } from "../../../../lib/catalog.js";
import { connections } from "../../../../lib/library.js";
import { Source } from "../../../../components/source.jsx";
import { visibleTopicIds } from "../../../../content/knowledge.js";
import { mowerPartsFor } from "../../../../content/mower.js";
import { topics } from "../../../../content/topics.js";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await catalog(id);
  return { title: data?.sources.find(item => item.id === id)?.question };
}

export default async function SourcePage({ params }) {
  const { id } = await params;
  const data = await catalog(id);
  if (!data) return null;
  const source = data.sources.find(item => item.id === id);
  if (!source && data.warning) return <p className="warning" role="alert">{data.warning}</p>;
  if (!source) notFound();
  const options = source.canManage ? data.sources.filter(s => s.id !== id).map(({ id, title }) => ({ id, title })) : [];
  const visible = visibleTopicIds(data.sources);
  const parts = mowerPartsFor(source).filter(part => visible.has(part.id));
  return <Source key={source.id} parts={parts} source={source} topics={topics} related={connections(source, data.sources)} options={options} />;
}
