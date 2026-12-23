import { catalog } from "../../lib/catalog.js";
import { Directory } from "../../components/directory.jsx";
import { topics } from "../../content/topics.js";

export default async function Home() {
  const data = await catalog();
  if (!data) return null;
  return <Directory sources={data.sources} topics={topics} warning={data.warning} />;
}
