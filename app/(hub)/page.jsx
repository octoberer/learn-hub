import { currentSession } from "../../lib/current-session.js";
import { Directory } from "../../components/directory.jsx";
import { sources, topics } from "../../content/library.js";

export default async function Home() {
  if (!(await currentSession()).account) return null;
  return <Directory sources={sources} topics={topics} />;
}
