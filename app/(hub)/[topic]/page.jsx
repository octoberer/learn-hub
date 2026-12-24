import { notFound } from "next/navigation";
import { currentSession } from "../../../lib/current-session.js";
import { listCatalog } from "../../../lib/catalog.js";
import { Directory } from "../../../components/directory.jsx";
import { sections, topics } from "../../../content/topics.js";
import { currentWeek } from "../../../lib/weeks.js";

export async function generateMetadata({ params }) {
  if (!(await currentSession()).account) return {};
  const { topic } = await params;
  return { title: sections.find(t => t.id === topic)?.name };
}

export default async function Topic({ params }) {
  const { topic } = await params;
  const selected = sections.find(t => t.id === topic);
  if (!selected) notFound();
  const data = await listCatalog();
  if (!data) return null;
  return <Directory key={topic} sources={data.sources} topics={topics} active={selected} warning={data.warning} current={currentWeek()} />;
}
