import { notFound } from "next/navigation";
import { LearningWorld } from "../../../../components/learning-world.jsx";
import { worlds } from "../../../../lib/worlds.js";

export async function generateMetadata({ params }) {
  const { id } = await params;
  return { title: worlds.find((world) => world.id === id)?.title ?? "项目世界" };
}

export default async function WorldPage({ params }) {
  const { id } = await params;
  const world = worlds.find((item) => item.id === id);
  if (!world) notFound();
  return <LearningWorld world={world} />;
}
