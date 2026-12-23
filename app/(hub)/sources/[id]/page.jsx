import { notFound } from "next/navigation";
import { currentSession } from "../../../../lib/current-session.js";
import { Source } from "../../../../components/source.jsx";
import { sources, topics } from "../../../../content/library.js";

async function findSource(params) {
  const { id } = await params;
  return sources.find(item => item.id === id);
}

export async function generateMetadata({ params }) {
  if (!(await currentSession()).account) return {};
  return { title: (await findSource(params))?.question };
}

export default async function SourcePage({ params }) {
  if (!(await currentSession()).account) return null;
  const source = await findSource(params);
  if (!source) notFound();
  const related = source.related.map(([id, reason]) => {
    const { question, language } = sources.find(item => item.id === id);
    return { id, question, reason, language };
  });
  return <Source key={source.id} source={source} topics={topics} related={related} />;
}
