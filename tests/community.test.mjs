import test from "node:test";
import assert from "node:assert/strict";
import { sources, topics } from "../content/library.js";
import { communityArticles } from "../content/community.js";
import { mowerPartsFor } from "../content/mower.js";
import { community } from "../content/topics.js";
import { communityPicks, filterSources, relationTypes, topicPath } from "../lib/library.js";
import { safeReturnPath } from "../lib/paths.js";

test("community picks link to dated originals in both languages and the mower guide", () => {
  assert.equal(safeReturnPath(topicPath(community.id)), "/community");
  const picks = communityPicks(sources);
  assert.deepEqual(picks, communityArticles);
  for (const language of ["中文", "英文"]) {
    const items = filterSources(picks, topics, { language });
    assert.ok(items.some(item => mowerPartsFor(item).length));
    assert.ok(items.some(item => item.community.likes > 0));
  }
  for (const item of picks) {
    const { saves, likes, asOf } = item.community;
    assert.ok(item.author.trim() && item.published <= asOf && asOf <= item.checked, item.id);
    assert.equal(new Date(asOf).toISOString().slice(0, 10), asOf);
    assert.ok(Number.isSafeInteger(saves) && saves > 0);
    assert.ok(likes === undefined || (Number.isSafeInteger(likes) && likes >= 0));
    assert.ok(item.related.every(([, , type]) => relationTypes.includes(type)));
    assert.ok(filterSources(picks, topics, { query: item.author, product: item.products[0] }).includes(item));
  }
});

test("raw counts sort independently of local ratings, preserve ties and place missing likes last", () => {
  const hidden = { community: { saves: 50 } };
  const zero = { community: { saves: 100, likes: 0 }, quality: { total: 300 } };
  const first = { community: { saves: 5, likes: 12 } };
  const tied = { community: { saves: 30, likes: 12 } };
  const items = [hidden, zero, first, tied, { quality: { total: 80 } }, { ...first, uploaded: "2026-01-01" }];
  assert.deepEqual(communityPicks(items, "likes"), [first, tied, zero, hidden]);
  assert.deepEqual(communityPicks(items, "saves"), [zero, hidden, tied, first]);
  assert.deepEqual(communityPicks(items, "unknown"), [hidden, zero, first, tied]);
});
