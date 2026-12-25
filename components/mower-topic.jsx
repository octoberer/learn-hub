import { listCatalog } from "../lib/catalog.js";
import { visibleTopicIds } from "../content/knowledge.js";
import { mowerPartsFor } from "../content/mower.js";
import { MowerGuide } from "./mower-guide.jsx";

// The default Guides view and existing /guides/mower bookmarks share one catalog snapshot.
export async function MowerTopic() {
  const data = await listCatalog();
  if (!data) return null;
  const sources = data.sources.filter(source => mowerPartsFor(source).length);
  return <MowerGuide sources={sources} visible={visibleTopicIds(data.sources)} warning={data.warning} />;
}
