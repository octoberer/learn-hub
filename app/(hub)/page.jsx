import { listCatalog } from "../../lib/catalog.js";
import { Directory } from "../../components/directory.jsx";
import { topics } from "../../content/topics.js";
import { currentWeek } from "../../lib/weeks.js";

export default async function Home() {
  const data = await listCatalog();
  if (!data) return null;
  return <Directory sources={data.sources} topics={topics} warning={data.warning} current={currentWeek()} />;
}
