import { listCatalog } from "../../../../lib/catalog.js";
import { mowerPartsFor, mowerTitle } from "../../../../content/mower.js";
import { MowerGuide } from "../../../../components/mower-guide.jsx";

export const metadata = { title: mowerTitle };

export default async function MowerPage() {
  const data = await listCatalog();
  if (!data) return null;
  const sources = data.sources.filter(source => mowerPartsFor(source).length);
  return <MowerGuide sources={sources} warning={data.warning} />;
}
