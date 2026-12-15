import { currentSession } from "../../../../lib/current-session.js";
import { notFound } from "next/navigation";
import { findEntry, labs } from "../../../../lib/atlas.js";
import { AtlasNav, Foundations, Library, Lab, Topic } from "../../../../components/atlas/reader.jsx";

export async function generateMetadata({ params }) {
  if (!(await currentSession()).account) return { title: "知识全景" };
  const entry = findEntry((await params).slug);
  return { title: entry ? entry.title + " · 知识全景" : "知识全景" };
}

export default async function AtlasArticle({ params }) {
  if (!(await currentSession()).account) return null;
  const { slug } = await params;
  const entry = findEntry(slug);
  if (!entry) notFound();

  return <>
    <AtlasNav entry={entry} />
    {slug === "foundations" ? <Foundations /> :
      slug === "library" ? <Library /> :
      labs.includes(entry) ? <Lab lab={entry} /> : <Topic topic={entry} />}
  </>;
}
