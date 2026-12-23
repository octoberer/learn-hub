import "server-only";
import { cache } from "react";
import { sources } from "../content/library.js";
import { currentSession } from "./current-session.js";
import { getUploads, storageMode } from "./storage.js";

export const catalog = cache(async () => {
  const { account } = await currentSession();
  if (!account) return null;
  const mode = storageMode();
  try {
    const uploads = (await getUploads()).map(({ owner, ...item }) => ({
      ...item, mine: account.id === owner,
      url: item.file ? "/api/uploads/" + item.id : item.url,
    }));
    return { sources: [...uploads, ...sources], mode };
  } catch {
    return { sources, mode, warning: mode === "unavailable"
      ? "此环境尚未配置团队存储，暂时只显示精选资料。"
      : "团队存储暂时无法访问。当前仅显示精选资料，请稍后刷新。" };
  }
});
