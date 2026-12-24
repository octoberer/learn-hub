import "server-only";
import { cache } from "react";
import { publicDocument, resolveCatalog } from "./documents.js";
import { currentSession } from "./current-session.js";
import { getActivity, getCuratedRatings, getCatalogRows, storageMode } from "./storage.js";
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
  const [index, ratings, activity] = await Promise.allSettled([
    getCatalogRows({ forDisplay: !detailId }),
    needsRatings ? getCuratedRatings({ forDisplay: list }) : null,
    list ? getActivity({ forDisplay: true }) : null,
  ]);
  const bySource = needsRatings && ratings.status === "fulfilled" ? Map.groupBy(ratings.value, r => r.id) : null;
  const failed = index.status === "rejected";
  // Never show a deleted or superseded seed when the configured index fails.
  const catalog = failed && mode !== "unavailable" ? { curated: [], uploads: [] } :
    resolveCatalog(failed ? [] : index.value);
  const curated = catalog.curated.map(item => ({
    ...publicDocument(item, failed ? null : account), quality: bySource ? qualityFor(item.id, bySource.get(item.id) ?? []) : null,
  }));
  const team = catalog.uploads.map(item => ({
    ...publicDocument(item, account), quality: qualityFor(item.id, item.ratings ?? []),
  }));
  const warning = failed ? (mode === "unavailable"
    ? "此环境尚未配置团队存储，暂时只显示精选资料。"
    : "团队资料暂时无法读取，请稍后刷新。") : null;
  const items = [...team, ...curated];
  const rows = activity.status === "fulfilled" ? activity.value : null;
  return { sources: list ? withReaders(items, rows) : items, mode, warning };
});

export const listCatalog = () => catalog(undefined, true);
