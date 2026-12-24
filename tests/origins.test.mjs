import test from "node:test";
import assert from "node:assert/strict";
import { domainRedirects, entryForHost, siteOrigins } from "../lib/origins.js";
import { safeReturnPath } from "../lib/paths.js";
import config from "../next.config.mjs";

const env = { VERCEL: "1", LEARN_HUB_ORIGIN: "https://learn.example.com", ARCHIPELAGO_ORIGIN: "https://previous.example.com/" };

test("only the explicitly configured old host can select the previous callback", () => {
  const sites = siteOrigins(env);
  assert.equal(entryForHost("PREVIOUS.example.com", sites).origin, "https://previous.example.com");
  for (const host of ["learn.example.com", "previous.example.com.fake", "attacker.example.com", null]) {
    assert.equal(entryForHost(host, sites).origin, env.LEARN_HUB_ORIGIN);
  }
  for (const invalid of ["http://example.com", "https://learn.example.com/path", "https://u@example.com", "https://example.com?x"]) {
    assert.throws(() => siteOrigins({ ...env, LEARN_HUB_ORIGIN: invalid }));
  }
});

test("redirect only the legacy site and leave its saved records and OAuth accessible", () => {
  const rules = domainRedirects(env);
  assert.ok(rules.some(r => r.source === "/network/:id" && r.destination === env.LEARN_HUB_ORIGIN + "/sources/:id"));
  assert.ok(rules.some(r => r.source === "/guides/mower" && r.destination === env.LEARN_HUB_ORIGIN + r.source));
  for (const r of rules) {
    assert.ok(r.destination.startsWith(env.LEARN_HUB_ORIGIN + "/"));
    assert.doesNotMatch(r.source, /saved|auth|api/);
    const matches = new RegExp("^" + r.has[0].value + "$");
    assert.ok(matches.test("previous.example.com"));
    assert.ok(!matches.test("previousXexample.com") && !matches.test("learn.example.com"));
  }
  assert.deepEqual(domainRedirects({ ...env, ARCHIPELAGO_ORIGIN: env.LEARN_HUB_ORIGIN }), []);
});

test("retired graph bookmarks lead directly to articles, without a graph sign-in path", async () => {
  const rules = await config.redirects();
  assert.ok(rules.some(r => !r.has && r.source === "/network/:id" && r.destination === "/sources/:id"));
  assert.ok(rules.some(r => !r.has && r.source === "/network" && r.destination === "/"));
  assert.equal(safeReturnPath("/network/routes"), "/");
  assert.equal(safeReturnPath("/network/../upload"), "/");
});

test("existing single-domain sites and local development need no new configuration", () => {
  assert.equal(siteOrigins({}).primary.origin, "http://127.0.0.1:46827");
  const single = { ARCHIPELAGO_ORIGIN: "https://existing.example" };
  assert.equal(siteOrigins(single).primary.origin, single.ARCHIPELAGO_ORIGIN);
  assert.equal(siteOrigins(single).legacy, null);
  assert.deepEqual(domainRedirects(single), []);
});
