import { notFound } from "next/navigation";
import { LearningLevel } from "../../../../../components/learning-world.jsx";
import { worlds } from "../../../../../lib/worlds.js";

export async function generateMetadata({ params }) {
  const { id, level } = await params;
  return { title: worlds.find((world) => world.id === id)?.levels.find((item) => item.id === level)?.title ?? "学习关卡" };
}

export default async function LevelPage({ params }) {
  const { id, level } = await params;
  const world = worlds.find((item) => item.id === id);
  const current = world?.levels.find((item) => item.id === level);
  if (!current) notFound();
  return <LearningLevel key={id + "/" + level} world={world} level={current} />;
}
