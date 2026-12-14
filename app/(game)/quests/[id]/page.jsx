import { notFound } from "next/navigation";
import { Quest } from "../../../../components/quest.jsx";
import { missions } from "../../../../lib/campaign.js";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: missions.find((mission) => mission.id === id)?.title ?? "关卡" };
}

export default async function QuestPage({ params }) {
  const { id } = await params;
  if (!missions.some((mission) => mission.id === id)) notFound();
  return <Quest key={id} id={id} />;
}
