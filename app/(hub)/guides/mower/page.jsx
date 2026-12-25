import { listCatalog } from "../../../../lib/catalog.js";
import { mowerPartsFor, mowerTitle } from "../../../../content/mower.js";
import { MowerGuide } from "../../../../components/mower-guide.jsx";
import Link from "next/link";
import { Bookmark } from "../../../../components/guide-tabs.jsx";
import { Icon } from "../../../../components/icons.jsx";

export const metadata = { title: mowerTitle };

export default async function MowerPage() {
  const data = await listCatalog();
  if (!data) return null;
  const sources = data.sources.filter((source) => mowerPartsFor(source).length);
  return (
    <>
      <div className="sol-row">
        <Link href="/guides/knowledge">
          <Icon name="back" /> 外部知识专题
        </Link>
        <Bookmark slug="mower" />
      </div>
      <MowerGuide sources={sources} warning={data.warning} />
    </>
  );
}
