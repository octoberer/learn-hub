import { isAvailable } from "../../../lib/documents.js";
import { authenticated, json, readMetadata } from "../../../lib/api.js";
import { parseActivity, readers, recordActivity } from "../../../lib/activity.js";
import { changeActivity, getCatalogRows } from "../../../lib/storage.js";
import { InputError } from "../../../lib/upload.js";


export async function POST(request) {
  return authenticated(request, async account => {
    if (request.headers.get("x-learn-hub-account") !== account.id) {
      throw new InputError("登录账号已切换，请刷新页面。", 401);
    }
    const event = parseActivity(await readMetadata(request, 512));
    const { id, kind } = event;
    if (id && !isAvailable(await getCatalogRows({ forDisplay: true }), id)) {
      throw new InputError("资料已移除或不存在。", 404);
    }
    const rows = await changeActivity(items => recordActivity(items, account, event));
    return json(kind === "visit" ? { ok: true } : { readers: readers(rows, id) });
  }, "浏览记录暂时不可用，请稍后重试。");
}
