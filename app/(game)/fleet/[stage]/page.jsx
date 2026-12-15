import { notFound } from "next/navigation";
import { currentSession } from "../../../../lib/current-session.js";
import { fleetStages } from "../../../../lib/fleet.js";
import { lessons } from "../../../../content/fleet.js";
import { Chapter } from "../../../../components/fleet/chapter.jsx";

const findStage = (slug) => fleetStages.find((stage) => stage.id === slug);

export async function generateMetadata({ params }) {
  if (!(await currentSession()).account) return { title: "Fleet 多机调度" };
  const stage = findStage((await params).stage);
  return { title: stage ? stage.title + " · Fleet 多机调度" : "Fleet 多机调度" };
}

export default async function StagePage({ params }) {
  if (!(await currentSession()).account) return null;
  const stage = findStage((await params).stage);
  if (!stage) notFound();
  return <Chapter stage={stage} lesson={lessons[stage.id]} />;
}
