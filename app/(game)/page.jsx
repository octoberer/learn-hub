import { currentSession } from "../../lib/current-session.js";
import { ProjectMap } from "../../components/learning-world.jsx";
import { AtlasPreview } from "../../components/atlas/overview.jsx";

export const metadata = { title: "项目地图" };

export default async function MapPage() {
  if (!(await currentSession()).account) return null;
  return <ProjectMap><AtlasPreview /></ProjectMap>;
}
