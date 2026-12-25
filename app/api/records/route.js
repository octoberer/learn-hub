import { isAvailable } from "../../../lib/documents.js";
import { knowledgeBookmarks } from "../../../content/knowledge.js";
import { authenticated, json, readMetadata } from "../../../lib/api.js";
import { applyChanges, validateChanges } from "../../../lib/record-changes.js";
import { changePersonalRecords, getPersonalRecords, getCatalogRows } from "../../../lib/storage.js";
import { InputError } from "../../../lib/upload.js";

export const runtime = "nodejs";

async function records(request) {
  return authenticated(request, async account => {
    // Another tab may have signed in with a different account while this page was open.
    if (request.headers.get("x-learn-hub-account") !== account.id) {
      throw new InputError("登录账号已切换，请刷新页面。", 401);
    }
    if (request.method === "GET") return json({ records: await getPersonalRecords(account) });

    const changes = validateChanges(await readMetadata(request, 65536));
    const index = await getCatalogRows({ forDisplay: true });
    const missing = changes.filter(c => {
      const topic = knowledgeBookmarks.find(t => t.id === c.id);
      if (!topic) return !isAvailable(index, c.id);
      return "note" in c || (c.saved && topic.sources && !topic.sources.some(id => isAvailable(index, id)));
    }).map(c => c.id);
    const available = changes.filter(c => !missing.includes(c.id));
    let conflicts;
    const updated = await changePersonalRecords(account, rows => {
      const result = applyChanges(rows, available);
      conflicts = result.conflicts;
      return result.records;
    });
    return json({ records: updated, conflicts, missing });
  }, "个人资料暂时无法同步，请稍后重试。");
}

export { records as GET, records as PATCH };
