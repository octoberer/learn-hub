import "server-only";
import { currentSession } from "./current-session.js";
import { StorageConflict } from "./r2.js";
import { InputError } from "./upload.js";

export const json = (value, status = 200) => Response.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
export async function authenticated(request, handler, unavailable = "团队存储暂时不可用，请稍后重试。") {
  try {
    const { account, origin } = await currentSession();
    if (!account) return json({ error: "登录已过期，请重新登录。" }, 401);
    if (request.method !== "GET" && request.headers.get("origin") !== origin) return json({ error: "请求来源不匹配。" }, 403);
    return await handler(account);
  } catch (error) {
    if (error instanceof InputError) return json({ error: error.message }, error.status);
    if (error instanceof StorageConflict) {
      return json({ error: "资料版本冲突，本次操作未保存。请刷新后重试。" }, 409);
    }
    return json({ error: unavailable }, 503);
  }
}

export async function readMetadata(request, limit = 32000) {
  if (Number(request.headers.get("content-length")) > limit) throw new InputError("提交内容过长。");
  const raw = await request.text();
  if (Buffer.byteLength(raw) > limit) throw new InputError("提交内容过长。");
  try { return JSON.parse(raw); } catch { throw new InputError("资料格式有误。"); }
}
