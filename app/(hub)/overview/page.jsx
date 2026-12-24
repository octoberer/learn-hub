import { notFound } from "next/navigation";
import { resolveCatalog } from "../../../lib/documents.js";
import { Overview } from "../../../components/overview.jsx";
import { overview } from "../../../lib/activity.js";
import { isAdmin } from "../../../lib/admin.js";
import { currentSession } from "../../../lib/current-session.js";
import { getActivity, getCuratedRatings, getCatalogRows } from "../../../lib/storage.js";

export const metadata = { title: "使用概览" };

export default async function OverviewPage({ searchParams }) {
  const { account } = await currentSession();
  if (!account) return null;
  if (!isAdmin(account)) notFound();

  const { days } = await searchParams;
  const period = days === "all" ? 0 : days === "30" ? 30 : 7;
  let data;
  try {
    data = await Promise.all([getActivity(), getCatalogRows(), getCuratedRatings()]);
  } catch {
    return <p role="alert" className="warning">使用记录暂时无法读取，请稍后刷新。</p>;
  }
  const [activity, rows, ratings] = data;
  const { curated, uploads } = resolveCatalog(rows);
  return <Overview period={period} people={overview(activity, curated, uploads, ratings, period)} />;
}
