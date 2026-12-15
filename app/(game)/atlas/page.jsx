import { currentSession } from "../../../lib/current-session.js";
import { AtlasOverview } from "../../../components/atlas/overview.jsx";

export const metadata = { title: "知识全景" };

export default async function AtlasPage() {
  if (!(await currentSession()).account) return null;
  return <AtlasOverview />;
}
