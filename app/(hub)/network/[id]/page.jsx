import { notFound } from "next/navigation";
import { catalog } from "../../../../lib/catalog.js";
import { Network } from "../../../../components/network.jsx";

export const metadata = { title: "资料关系图" };

export default async function NetworkPage({ params }) {
  const data = await catalog();
  if (!data) return null;
  const { id } = await params;
  if (!data.sources.some(item => item.id === id)) {
    if (data.warning) return <p className="warning" role="alert">{data.warning}</p>;
    notFound();
  }
  const sources = data.sources.map(({ id, label, title, question, publisher, language, topics, related }) =>
    ({ id, label: label || title, title, question, publisher, language, topics, related }));
  return <>
    {data.warning && <p role="alert" className="warning">{data.warning}</p>}
    <Network key={id} sources={sources} initial={id} />
  </>;
}
