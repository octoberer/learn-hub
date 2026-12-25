import assert from "node:assert/strict";
import { mkdtemp, cp, symlink, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { mowerHref, mowerParts } from "../../content/mower.js";
import { knowledge, studies, topicHref } from "../../content/knowledge.js";

// Exercise the real build, routes and local storage, without the site .env or user data.
const dir = await mkdtemp(join(tmpdir(), "hub-guides-"));
const probe = createServer().listen(0, "127.0.0.1");
await once(probe, "listening");
const port = String(probe.address().port);
probe.close();
const origin = "http://127.0.0.1:" + port;
const captures = process.env.GUIDE_SHOTS;
const errors = [];
let server, browser;

async function start() {
  for (const src of ["package.json", "next.config.mjs", "content", "lib", ".next"]) {
    await cp(src, join(dir, src), { recursive: true, filter: (f) => !/^\.next\/(cache|dev)(\/|$)/.test(f) });
  }
  await symlink(resolve("node_modules"), join(dir, "node_modules"), "dir");
  server = spawn(
    process.execPath,
    [
      "--import",
      resolve("tests/browser/provider.mjs"),
      resolve("node_modules/next/dist/bin/next"),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      port,
    ],
    {
      cwd: dir,
      stdio: "inherit",
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "production",
        NEXT_TELEMETRY_DISABLED: "1",
        FEISHU_APP_ID: "fixture",
        FEISHU_APP_SECRET: randomUUID(),
        ARCHIPELAGO_PORT: port,
        ...(process.env.GUIDE_MOCK_R2
          ? { R2_ACCOUNT_ID: "0".repeat(32), R2_BUCKET: "test", R2_ACCESS_KEY_ID: "test", R2_SECRET_ACCESS_KEY: "test" }
          : {}),
      },
    },
  );
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error("Local test server exited");
    if (
      await fetch(origin + "/api/session")
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await sleep(100);
  }
  browser = await chromium.launch({ headless: true });
  if (captures) await mkdir(captures, { recursive: true });
}
async function login(name) {
  const context = await browser.newContext({
    baseURL: origin,
    locale: "zh-CN",
    viewport: { width: 1320, height: 970 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(8000);
  const response = await page.request.get("/auth/feishu?route=/guides", { maxRedirects: 0 });
  const state = new URL(response.headers().location).searchParams.get("state");
  assert.ok(state);
  await page.goto("/auth/feishu/callback?code=" + name + "&state=" + state);
  assert.equal(page.url(), origin + "/guides");
  await page.getByRole("heading", { name: "一台智能割草机是如何工作的？" }).waitFor();
  assert.equal(await page.locator(".map-nodes a").count(), mowerParts.length);
  assert.deepEqual(await page.locator(".published-questions small").allTextContents(), studies.map(t => t.question));
  assert.equal(await page.locator(".sol-tabs [aria-current]").innerText(), "外部知识专题");
  return page;
}

const shot = async (page, name) => {
  if (captures) await page.screenshot({ path: join(captures, name + ".png"), fullPage: true });
};
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
async function checkDirectory(page) {
  await page.goto("/scheduling");
  const group = page.getByRole("group", { name: "资料归属" });
  const rows = page.locator(".directory-main .source-row");
  const settled = label => group.locator('button[aria-pressed="true"]').filter({ hasText: label }).waitFor();
  const directions = page.getByRole("combobox", { name: "细分方向" });
  const total = await rows.count();
  assert.ok(total > 4);
  const options = await directions.locator("option").allInnerTexts();
  assert.ok(options.every(o => !o.includes("(0)")));
  assert.ok(!options.some(o => o.includes("能源管理")));
  await group.getByRole("button", { name: /主主题/ }).click();
  await page.waitForURL(/in=primary/);
  await settled("主主题");
  const count = await rows.count();
  assert.ok(count > 0 && count < total);
  assert.equal(await group.locator('[aria-pressed="true"]').innerText(), "主主题 " + count);
  await directions.selectOption("时间窗");
  await page.waitForURL(/direction=/);
  await page.getByText("仅显示归入该方向的资料").waitFor();
  assert.equal(await rows.count(), 1);
  await group.getByRole("button", { name: /仅关联/ }).click();
  await page.waitForURL(/in=related/);
  await settled("仅关联");
  assert.equal(await rows.count(), total - count);
  assert.equal(await directions.count(), 0);
  assert.match(await page.locator('.products a[href*="product=fleet"]').getAttribute("href"), /in=related/);
  await rows.locator("a[href^='/sources/group-scheduling?']").first().click();
  await page.locator(".return").first().click();
  await page.waitForURL(/scheduling\?in=related/);
  await group.getByRole("button", { name: /全部/ }).click();
  await page.waitForURL(origin + "/scheduling");
  await settled("全部");
  await shot(page, "主主题与关联");
  await page.goto("/upload?topic=scheduling");
  await page.getByRole("combobox", { name: "细分方向" }).selectOption({ label: "能源管理" });
  await checkMapSections(page);
  await checkStudyNavigation(page);
  await page.goto("/guides");
  console.log("PASS primary and related counts, nonempty direction filter, back link and full upload choices");
}

async function checkMapSections(page) {
  await page.goto("/guides/mower");
  assert.equal(await page.locator("#references").count(), 0);
  for (const part of mowerParts) {
    await page.locator('.map-nodes a[href="' + mowerHref(part) + '"]').click();
    await page.locator("#part-title").filter({ hasText: part.name }).waitFor();
    assert.equal(await page.locator("#references .source-row").count(), part.sources.length);
    const children = knowledge.filter(t => t.parentId === part.id);
    assert.deepEqual(await page.locator(".topic-card strong").allTextContents(), children.map(t => t.name));
    const study = studies.find(t => t.parentId === part.id);
    if (!study) continue;
    await page.locator('.topic-card[href="' + topicHref(study) + '"]').click();
    await page.getByRole("heading", { name: study.question, exact: true }).waitFor();
    assert.equal(page.url(), origin + topicHref(study));
    assert.equal(await page.locator(".sol-course, #references, .dispatch-references, .study-evidence, .guides article details").count(), 0);
    assert.doesNotMatch(await page.locator(".guides article").innerText(), /查阅文章|关联文章|相关文章|依据 · |\]\(\/sources\//);
    const refs = page.locator(".guides article a.study-link");
    const links = await refs.evaluateAll(nodes => nodes.map(a => ({
      text: a.innerText, path: a.pathname, id: a.id, container: a.parentElement.tagName,
      inline: a.parentElement.textContent.trim() !== a.textContent.trim(),
    })));
    assert.ok(links.length);
    for (const link of links) {
      assert.ok(link.inline && link.text.trim() && ["P", "DD"].includes(link.container), study.id);
      assert.equal(link.path, "/sources/" + link.id.slice(4));
    }
    await page.getByRole("navigation", { name: "专题路径" }).getByRole("link", { name: part.name, exact: true }).click();
    await page.waitForURL(origin + mowerHref(part) + "#reading");
    await page.locator("#part-title").filter({ hasText: part.name }).waitFor();
  }
  await page.goto("/guides/mower?part=fleet");
  await page.getByRole("button", { name: "收藏Fleet 调度" }).waitFor();
  const saved = page.waitForResponse(r => r.url().endsWith("/api/records") && r.request().method() === "PATCH");
  await click(page, "收藏Fleet 调度");
  assert.equal((await saved).status(), 200);
  await page.goto("/saved?tab=knowledge");
  await page.getByRole("link", { name: /Fleet 调度/ }).click();
  await page.getByRole("button", { name: "取消收藏Fleet 调度" }).waitFor();
  await page.goto("/guides/mower?part=machine");
  await shot(page, "整机构造目录");
  for (const node of knowledge.filter(t => t.placeholder)) {
    await page.goto(topicHref(node));
    await page.getByRole("heading", { name: node.name, exact: true }).waitFor();
    assert.equal(await page.locator(".guides article p, .event-lab, #references, .study-link").count(), 0);
    assert.equal(await page.locator(".knowledge-bar nav a").count(), 3);
    assert.match(await page.locator(".guides article").innerText(), /暂无正文/);
  }
  await page.goto("/sources/blade-disc");
  await page.locator(".guide-parts").getByRole("link", { name: "整机构造" }).waitFor();
  console.log("PASS all map sections, draft titles without article bodies, source links and bookmarks");
}

async function checkStudyNavigation(page) {
  await page.goto("/guides/knowledge/assignment");
  const menu = page.getByRole("button", { name: "打开专题导航" });
  const dialog = page.getByRole("dialog", { name: "专题导航" });
  for (const width of [1024, 960, 959, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    assert.equal(await menu.isVisible(), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await menu.click();
  const folder = dialog.getByRole("button", { name: "Fleet 调度下的专题" });
  await folder.waitFor();
  assert.equal(await folder.getAttribute("aria-expanded"), "true");
  assert.equal(await dialog.locator('[aria-current="page"]').innerText(), "多车任务分配与时间窗");
  await folder.click();
  assert.equal(await dialog.locator("[aria-current]").count(), 0);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await menu.evaluate(el => el === document.activeElement));
  await page.setViewportSize({ width: 390, height: 844 });
  await menu.click();
  const search = dialog.getByLabel("筛选专题");
  await search.fill("未匹配的专题");
  await dialog.getByText("没有匹配的专题。").waitFor();
  await search.fill("作业中");
  await dialog.getByRole("link", { name: "指令送达与任务反馈" }).click();
  await page.getByRole("heading", { name: /车已接单，App/ }).waitFor();
  await dialog.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1320, height: 970 });
  console.log("PASS study filtering, breakpoints, mobile navigation and keyboard dismissal");
}

async function checkEvents(page, id) {
  const log = page.locator(".event-log button");
  const result = page.locator(".event-result");
  const chooseEvent = async i => log.nth(i).click();
  await chooseEvent(1);
  assert.match(await result.innerText(), /显示「已接单」/);
  await click(page, "缺少开工反馈");
  assert.match(await page.locator(".app-display").innerText(), /已接单[\s\S]*08:00:02[\s\S]*等待开工反馈/);
  assert.match(await result.innerText(), /2 分 58 秒/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "等待开工反馈");
  await click(page, "旧进度晚到");
  assert.match(await result.innerText(), /保留 60%/);
  await click(page, "上一轮任务");
  assert.match(await result.innerText(), /属于 T41/);
  assert.match(await page.locator(".receipt-status").innerText(), /60%/);
  await click(page, "正常上报");
  assert.match(await page.locator(".receipt-status").innerText(), /75%/);
  for (const width of [320, 390, 768, 1320]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    if (width === 390 || width === 1320) await shot(page, id + width);
  }
  console.log("PASS interactive events and narrow screens", id);
}

async function checkKnowledgeTree(page) {
  const root = page.locator(".knowledge-root");
  const entries = page.locator(".knowledge-tree .knowledge-entry");
  const search = page.getByLabel("搜索专题或来源");
  const directory = page.getByRole("link", { name: "外部专题目录" });
  await directory.click();
  await page.getByRole("heading", { name: "外部专题目录" }).waitFor();
  assert.equal(await root.getAttribute("href"), "/guides/mower");
  assert.doesNotMatch(
    await page.locator(".guides").innerText(),
    /母专题|子专题|全部方向|能源与回充|任务调度|通信与运维/,
  );
  const fleet = page.getByRole("button", { name: "Fleet 调度下的专题" });
  assert.equal(await fleet.getAttribute("aria-expanded"), "true");
  await fleet.click();
  assert.equal(await entries.filter({ hasText: "多车任务分配与时间窗" }).count(), 0);
  await fleet.click();
  await page.getByRole("button", { name: "整机构造下的专题" }).click();
  await entries.filter({ hasText: "行走与切割的动力传递" }).waitFor();
  await shot(page, "外部专题目录");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await shot(page, "手机专题目录");
  for (const term of ["从电池到刀片", "不存在此专题"]) {
    await search.fill(term);
    await page.getByText("没有匹配的专题。").waitFor();
    assert.equal(await root.count(), 0);
  }
  await search.fill("Fleet");
  assert.deepEqual(await entries.locator("strong").allTextContents(), ["Fleet 调度", "多车任务分配与时间窗", "车辆与地块的分配成本"]);
  await search.fill("行走与切割");
  assert.deepEqual(await entries.locator("strong").allTextContents(), ["整机构造", "行走与切割的动力传递"]);
  await search.fill("作业中");
  {
    const { id, parentId: part, name, question } = studies.find(t => t.id === "feedback");
    const section = mowerParts.find(p => p.id === part).name;
    await entries.filter({ hasText: name }).click();
    await page.getByRole("heading", { name: question, exact: true }).waitFor();
    const nav = page.getByRole("navigation", { name: "专题路径" });
    const label = "一台智能割草机是如何工作的？";
    assert.equal(await nav.locator("a").count(), 3);
    assert.equal(await nav.getByRole("link", { name: label }).getAttribute("href"), "/guides/mower");
    assert.equal(
      await nav.getByRole("link", { name: section }).getAttribute("href"),
      "/guides/mower?part=" + part + "#reading",
    );
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
    await shot(page, name);
    await checkEvents(page, id);
    await click(page, "旧进度晚到");
    const second = page.locator(".event-result p a.study-link");
    assert.equal(await second.getAttribute("id"), "ref-ordering");
    const previous = await page.locator(".event-result [role=status]").innerText();
    await second.click();
    await page.getByRole("link", { name: "返回 专题 · " + name }).click();
    await second.waitFor();
    assert.equal(await second.evaluate(a => a.matches("[data-returned]")), true);
    assert.equal(await page.locator(".event-result [role=status]").innerText(), previous);
    await page.locator(".event-log button").first().click();
    assert.equal(await second.getAttribute("id"), "ref-delivery-receipt");
    await nav.getByRole("link", { name: section }).click();
    await page.locator(".map-nodes a[href$='?part=" + part + "'][aria-current]").waitFor();
    const entry = page.locator(".topic-card").filter({ hasText: question });
    assert.equal(await entry.getAttribute("href"), "/guides/knowledge/" + id);
    await entry.click();
    await page.getByRole("heading", { name: question, exact: true }).waitFor();
    await directory.click();
    await root.waitFor();
    await page.setViewportSize({ width: 1320, height: 970 });
  }
  console.log(
    "PASS three-level directory, grouped search, plain hierarchy, source return, mobile and map navigation",
  );
}

async function checkQuality(author, reader) {
  const path = "/sources/blade-disc#quality";
  await author.goto(path);
  const field = author.getByLabel("评价内容", { exact: true });
  const first = "第三段有帮助。\n希望补充换刀前后的对比。";
  await field.fill(first);
  await click(author, "提交评价");
  await author.locator(".review-comment").getByText(/第三段/).waitFor();
  await reader.goto(path);
  assert.equal(await reader.locator(".review-comment").innerText(), first);
  await author.reload();
  await click(author.locator("#quality"), "修改");
  assert.equal(await field.inputValue(), first);
  await author.locator('.quality-options [data-choice="recommend"]').click();
  await click(author, "示例实用");
  assert.equal(await field.inputValue(), first);
  const next = "刀盘位置的图示很清楚。";
  await field.fill(next);
  if (captures) await author.locator("#quality").screenshot({ path: join(captures, "文字评价.png") });
  await click(author, "更新评价");
  await author.locator(".review-comment").getByText(next).waitFor();
  await reader.reload();
  assert.equal(await reader.locator(".review-list li").count(), 1);
  assert.match(await reader.locator(".review-list").innerText(), /示例实用/);
  assert.equal(await reader.locator(".review-comment").innerText(), next);
  await click(author, "撤回评价");
  await author.getByText("已撤回评价").waitFor();
  await reader.reload();
  assert.equal(await reader.locator(".review-list li").count(), 0);
  console.log("PASS text-only review, preset plus text, edit, visibility, withdrawal");
}

async function checkLegacySolutions(author, reader) {
  const { account } = await (await author.request.get("/api/session")).json();
  const folder = join(dir, ".learn-hub-data");
  const id = "a".repeat(32);
  const meta = (key, title) => ({
    version: key.repeat(32), title, summary: "", count: 1, images: [], headings: "介绍", updated: new Date().toISOString(),
  });
  const live = meta("b", "已发布的历史文档"), draft = meta("c", "私有历史草稿");
  await mkdir(folder, { recursive: true });
  for (const item of [live, draft]) {
    await writeFile(join(folder, "solution-" + item.version + ".json"),
      JSON.stringify([{ name: "介绍", body: item.title + "的原文" }]));
  }
  await writeFile(join(folder, "solutions.json"), JSON.stringify([{ id, owner: account.id, author: account.name, live, draft }]));
  await author.goto("/guides?tab=drafts");
  await author.getByRole("link", { name: /私有历史草稿/ }).click();
  await author.getByText("私有历史草稿的原文").waitFor();
  assert.equal(await author.locator(".sol-editor, .sol-publish").count(), 0);
  await reader.goto("/guides/" + id);
  await reader.getByText("已发布的历史文档的原文").waitFor();
  assert.doesNotMatch(await reader.content(), /私有历史草稿/);
  await reader.goto("/guides/" + id + "/edit");
  assert.doesNotMatch(await reader.content(), /私有历史草稿/);
  const res = await author.request.post("/api/solutions", {
    headers: { origin }, data: { accountId: account.id, action: "publishDraft", id, base: draft.version },
  });
  assert.equal(res.status(), 409);
  console.log("PASS historical documents and private drafts remain read-only and isolated");
}

async function checkLinkSolutions(author, reader) {
  await author.goto("/guides?tab=team");
  assert.equal(await author.getByText("导入文件").count(), 0);
  await author.getByRole("link", { name: "登记方案链接" }).click();
  const url = "https://example.feishu.cn/docx/demo?from=hub#section-2";
  const form = author.locator(".link-solution");
  assert.equal(await author.locator(".sol-editor,input[type=file]").count(), 0);
  await form.getByLabel("文档链接").fill("javascript:alert(1)");
  await click(author, "保存草稿");
  await form.getByRole("alert").getByText(/HTTPS/).waitFor();
  await form.getByLabel("文档链接").fill(url);
  await click(author, "发布到团队");
  await form.getByRole("alert").getByText(/业务问题/).waitFor();
  await form.getByLabel("方案名称").fill("球场作业分区");
  await form.getByLabel("解决的业务问题").fill("两台车共用通道时如何排队？");
  await form.getByLabel("Fleet 多机调度").check();
  assert.equal(await form.locator(".link-preview").getAttribute("href"), url);
  await shot(author, "登记外部方案");
  await author.setViewportSize({ width: 360, height: 844 });
  assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), 360);
  await shot(author, "登记外部方案手机");
  await click(author, "保存草稿");
  await author.waitForURL(origin + "/guides?tab=drafts");
  const draft = author.locator(".sol-item").filter({ hasText: "球场作业分区" });
  const editPath = await draft.locator(".sol-entry").getAttribute("href");
  await reader.goto("/guides?tab=drafts");
  assert.doesNotMatch(await reader.content(), /example.feishu.cn|球场作业分区/);
  await reader.goto(editPath);
  assert.doesNotMatch(await reader.content(), /example.feishu.cn|球场作业分区/);
  await draft.locator(".sol-entry").click();
  assert.equal(await form.getByLabel("文档链接").inputValue(), url);
  assert.equal(await form.getByLabel("Fleet 多机调度").isChecked(), true);
  const stale = await author.context().newPage();
  await stale.goto(origin + editPath);
  await form.getByLabel("方案名称").fill("球场通道分配");
  await click(author, "保存草稿");
  await author.waitForURL(origin + "/guides?tab=drafts");
  await click(stale, "保存草稿");
  await stale.getByRole("alert").getByText(/别处更新/).waitFor();
  await stale.close();
  const row = author.locator(".sol-item").filter({ hasText: "球场通道分配" });
  await click(row, "发布到团队");
  await click(author.getByRole("dialog"), "取消");
  await click(row, "发布到团队");
  await click(author.getByRole("dialog"), "确认发布");
  await author.waitForURL(origin + editPath.slice(0, -5));
  await author.setViewportSize({ width: 1320, height: 970 });
  await reader.goto("/guides?tab=team");
  await reader.getByLabel("搜索方案、业务问题、产品或登记人").fill("Fleet");
  const link = reader.locator(".sol-entry").filter({ hasText: "球场通道分配" });
  assert.equal(await link.getAttribute("href"), url);
  assert.equal(await link.getAttribute("target"), "_blank");
  assert.equal(await reader.getByRole("link", { name: "编辑信息" }).count(), 0);
  await reader.context().route("https://example.feishu.cn/**", route => route.fulfill({ body: "fixture" }));
  const opened = reader.waitForEvent("popup");
  await link.click();
  const tab = await opened;
  await tab.waitForURL(url);
  await tab.close();
  await author.getByRole("link", { name: "编辑信息" }).click();
  const revised = "https://docs.example.org/v2";
  await form.getByLabel("文档链接").fill(revised);
  await click(author, "保存草稿");
  await author.waitForURL(origin + "/guides?tab=drafts");
  await reader.reload();
  assert.equal(await link.getAttribute("href"), url);
  assert.doesNotMatch(await reader.content(), /docs.example.org/);
  await row.getByRole("link", { name: "继续编辑" }).click();
  await click(author, "发布到团队");
  await click(author.getByRole("dialog"), "确认发布");
  await author.getByRole("link", { name: "打开原文档" }).waitFor();
  await reader.reload();
  assert.equal(await link.getAttribute("href"), revised);
  await shot(reader, "内部方案库");
  const { account } = await (await author.request.get("/api/session")).json();
  const res = await author.request.post("/api/solutions", {
    headers: { origin }, data: {
      accountId: account.id, action: "publish", id: null, base: null,
      doc: { title: "旧版写入", summary: "测试", parts: [{ name: "一", body: "文字" }], images: [] },
    },
  });
  assert.equal(res.status(), 400);
  await author.goto("/guides/new?import=1");
  await form.getByLabel("文档链接").waitFor();
  assert.equal(await author.locator("input[type=file]").count(), 0);
  console.log("PASS private link drafts, publication, permissions, conflict checks, search, original URL and new revision");
}

async function test() {
  const author = await login("author"),
    reader = await login("reader");
  const fleet = author.locator(".map-nodes a[href$='?part=fleet']");
  const child = author.locator(".topic-card[href$='/assignment']");
  const trial = author.locator(".dispatch-preview summary");
  await shot(author, "两个问题");
  await author.setViewportSize({ width: 390, height: 844 });
  await shot(author, "两个问题手机");
  await author.setViewportSize({ width: 1320, height: 970 });
  await checkDirectory(reader);
  assert.doesNotMatch(await author.locator(".mower-guide").innerText(), /全部问题|相关原文|深度专题|关联问题/);
  const references = author.locator("#reading #references");
  assert.equal(await references.count(), 0);
  await fleet.click();
  await trial.waitFor();
  assert.equal(await fleet.getAttribute("aria-current"), "location");
  assert.equal(await author.locator(".mower-example").isVisible(), false);
  await trial.click();
  await author.getByRole("link", { name: /调整时间并查看计算过程/ }).waitFor();
  assert.equal(await child.getAttribute("href"), "/guides/knowledge/assignment");
  await shot(author, "Fleet调度");
  const arrival = author.locator(".mower-result");
  assert.match(await arrival.innerText(), /07:59.*提前 1 分钟/);
  await click(author, "B + C");
  assert.match(await arrival.innerText(), /08:18.*超时 18 分钟/);
  await author.goBack();
  await author.waitForURL(origin + "/guides");
  assert.equal(await references.count(), 0);
  await author.goForward();
  await trial.waitFor();
  for (const width of [1041, 768, 390, 320]) {
    await author.setViewportSize({ width, height: 844 });
    assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await author.setViewportSize({ width: 390, height: 844 });
  await author.locator(".map-nodes a[href$='?part=app']").click();
  await author.locator(".map-nodes a[href$='?part=app'][aria-current]").waitFor();
  await fleet.click();
  await trial.waitFor();
  assert.ok(await trial.evaluate(el => el.getBoundingClientRect().bottom <= window.innerHeight));
  if (captures) await author.screenshot({ path: join(captures, "手机端Fleet调度.png") });
  await trial.click();
  await click(author, "A + C");
  assert.match(await arrival.innerText(), /08:14.*超时 14 分钟/);
  const adjusted = author.getByRole("link", { name: /调整时间并查看计算过程/ });
  assert.equal(await adjusted.getAttribute("href"), "/guides/knowledge/assignment?case=AC-20-25-35-60");
  await author.setViewportSize({ width: 1320, height: 970 });
  await adjusted.click();
  const lab = author.locator(".dispatch-lab");
  await lab.waitFor();
  const eta = lab.locator(".eta strong");
  await eta.getByText("08:14").waitFor();
  await click(author, "重置");
  const choices = lab.locator(".dispatch-choices button");
  assert.deepEqual(await lab.locator(".dispatch-time b").allTextContents(), ["07:59", "08:14", "08:18"]);
  assert.equal(await author.locator(".dispatch-reading p a.study-link").count(), 3);
  assert.equal(await author.locator(".dispatch-method #ref-assignment").count(), 1);
  assert.equal(await author.locator(".dispatch-analysis #ref-routes").count(), 1);
  assert.equal(await author.locator(".dispatch-calc #ref-windows").count(), 1);
  assert.match(await author.locator(".dispatch-margin").innerText(), /1 分钟.*9 分钟.*08:04/);
  await click(author, "B 区作业增加 5 分钟");
  await eta.getByText("08:04").waitFor();
  await click(author, "重置");
  await click(author, "C 区作业增加 5 分钟");
  await eta.getByText("07:59").waitFor();
  await click(author, "重置");
  await shot(author, "分工专题");
  for (const width of [1024, 820, 735, 640, 390, 360, 320]) {
    await author.setViewportSize({ width, height: 844 });
    assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), width);
    if (width === 390) await shot(author, "分工专题手机");
  }
  await author.setViewportSize({ width: 1320, height: 970 });
  await choices.nth(2).click();
  await eta.getByText("08:18").waitFor();
  assert.match(await lab.locator("svg[role=img]").getAttribute("aria-label"), /B、C/);
  await shot(author, "转场最少");
  await click(author, "重置");
  await click(author, "球场开放减少 1 分钟");
  await lab.locator(".eta").getByText("准时").waitFor();
  await click(author, "球场开放减少 1 分钟");
  await author.getByText(/三种分工都赶不上/).waitFor();
  await author.getByText(/最迟要在 06:59 发车/).waitFor();
  await click(author, "A 区作业减少 5 分钟");
  await eta.getByText("07:54").waitFor();
  await author.reload();
  await eta.getByText("07:54").waitFor();
  await author.locator("a#ref-windows").click();
  await author.getByRole("link", { name: /返回 专题 · 多车任务分配与时间窗/ }).click();
  await eta.getByText("07:54").waitFor();
  await author.locator("a#ref-windows[data-returned]").waitFor();
  await click(author, "重置");
  await author.getByRole("link", { name: "Fleet 调度", exact: true }).click();
  await trial.waitFor();
  assert.equal(author.url(), origin + "/guides/mower?part=fleet#reading");
  assert.equal(await fleet.getAttribute("aria-current"), "location");
  await references.getByText(/查阅文章/).waitFor();
  assert.equal(await references.evaluate(el => el.open), false);
  await references.locator("summary").click();
  assert.equal(await references.locator(".source-row").count(), 3);
  await references.locator(".row-title a").first().click();
  await author.getByRole("link", { name: "返回 专题 · Fleet 调度" }).click();
  await references.locator(".row-title a").first().waitFor();
  assert.equal(author.url(), origin + "/guides/mower?part=fleet#references");
  assert.equal(await author.locator(".part-links").count(), 0);
  await author.locator(".map-nodes a[href$='?part=app']").click();
  await author.locator(".map-nodes a[href$='?part=app'][aria-current]").waitFor();
  assert.equal(await references.evaluate((el) => el.open), false);
  console.log("PASS inline assignment choices, selected case, reference fold, return and question switch");
  await author.goto("/guides?case=BC-20-25-35-60");
  await eta.getByText("08:18").waitFor();
  assert.equal(author.url(), origin + "/guides/knowledge/assignment?case=BC-20-25-35-60");
  await author.getByRole("link", { name: "Fleet 调度", exact: true }).click();
  await author.locator(".map-nodes a[href$='?part=fleet'][aria-current]").waitFor();
  console.log("PASS mower overview, Fleet child, back/forward, deep links, mobile layout and legacy simulations");
  await checkKnowledgeTree(author);
  await author.getByRole("link", { name: "内部解决方案" }).click();
  await author.getByRole("heading", { name: "方案库" }).waitFor();
  console.log("PASS default external topic, schedule, controls, responsive layout, source return, internal tab");
  await checkQuality(author, reader);
  if (!process.env.GUIDE_MOCK_R2) await checkLegacySolutions(author, reader);
  await checkLinkSolutions(author, reader);
  assert.deepEqual(errors, []);
}

try {
  await start();
  await test();
} catch (e) {
  console.error(
    "Page errors",
    errors.map((x) => x.message),
  );
  for (const c of browser?.contexts() ?? [])
    for (const p of c.pages()) console.error(p.url(), (await p.locator("body").innerText()).slice(0, 400));
  throw e;
} finally {
  await browser?.close();
  if (server?.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
  await rm(dir, { recursive: true, force: true });
}
