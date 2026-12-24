import "server-only";
import { cache } from "react";
import { sources } from "../content/library.js";
import { currentSession } from "./current-session.js";
import { getCuratedRatings, getUploads, storageMode } from "./storage.js";
import { ratingDetail, summarize } from "./quality.js";

export const catalog = cache(async detailId => {
  const { account } = await currentSession();
  if (!account) return null;
  const mode = storageMode();
  const qualityFor = (id, rows) => (id === detailId ? ratingDetail : summarize)(rows, account.id);
  // An unavailable rating index must not hide documents or look like zero votes.
  const [uploads, ratings] = await Promise.allSettled([getUploads(), getCuratedRatings()]);
  const bySource = ratings.status === "fulfilled" ? Map.groupBy(ratings.value, r => r.id) : null;
  const curated = sources.map(item => ({
    ...item, quality: bySource ? qualityFor(item.id, bySource.get(item.id) ?? []) : null,
  }));
  const team = uploads.status === "fulfilled" ? uploads.value.map(({ owner, ratings = [], ...item }) => ({
    ...item, mine: account.id === owner, quality: qualityFor(item.id, ratings),
    url: item.file ? "/api/uploads/" + item.id : item.url,
  })) : [];
  const warning = uploads.status === "rejected" ? (mode === "unavailable"
    ? "此环境尚未配置团队存储，暂时只显示精选资料。"
    : "团队存储暂时无法访问。当前仅显示精选资料，请稍后刷新。") : null;
  return { sources: [...team, ...curated], mode, warning };
});
