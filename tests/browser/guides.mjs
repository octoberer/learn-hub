import assert from "node:assert/strict";
import { mkdtemp, cp, symlink, writeFile, rm, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { zipSync, strToU8 } from "fflate";
import { chromium } from "playwright";
import { mowerParts, mowerHref } from "../../content/mower.js";
import { knowledge, topicHref } from "../../content/knowledge.js";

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
  assert.equal(await page.locator(".map-nodes a").count(), 11);
  assert.equal(await page.locator(".topic-card").count(), 2);
  assert.equal(await page.locator(".sol-tabs [aria-current]").innerText(), "外部知识专题");
  return page;
}

const shot = async (page, name) => {
  if (captures) await page.screenshot({ path: join(captures, name + ".png"), fullPage: true });
};
const click = (page, name) => page.getByRole("button", { name, exact: true }).click();
async function choose(page, paths) {
  const pending = page.waitForEvent("filechooser");
  await page.getByLabel("选择文档和图片").click();
  await (await pending).setFiles(paths);
}
async function upload(page, paths) {
  await page.goto("/guides/new?import=1");
  await choose(page, paths);
  await page.waitForURL(/\/guides\/[a-f0-9]{32}\/edit$/);
  await page.getByText("草稿已保存 · 仅自己可见").waitFor();
  await page.reload();
  await page.getByLabel("章节正文").waitFor();
}
async function checkDraftPublishing(author, reader) {
  await author.goto("/guides/new");
  await author.getByLabel("章节正文").fill("第一章内容");
  for (let n = 2; n <= 5; n++) {
    await click(author, "添加章节");
    await author.getByLabel("章节正文").fill("第 " + n + " 章内容");
  }
  await click(author, "保存草稿");
  await author.waitForURL(/\/edit$/);
  const url = author.url().slice(0, -5);
  await author.goto("/guides?tab=drafts");
  const row = author.locator(".sol-item").filter({ hasText: "未命名方案" });
  const dialog = author.getByRole("dialog", { name: "发布到团队" });
  await row.waitFor();
  if (captures) await author.screenshot({ path: join(captures, "我的草稿.png") });
  await click(row, "发布到团队");
  assert.match(await dialog.innerText(), /共 5 章/);
  if (captures) await author.screenshot({ path: join(captures, "补标题发布.png") });
  await click(dialog, "确认发布");
  assert.equal(await dialog.isVisible(), true);
  await click(dialog, "取消");
  await reader.goto("/guides?tab=team");
  assert.equal(await reader.locator(".sol-item").count(), 0);
  await author.setViewportSize({ width: 375, height: 812 });
  await click(row, "发布到团队");
  await dialog.getByLabel("发布标题").fill("五章测试方案");
  assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), 375);
  await click(dialog, "确认发布");
  await author.waitForURL(url);
  await reader.reload();
  await reader.getByRole("link", { name: /五章测试方案/ }).click();
  await reader.getByText("第 5 章内容").waitFor();
  assert.equal(await reader.locator(".sol-paper section").count(), 5);
  await author.setViewportSize({ width: 1320, height: 970 });
  await author.goto(url + "/edit");
  await author.getByLabel("方案标题").fill("修订草稿");
  await click(author, "保存草稿");
  await author.getByText("草稿已保存 · 仅自己可见").waitFor();
  const stale = await author.context().newPage();
  await stale.goto(origin + "/guides?tab=drafts");
  await click(stale.locator(".sol-item").filter({ hasText: "修订草稿" }), "发布到团队");
  await author.getByLabel("方案标题").fill("较新的修订");
  await click(author, "保存草稿");
  await author.getByText("草稿已保存 · 仅自己可见").waitFor();
  await click(stale, "确认发布");
  await stale.getByText(/已在别处更新/).waitFor();
  await stale.close();
  await reader.reload();
  assert.equal(await reader.locator(".sol-paper h1").innerText(), "五章测试方案");
  await author.getByLabel("方案标题").fill("编辑页直接发布");
  await click(author, "发布到团队");
  await click(dialog, "确认发布");
  await author.waitForURL(url);
  await reader.reload();
  assert.equal(await reader.locator(".sol-paper h1").innerText(), "编辑页直接发布");
  console.log("PASS draft list publish, untitled 5 chapters, cancel, stale draft rejection, editor publish");
}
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
  await page.goto("/guides/mower?part=location");
  await page.locator(".topic-card[href$='/cutting-boundary']").click();
  await page.getByText(/刀盘就可能越界 3 厘米/).waitFor();
  await page.getByRole("link", { name: "定位建图", exact: true }).click();
  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator(".map-nodes a[href$='?part=updates']").click();
  await page.locator(".topic-card[href$='/board-versions']").click();
  await page.getByRole("cell", { name: /协议不兼容/ }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
  await page.setViewportSize({ width: 1320, height: 970 });
  await page.goto("/guides");
  console.log("PASS primary and related counts, nonempty direction filter, back link, full upload choices and boundary example");
}

async function checkMapSections(page) {
  await page.goto("/guides/mower");
  for (const part of mowerParts) {
    await page.locator('.map-nodes a[href="' + mowerHref(part) + '"]').click();
    await page.locator("#part-title").filter({ hasText: part.name }).waitFor();
    const summary = page.locator(".part-summary");
    assert.equal(await summary.locator("p").innerText(), part.summary);
    assert.equal(await page.locator("#reading .part-example, #reading table, #reading .field-case").count(), 0);
    const cards = page.locator("#reading .branch-topics .topic-card");
    const studies = knowledge.filter((t) => t.parentId === part.id);
    assert.deepEqual(await cards.evaluateAll(links => links.map(a => a.getAttribute("href"))), studies.map(topicHref));
    assert.equal(await page.locator("#references").evaluate(el => el.open), false);
    assert.equal(await page.locator("#references .source-row").count(), part.sources.length);
    if (part.id === "machine") {
      await page.evaluate(() => window.scrollTo(0, 0));
      await shot(page, "整机构造");
      await page.setViewportSize({ width: 390, height: 844 });
      await shot(page, "整机构造手机");
      const saved = page.waitForResponse(r => r.url().endsWith("/api/records") && r.request().method() === "PATCH");
      await page.getByRole("button", { name: "收藏整机构造" }).click();
      assert.equal((await saved).status(), 200);
      await page.goto("/saved?tab=knowledge");
      await page.getByRole("link", { name: /整机构造/ }).click();
      await page.waitForURL(origin + mowerHref(part) + "#reading");
      await page.getByRole("button", { name: "取消收藏整机构造" }).waitFor();
    }
    for (const study of studies) {
      await cards.filter({ hasText: study.name }).click();
      await page.getByRole("heading", { name: study.name, exact: true }).waitFor();
      assert.equal(page.url(), origin + topicHref(study));
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), page.viewportSize().width);
      assert.equal(await page.locator(".sol-course, #references, .dispatch-references").count(), 0);
      assert.doesNotMatch(await page.locator(".guides").innerText(), /查阅文章|关联文章|相关文章/);
      assert.equal(await page.locator(".study-evidence, .guides article details").count(), 0);
      assert.doesNotMatch(await page.locator(".guides article").innerText(), /依据 · |\]\(\/sources\//);
      const refs = page.locator(".guides article a.study-link");
      const links = await refs.evaluateAll(nodes => nodes.map(a => ({
        text: a.innerText, path: a.pathname, id: a.id, container: a.parentElement.tagName,
        inline: a.parentElement.textContent.trim() !== a.textContent.trim(),
      })));
      for (const link of links) {
        assert.ok(link.inline && link.text.trim() && ["P", "DD"].includes(link.container), study.id);
        assert.equal(link.path, "/sources/" + link.id.slice(4));
      }
      if (study.id === "charging" || study.id === "feedback") {
        assert.equal(await page.locator(".event-result p a.study-link").count(), 1);
      } else {
        const ids = await refs.evaluateAll(nodes => nodes.map(n => n.id.slice(4)));
        assert.deepEqual(ids.sort(), [...study.sources].sort());
      }
      if (study.example) assert.equal(await page.locator(".part-example dt").count(), study.example.length);
      if (study.id === "crew-time") await page.locator(".field-case").getByText(/20 个工时/).waitFor();
      if (study.id === "cutting") {
        await page.getByText(/从电池到刀片/).waitFor();
        assert.deepEqual(links.map(a => a.text), ["整机框图", "比较目标轮速和实际轮速", "刀盘"]);
        await shot(page, "动力传递手机");
        await page.getByRole("link", { name: "比较目标轮速和实际轮速" }).click();
        await page.waitForURL(/\/sources\/motor\?/);
        await page.getByRole("link", { name: "返回 专题 · " + study.name }).click();
        const returned = page.locator("a#ref-motor[data-returned]");
        await returned.waitFor();
        assert.equal(new URL(page.url()).hash, "#ref-motor");
        assert.ok(await returned.evaluate(a => a.getBoundingClientRect().top >= 0 && a.getBoundingClientRect().bottom <= innerHeight));
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        await shot(page, "电机调速返回");
        await page.setViewportSize({ width: 1320, height: 970 });
        await page.getByRole("link", { name: "刀盘", exact: true }).click();
        await page.waitForURL(/\/sources\/blade-disc\?/);
        await page.getByRole("link", { name: "返回 专题 · " + study.name }).click();
        await page.locator("a#ref-blade-disc[data-returned]").waitFor();
        await shot(page, "动力传递");
      }
      await page.getByRole("navigation", { name: "专题路径" }).getByRole("link", { name: part.name, exact: true }).click();
      await page.waitForURL(origin + mowerHref(part) + "#reading");
      await page.locator("#part-title").filter({ hasText: part.name }).waitFor();
    }
  }
  console.log("PASS map scopes, all independent topics, article separation and paths back to the right section");
}

async function checkStudyNavigation(page) {
  await page.goto("/guides/knowledge/cutting");
  const sidebar = page.locator(".study-sidebar");
  const menu = page.getByRole("button", { name: "打开专题导航" });
  const dialog = page.getByRole("dialog", { name: "专题导航" });
  await sidebar.locator('[aria-current="page"]').waitFor();
  assert.equal(await sidebar.locator('[aria-current="page"]').innerText(), "行走与切割的动力传递");
  await shot(page, "专题阅读");
  const folder = sidebar.getByRole("button", { name: "整机构造下的专题" });
  assert.equal(await folder.getAttribute("aria-expanded"), "true");
  await folder.click();
  assert.equal(await sidebar.locator("[aria-current]").count(), 0);
  await folder.click();
  const search = sidebar.getByLabel("筛选专题");
  await search.fill("差速");
  const other = sidebar.getByRole("link", { name: "差速底盘怎样转弯" });
  await other.click();
  await page.getByRole("heading", { name: "差速底盘怎样转弯" }).waitFor();
  assert.equal(await other.getAttribute("aria-current"), "page");
  for (const width of [1024, 960, 959, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    assert.equal(await sidebar.isVisible(), width >= 960);
    assert.equal(await menu.isVisible(), width < 960);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await menu.click();
  await dialog.getByRole("link", { name: "差速底盘怎样转弯" }).waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await menu.evaluate(el => el === document.activeElement));
  await page.setViewportSize({ width: 390, height: 844 });
  await menu.click();
  await dialog.getByRole("button", { name: "整机构造下的专题" }).click();
  if (captures) await page.screenshot({ path: join(captures, "手机专题导航.png") });
  await dialog.getByRole("link", { name: "行走与切割的动力传递" }).click();
  await page.getByRole("heading", { name: "行走与切割的动力传递" }).waitFor();
  await dialog.waitFor({ state: "hidden" });
  await page.setViewportSize({ width: 1320, height: 970 });
  console.log("PASS study sidebar, filtering, breakpoints, mobile navigation and keyboard dismissal");
}

async function checkEvents(page, id) {
  const log = page.locator(".event-log button");
  const result = page.locator(".event-result");
  const chooseEvent = async i => log.nth(i).click();
  if (id === "charging") {
    await click(page, "对接后无反馈");
    assert.match(await result.innerText(), /不能放行/);
    await chooseEvent(5);
    assert.match(await result.innerText(), /超时不会自动释放/);
    assert.match(await page.locator(".vehicle-pair").innerText(), /排队中/);
    await click(page, "正常充电");
    await chooseEvent(5);
    assert.match(await result.innerText(), /当前分给 2 号车/);
  } else {
    await chooseEvent(1);
    assert.match(await result.innerText(), /显示「已接单」/);
    await click(page, "旧进度晚到");
    assert.match(await result.innerText(), /保留 60%/);
    await click(page, "上一轮任务");
    assert.match(await result.innerText(), /属于 T41/);
    assert.match(await page.locator(".receipt-status").innerText(), /60%/);
    await click(page, "正常上报");
    assert.match(await page.locator(".receipt-status").innerText(), /75%/);
  }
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
  assert.deepEqual(await entries.locator("strong").allTextContents(), mowerParts.map(p => p.name));
  const machine = page.getByRole("button", { name: "整机构造下的专题" });
  await machine.click();
  assert.equal(await entries.count(), 14);
  assert.deepEqual(await entries.locator("strong").allTextContents().then(a => a.slice(2, 5)), [
    "底盘与部件布局", "电池组与电量估算", "行走与切割的动力传递",
  ]);
  await shot(page, "外部专题目录");
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await shot(page, "手机专题目录");
  await search.fill("从电池到刀片");
  assert.deepEqual(await entries.locator("strong").allTextContents(), ["整机构造", "行走与切割的动力传递"]);
  await search.fill("Open-RMF");
  assert.deepEqual(await entries.locator("strong").allTextContents(), ["覆盖与回充", "共享资源与机器人回充"]);
  assert.equal(await root.isVisible(), true);
  await search.fill("不存在此专题");
  await page.getByText("没有匹配的专题。").waitFor();
  assert.equal(await root.count(), 0);
  await search.fill("Fleet");
  assert.deepEqual(await entries.locator("strong").allTextContents(), [
    "Fleet 调度", "多车任务分配与时间窗", "车辆与地块的分配成本",
  ]);
  await root.waitFor();
  await search.fill("");
  for (const [id, part, name] of [
    ["charging", "coverage", "共享资源与机器人回充"],
    ["feedback", "app", "指令送达与任务反馈"],
  ]) {
    const section = mowerParts.find((p) => p.id === part).name;
    await page.getByRole("button", { name: section + "下的专题" }).click();
    await entries.filter({ hasText: name }).click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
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
    await click(page, id === "charging" ? "对接后无反馈" : "旧进度晚到");
    const second = page.locator(".event-result p a.study-link");
    assert.equal(await second.getAttribute("id"), id === "charging" ? "ref-charging-dock" : "ref-ordering");
    const previous = await page.locator(".event-result [role=status]").innerText();
    await second.click();
    await page.getByRole("link", { name: "返回 专题 · " + name }).click();
    await second.waitFor();
    assert.equal(await second.evaluate(a => a.matches("[data-returned]")), true);
    assert.equal(await page.locator(".event-result [role=status]").innerText(), previous);
    await page.locator(".event-log button").first().click();
    assert.equal(await second.getAttribute("id"), id === "charging" ? "ref-rmf-reservation" : "ref-delivery-receipt");
    await nav.getByRole("link", { name: section }).click();
    await page.locator(".map-nodes a[href$='?part=" + part + "'][aria-current]").waitFor();
    const entry = page.locator("#reading .topic-card").filter({ hasText: name });
    assert.equal(await entry.getAttribute("href"), "/guides/knowledge/" + id);
    await entry.click();
    await page.getByRole("heading", { name, exact: true }).waitFor();
    await directory.click();
    await root.waitFor();
    await page.setViewportSize({ width: 1320, height: 970 });
  }
  console.log(
    "PASS three-level directory, grouped search, plain hierarchy, source return, mobile and map navigation",
  );
}

async function checkVisualEditor(page) {
  await page.goto("/guides/new");
  await page.getByLabel("方案标题").fill("现场作业确认");
  const body = page.getByLabel("章节正文");
  await body.fill("作业确认");
  await body.selectText();
  await click(page, "加粗");
  await body.locator("strong").getByText("作业确认").waitFor();
  await click(page, "撤销");
  assert.equal(await body.locator("strong").count(), 0);
  await click(page, "重做");
  await body.locator("strong").waitFor();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
  await click(page, "表格");
  await body.locator("th").first().click();
  await page.keyboard.insertText("区域");
  await body.locator("td").first().click();
  await page.keyboard.insertText("A 区");
  await click(page, "添加行");
  assert.equal(await body.locator("tr").count(), 4);
  await click(page, "添加列");
  assert.equal(await body.locator("th").count(), 4);
  await body.locator("td").last().click();
  await click(page, "删除列");
  await click(page, "Markdown");
  assert.match(await body.inputValue(), /\*\*作业确认\*\*/);
  assert.match(await body.inputValue(), /A 区/);
  await click(page, "图文");
  await body.locator("table").waitFor();
  await shot(page, "编辑表格");
  await click(page, "预览");
  assert.equal(await page.locator(".sol-paper th").first().innerText(), "区域");
  assert.equal(await page.locator(".sol-paper td").first().innerText(), "A 区");
  await click(page, "返回编辑");
  await click(page, "保存草稿");
  await page.waitForURL(/\/edit$/);
  await page.reload();
  await body.locator("table").waitFor();
  assert.equal(await body.locator("td").first().innerText(), "A 区");
  console.log("PASS rich text formatting, undo, redo, editable table, source mode and draft reload");
}

async function test() {
  const author = await login("author"),
    reader = await login("reader");
  const fleet = author.locator(".map-nodes a[href$='?part=fleet']");
  const child = author.locator(".topic-card").filter({ hasText: "多车任务分配与时间窗" });
  const trial = author.locator(".dispatch-preview summary");
  await shot(author, "整机母专题");
  await checkDirectory(reader);
  assert.doesNotMatch(await author.locator("#reading").innerText(), /全部问题|相关原文|深度专题|关联问题/);
  const references = author.locator("#reading #references");
  assert.equal(await references.evaluate((el) => el.open), false);
  await fleet.click();
  await child.waitFor();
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
  await author.locator(".map-nodes a[href$='?part=field'][aria-current]").waitFor();
  assert.equal(await child.count(), 0);
  await author.goForward();
  await child.waitFor();
  for (const width of [1041, 768, 390, 320]) {
    await author.setViewportSize({ width, height: 844 });
    assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await author.setViewportSize({ width: 390, height: 844 });
  await author.locator(".map-nodes a[href$='?part=field']").click();
  await author.locator(".map-nodes a[href$='?part=field'][aria-current]").waitFor();
  await fleet.click();
  await child.waitFor();
  assert.ok(await child.evaluate((link) => link.getBoundingClientRect().bottom <= window.innerHeight));
  if (captures) await author.screenshot({ path: join(captures, "手机端Fleet调度.png") });
  await trial.click();
  await click(author, "A + C");
  assert.match(await arrival.innerText(), /08:14.*超时 14 分钟/);
  assert.equal(await child.getAttribute("href"), "/guides/knowledge/assignment?case=AC-20-25-35-60");
  await author.setViewportSize({ width: 1320, height: 970 });
  await child.click();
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
  await child.waitFor();
  assert.equal(author.url(), origin + "/guides/mower?part=fleet#reading");
  assert.equal(await fleet.getAttribute("aria-current"), "location");
  await references.getByText(/查阅文章/).waitFor();
  await references.locator("summary").click();
  assert.equal(await references.locator(".source-row").count(), 3);
  await references.locator(".row-title a").first().click();
  await author.getByRole("link", { name: "返回 专题 · Fleet 调度" }).click();
  await references.locator(".row-title a").first().waitFor();
  assert.equal(author.url(), origin + "/guides/mower?part=fleet#references");
  assert.equal(await author.locator(".part-links").count(), 0);
  await author.locator(".map-nodes a[href$='?part=coverage']").click();
  await author.locator(".map-nodes a[href$='?part=coverage'][aria-current]").waitFor();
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
  await checkDraftPublishing(author, reader);
  await checkVisualEditor(author);
  await author.goto("/guides?tab=team");
  await author.getByRole("link", { name: "导入文件" }).click();
  await author.getByLabel("选择文档和图片").waitFor();
  await shot(author, "导入文件");
  await choose(author, { name: "损坏.zip", mimeType: "application/zip", buffer: Buffer.from("invalid") });
  await author.getByText(/ZIP 无法读取/).waitFor();
  await author.getByText("粘贴 Markdown 导入").click();
  await author.getByLabel("粘贴 Markdown", { exact: true }).fill("# 粘贴方案\n\n粘贴的正文");
  await click(author, "创建新草稿");
  await author.waitForURL(/\/edit$/);
  assert.equal(await author.getByLabel("方案标题").inputValue(), "粘贴方案");
  await author.goto("/guides/new?import=1");
  await author.setViewportSize({ width: 375, height: 812 });
  assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), 375);
  const drag = await author.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(["# 拖放方案\n\n测试拖放"], "drop.markdown", { type: "text/markdown" }));
    return dt;
  });
  await author.locator(".sol-drop").dispatchEvent("drop", { dataTransfer: drag });
  await author.waitForURL(/\/edit$/);
  assert.equal(await author.getByLabel("方案标题").inputValue(), "拖放方案");
  await author.setViewportSize({ width: 1320, height: 970 });
  console.log("PASS paste, drop, mobile editor");

  const txt = join(dir, "交接记录.txt");
  const md = join(dir, "作业说明.md");
  const pic = join(dir, "示意图.svg");
  const zip = join(dir, "示例.zip");
  const markdown =
    "# 协同作业\n\n开篇\n\n<!-- tabs:start -->\n\n" +
    [1, 2, 3, 4]
      .map(
        (i) =>
          "## 步骤" +
          i +
          "\n\n![示意图](images/" +
          i +
          ".svg)\n\n**阶段 " +
          i +
          "**\n\n### 步骤说明 " +
          i +
          "\n\n[进入章节](#章节一)",
      )
      .join("\n\n") +
    "\n\n<!-- tabs:end -->\n\n## 章节一\n\n正文一\n\n## 章节二\n\n正文二\n\n## 章节三\n\n正文三\n\n## 章节四\n\n正文四";
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="70" height="80"><circle cx="30" cy="30" r="20"/></svg>';
  await writeFile(txt, "保留中文和换行\n下一行\n");
  await writeFile(md, "# 作业说明\n\n## 首章\n\n![示意图](./images/示意图.svg)\n\n第二段");
  await writeFile(pic, svg);
  await writeFile(
    zip,
    zipSync({
      "示例/文档.md": strToU8(markdown),
      ...Object.fromEntries([1, 2, 3, 4].map((i) => ["示例/images/" + i + ".svg", strToU8(svg)])),
    }),
  );
  await upload(author, txt);
  assert.equal(await author.getByLabel("方案标题").inputValue(), "交接记录");
  await click(author, "Markdown");
  assert.equal(await author.getByLabel("章节正文").inputValue(), "保留中文和换行\n下一行\n");
  console.log("PASS TXT, UTF-8, reload, broken ZIP rejection");

  await upload(author, md);
  await author.getByText(/有 1 张配图未导入/).waitFor();
  const [files] = await Promise.all([author.waitForEvent("filechooser"), click(author, "图片")]);
  await files.setFiles(pic);
  await click(author, "保存草稿");
  await author.getByText("草稿已保存 · 仅自己可见").waitFor();
  await author.reload();
  await click(author, "预览");
  await author.locator(".sol-paper img").evaluate((img) => img.decode());
  await author.goto("/guides/new");
  await author.getByLabel("方案标题").fill("粘贴截图");
  const blank = author.locator(".write-content [contenteditable=true]");
  await blank.fill("A & B，电量 < 50%");
  await author.keyboard.press("End");
  const paste = await author.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(
      new File(
        ['<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><circle cx="10" cy="10" r="5"/></svg>'],
        "粘贴图示.svg",
        { type: "image/svg+xml" },
      ),
    );
    return dt;
  });
  assert.equal(
    await blank.evaluate(
      (el, clipboardData) =>
        el.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true })),
      paste,
    ),
    false,
  );
  await blank.locator("img[data-attachment]").evaluate((img) => img.decode());
  await click(author, "保存草稿");
  await author.waitForURL(/\/edit$/);
  await author.reload();
  await author.locator(".write-content img[data-attachment]").evaluate((img) => img.decode());
  await click(author, "预览");
  await author.locator(".sol-paper img").evaluate((img) => img.decode());
  assert.match(await author.locator(".sol-paper").innerText(), /A & B，电量 < 50%/);
  console.log("PASS pasted picture in body, saved and reopened visual and reading views");
  await upload(author, [md, pic]);
  await click(author, "预览");
  await author.locator(".sol-paper img").evaluate((img) => img.decode());
  assert.equal(await author.locator(".sol-paper h2").innerText(), "首章");
  const large = svg.replace("</svg>", "<!--" + "x".repeat(5 * 1024 * 1024) + "--></svg>");
  await writeFile(pic, large);
  await upload(author, [md, pic]);
  await click(author, "预览");
  const big = author.locator(".sol-paper img");
  await big.evaluate((img) => img.decode());
  const result = await author.request.get(await big.getAttribute("src"));
  assert.equal((await result.body()).byteLength, Buffer.byteLength(large));
  console.log("PASS multipart upload and streamed delivery of 5 MiB image");
  console.log("PASS Markdown, missing image repair, multi-file Markdown + SVG");
  const real = process.env.GUIDE_ZIP;
  const title = real ? "多机割草调度方案" : "协同作业";
  await upload(author, real ? resolve(real) : zip);
  const url = author.url().slice(0, -5);
  assert.equal(await author.getByLabel("方案标题").inputValue(), title);
  assert.equal(await author.locator(".sol-parts button").count(), 5);
  const editableTabs = author.locator(".write-strip button");
  assert.equal(await editableTabs.count(), 4);
  for (const tab of await editableTabs.all()) {
    await tab.click();
    assert.equal(await author.locator(".write-panel:visible").count(), 1);
    await author.locator(".write-panel:visible img[data-attachment]").evaluate((img) => img.decode());
  }
  await editableTabs.first().click();
  await author.evaluate(() => window.scrollTo(0, 0));
  await shot(author, "方案编辑");
  assert.equal(await author.getByRole("button", { name: "保存草稿" }).isDisabled(), true);
  await editableTabs.nth(1).click();
  await author.locator(".write-panel:visible h3").click();
  await author.keyboard.press("End");
  await author.keyboard.insertText("，已核对");
  await click(author, "保存草稿");
  await author.getByText("草稿已保存 · 仅自己可见").waitFor();
  await author.reload();
  await editableTabs.nth(1).click();
  assert.match(await author.locator(".write-panel:visible h3").innerText(), /已核对/);
  await editableTabs.first().click();
  assert.doesNotMatch(await author.locator(".write-panel:visible").innerText(), /已核对/);
  await author.setViewportSize({ width: 375, height: 812 });
  assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), 375);
  await shot(author, "方案图文编辑手机");
  await author.setViewportSize({ width: 1320, height: 970 });
  console.log("PASS edited an imported tab, saved, reloaded and checked neighboring content");
  await click(author, "预览");
  const tabs = author.locator(".sol-strip button");
  assert.deepEqual(
    await tabs.allTextContents(),
    real ? ["分区派工", "穿区让行", "低电回充", "换车续作"] : ["步骤1", "步骤2", "步骤3", "步骤4"],
  );
  const pics = new Set(),
    headings = new Set();
  for (const button of await tabs.all()) {
    await button.click();
    const image = author.locator(".sol-slide img");
    await image.evaluate((img) => img.decode());
    pics.add(await image.getAttribute("src"));
    headings.add(await author.locator(".sol-slide h3").innerText());
  }
  assert.equal(pics.size, 4);
  assert.equal(headings.size, 4);
  await tabs.first().click();
  await author.locator(".sol-slide a").click();
  assert.ok(await author.evaluate(() => !!document.querySelector(":target")));
  await author.evaluate(() => scrollTo(0, 0));
  await shot(author, "方案预览");
  await author.setViewportSize({ width: 375, height: 812 });
  assert.equal(await author.evaluate(() => document.documentElement.scrollWidth), 375);
  await shot(author, "手机预览");
  await author.setViewportSize({ width: 1320, height: 970 });
  console.log("PASS ZIP", title, "5 sections / 4 interactive panels / 4 decoded images, anchor, mobile width");
  await reader.goto("/guides?tab=drafts");
  assert.equal(await reader.locator(".sol-item").count(), 0);
  for (const page of [url, url + "/edit"]) {
    await reader.goto(page);
    assert.ok(!(await reader.content()).includes(title));
  }
  for (const src of pics) assert.equal((await reader.request.get(src)).status(), 404);
  await click(author, "发布到团队");
  await click(author, "确认发布");
  await author.waitForURL(url);
  await reader.goto(url);
  await reader.getByRole("heading", { name: title }).waitFor();
  await reader.locator(".sol-slide img").evaluate((img) => img.decode());
  assert.equal(await reader.getByRole("link", { name: "编辑方案" }).count(), 0);
  await author.goto(url + "/edit");
  await author.getByLabel("方案标题").fill("未发布的修改");
  await click(author, "保存草稿");
  await author.getByText("草稿已保存 · 仅自己可见").waitFor();
  await reader.reload();
  assert.equal(await reader.locator(".sol-paper h1").innerText(), title);
  await author.reload();
  assert.equal(await author.getByLabel("方案标题").inputValue(), "未发布的修改");
  console.log("PASS private draft and media, team publish and subsequent private edit");

  await author.goto("/guides/new");
  const body = author.getByLabel("章节正文");
  assert.equal(await body.textContent(), "");
  await shot(author, "新建方案");
  await body.fill("已选内容");
  await body.selectText();
  await click(author, "加粗");
  await body.selectText();
  await click(author, "页签");
  await author.getByLabel("页签名称 1").fill("第一步");
  await author.getByLabel("页签名称 2").fill("第二步");
  await click(author, "插入");
  await body.locator(".write-panel:visible strong").getByText("已选内容").waitFor();
  await author.locator(".write-strip button").nth(1).click();
  await author.keyboard.insertText("第二页的说明");
  await click(author, "编辑页签");
  await author.getByLabel("页签名称 2").fill("到站确认");
  await click(author, "应用");
  await click(author, "预览");
  assert.equal(await author.locator(".sol-slide").innerText(), "已选内容");
  assert.equal(await tabs.count(), 2);
  await tabs.getByText("到站确认").click();
  assert.equal(await author.locator(".sol-slide").innerText(), "第二页的说明");
  await click(author, "返回编辑");
  await click(author, "添加章节");
  await author.getByLabel("章节标题").fill("新章");
  await click(author, "上移章节");
  await click(author, "删除章节");
  await click(author, "撤销删除");
  assert.equal(await author.getByLabel("章节标题").inputValue(), "新章");
  await click(author, "保存草稿");
  await author.waitForURL(/\/edit$/);
  await author.goto("/guides/new");
  await click(author, "Markdown");
  const sourceText = "<aside>保留文字</aside>";
  await author.getByLabel("章节正文").fill(sourceText);
  await click(author, "图文");
  await author.getByText(/已保留 Markdown 原文/).waitFor();
  assert.equal(await author.getByLabel("章节正文").inputValue(), sourceText);
  await author.goto("/guides/knowledge");
  await author.getByRole("button", { name: "Fleet 调度下的专题" }).click();
  await author.locator(".knowledge-tree .knowledge-entry[href$='/assignment']").click();
  await author.locator(".dispatch-lab").waitFor();
  const link = author.url();
  const bookmark = author.waitForResponse((r) => r.url().endsWith("/api/records") && r.request().method() === "PATCH");
  await click(author, "收藏专题");
  assert.equal((await bookmark).status(), 200);
  await author.goto("/saved?tab=knowledge");
  await author.locator('a[href="' + new URL(link).pathname + '"]').waitFor();
  await author.getByRole("link", { name: "内部方案草稿" }).click();
  await author.getByText("未发布的修改", { exact: true }).waitFor();
  const revision = author.locator(".sol-item").filter({ hasText: "未发布的修改" });
  await click(revision, "发布到团队");
  const confirm = author.getByRole("dialog", { name: "发布到团队" });
  assert.match(await confirm.innerText(), /替换团队正在阅读的版本/);
  await confirm.getByLabel("发布标题").fill("方案修订版");
  await click(confirm, "确认发布");
  await author.waitForURL(url);
  await reader.goto(url);
  await reader.getByRole("heading", { name: "方案修订版" }).waitFor();
  assert.equal(await reader.locator(".sol-paper section").count(), 5);
  for (const panel of await reader.locator(".sol-strip button").all()) {
    await panel.click();
    await reader.locator(".sol-slide img").evaluate((img) => img.decode());
  }
  assert.equal(await reader.locator(".sol-strip button").count(), 4);
  console.log("PASS publish a saved revision with imported images from the draft list");
  await reader.goto(link);
  await reader.getByRole("button", { name: "收藏专题" }).waitFor();
  console.log("PASS saved knowledge bookmarks and draft shortcut");
  await author.goto("/guides/mower");
  assert.equal(await author.locator(".sol-tabs [aria-current]").innerText(), "外部知识专题");
  assert.deepEqual(errors, []);
  console.log("PASS blank editor, tab toolbar, chapter controls, independent knowledge and legacy pages");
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
