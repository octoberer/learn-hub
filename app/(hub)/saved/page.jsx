import { currentSession } from "../../../lib/current-session.js";
import { Saved } from "../../../components/saved.jsx";
import { sources, topics } from "../../../content/library.js";

export const metadata = { title: "我的资料" };
export default async function SavedPage() {
  if (!(await currentSession()).account) return null;
  return <Saved sources={sources} topics={topics} />;
}
