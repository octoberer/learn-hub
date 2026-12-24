import { sources } from "../../../content/library.js";
import { authenticated, json, readMetadata } from "../../../lib/api.js";
import { parseActivity, readers, recordActivity } from "../../../lib/activity.js";
import { changeActivity, getUploads } from "../../../lib/storage.js";
import { InputError, uploadId } from "../../../lib/upload.js";

const curated = new Set(sources.map(s => s.id));

export async function POST(request) {
  return authenticated(request, async account => {
    if (request.headers.get("x-learn-hub-account") !== account.id) {
      throw new InputError("登录账号已切换，请刷新页面。", 401);
    }
    const event = parseActivity(await readMetadata(request, 512));
    const { id, kind } = event;
    if (id && !curated.has(id) && !(uploadId.test(id) && (await getUploads()).some(s => s.id === id))) {
      throw new InputError("资料已移除或不存在。", 404);
    }
    const rows = await changeActivity(items => recordActivity(items, account, event));
    return json(kind === "visit" ? { ok: true } : { readers: readers(rows, id) });
  }, "浏览记录暂时不可用，请稍后重试。");
}
