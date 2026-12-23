import { notFound } from "next/navigation";
import { currentSession } from "../../../lib/current-session.js";
import { Directory } from "../../../components/directory.jsx";
import { sources, topics } from "../../../content/library.js";

export async function generateMetadata({ params }) {
  if (!(await currentSession()).account) return {};
  const { topic } = await params;
  return { title: topics.find(t => t.id === topic)?.name };
}

export default async function Topic({ params }) {
  const { topic } = await params;
  const selected = topics.find(t => t.id === topic);
  if (!selected) notFound();
  if (!(await currentSession()).account) return null;
  return <Directory key={topic} sources={sources} topics={topics} active={selected} />;
}
