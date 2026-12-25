import { isAvailable } from "../../../../lib/documents.js";
import { authenticated, json, readMetadata } from "../../../../lib/api.js";
import { normalizeRating, replaceRating, ratingDetail } from "../../../../lib/quality.js";
import { changeCuratedRatings, changeCatalogRows, getCatalogRows } from "../../../../lib/storage.js";
import { InputError, uploadId } from "../../../../lib/upload.js";

export const runtime = "nodejs";

async function update(request, { params }) {
  return authenticated(request, async account => {
    if (request.headers.get("x-learn-hub-account") !== account.id) {
      throw new InputError("请刷新页面后再评价，评价将显示你的飞书姓名。", 401);
    }
    const { id } = await params;
    const missing = new InputError("资料已移除或不存在。", 404);
    const uploaded = uploadId.test(id);
    if (!uploaded && !isAvailable(await getCatalogRows(), id)) throw missing;
    const rating = request.method === "PUT" ? {
      ...normalizeRating(await readMetadata(request)), name: account.name, at: Date.now(),
    } : null;
    let quality;
    function change(rows) {
      const next = replaceRating(rows, id, account.id, rating);
      quality = ratingDetail(next.filter(row => row.id === id), account.id);
      return next;
    }
    if (uploaded) {
      // Keep upload votes with the document until the owner empties the trash.
      await changeCatalogRows(items => {
        const item = items.find(s => s.id === id);
        if (!item || item.trashedAt || item.deleted) throw missing;
        const before = item.ratings ?? [];
        const ratings = change(before);
        if (ratings === before) return items;
        return items.map(s => s === item ? { ...s, ratings } : s);
      });
    } else {
      await changeCuratedRatings(change);
    }
    return json({ quality });
  });
}

export { update as PUT, update as DELETE };
