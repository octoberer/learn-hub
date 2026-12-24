import "server-only";
import { cache } from "react";
import { sources } from "../content/library.js";
import { currentSession } from "./current-session.js";
import { getActivity, getCuratedRatings, getUploads, storageMode } from "./storage.js";
import { withReaders } from "./activity.js";
import { ratingDetail, summarize } from "./quality.js";
import { uploadId } from "./upload.js";

export const catalog = cache(async (detailId, list = false) => {
  const { account } = await currentSession();
  if (!account) return null;
  const mode = storageMode();
  const qualityFor = (id, rows) => (id === detailId ? ratingDetail : summarize)(rows, account.id);
  // Network and upload pages only need the source metadata. Detail pages read
  // fresh reviews for their source; lists can share brief snapshots.
  const needsRatings = list || (detailId && !uploadId.test(detailId));
  const [uploads, ratings, activity] = await Promise.allSettled([
    getUploads({ forDisplay: !detailId }),
    needsRatings ? getCuratedRatings({ forDisplay: list }) : null,
    list ? getActivity({ forDisplay: true }) : null,
  ]);
  const bySource = needsRatings && ratings.status === "fulfilled" ? Map.groupBy(ratings.value, r => r.id) : null;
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
  const items = [...team, ...curated];
  const rows = activity.status === "fulfilled" ? activity.value : null;
  return { sources: list ? withReaders(items, rows) : items, mode, warning };
});

export const listCatalog = () => catalog(undefined, true);
