import { notFound } from "next/navigation";
import { catalog } from "../../../../lib/catalog.js";
import { connections } from "../../../../lib/library.js";
import { Source } from "../../../../components/source.jsx";
import { topics } from "../../../../content/topics.js";

export async function generateMetadata({ params }) {
  const { id } = await params;
  const data = await catalog();
  return { title: data?.sources.find(item => item.id === id)?.question };
}

export default async function SourcePage({ params }) {
  const data = await catalog();
  if (!data) return null;
  const { id } = await params;
  const source = data.sources.find(item => item.id === id);
  if (!source && data.warning) return <p className="warning" role="alert">{data.warning}</p>;
  if (!source) notFound();
  const options = source.mine ? data.sources.filter(s => s.id !== id).map(({ id, title }) => ({ id, title })) : [];
  return <Source key={source.id} source={source} topics={topics} related={connections(source, data.sources)} options={options} />;
}
