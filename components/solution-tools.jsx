"use client";

import { useState } from "react";
import { Icon } from "./icons.jsx";
import { tabStart, tabEnd } from "../lib/solution-markdown.js";

const pics = ".png,.jpeg,.jpg,.gif,.webp,.svg";

export function ImportPanel({ onImport, close }) {
  const [paste, setPaste] = useState("");
  return (
    <section className="sol-import">
      <div className="sol-row">
        <h2>导入为新草稿</h2>
        <button onClick={close}>关闭</button>
      </div>
      <label className="sol-drop">
        <Icon name="upload" size={21} />
        <strong>选择文件或拖放到这里</strong>
        <span>选择一份 Markdown 或 TXT，可同时多选配图。也可以直接选择含配图的 ZIP。</span>
        <input
          type="file"
          multiple
          accept={".md,.markdown,.txt,.zip," + pics}
          aria-label="选择文档和图片"
          onChange={(e) => {
            onImport([...e.target.files]);
            e.target.value = "";
          }}
        />
      </label>
      <details>
        <summary>粘贴 Markdown 导入</summary>
        <textarea
          rows={5}
          aria-label="粘贴 Markdown"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder="在这里粘贴文档，保留原有格式"
        />
        <button
          className="button"
          disabled={!paste.trim()}
          onClick={() => onImport([new File([paste], "导入文档.md")])}
        >
          创建新草稿
        </button>
      </details>
      <small>原稿会保留。新草稿仅自己可见。请用 UTF-8 编码，正文限 1 MB，含配图总计限 20 MB。</small>
    </section>
  );
}

const tools = [
  ["小标题", "H₃", "### ", "小标题", "", true],
  ["加粗", <b key="b">B</b>, "**", "加粗文字", "**"],
  ["斜体", <i key="i">I</i>, "*", "斜体文字", "*"],
  ["列表", <Icon key="ul" name="list" />, "- ", "列表项", "", true],
  ["引用", "❞", "> ", "引用内容", "", true],
  ["代码", "</>", "~~~\n", "代码", "\n~~~", true],
  ["表格", null, "| ", "列名", " | 列名 |\n| --- | --- |\n| 内容 | 内容 |", true],
];

export function Tools({ area, update, attach, fail }) {
  const [form, setForm] = useState("");
  const selection = () => {
    const el = area.current;
    return el.value.slice(el.selectionStart, el.selectionEnd);
  };
  function insert(prefix, value, suffix, line, images) {
    const el = area.current;
    const before = el.value.slice(0, el.selectionStart);
    const after = el.value.slice(el.selectionEnd);
    const head = before + (line && before ? "\n\n" : "") + prefix;
    update(head + value + suffix + (line ? "\n\n" : "") + after, images);
    setForm("");
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(head.length, head.length + value.length);
    });
  }
  function format([label, , prefix, sample, suffix, line]) {
    let text = selection() || sample;
    if (label === "列表" || label === "引用") text = text.replaceAll("\n", "\n" + prefix);
    insert(prefix, text, suffix, line);
  }
  function submit(e) {
    e.preventDefault();
    const fields = new FormData(e.currentTarget);
    if (form === "链接") {
      const url = fields.get("url").trim();
      if (!/^(https?:\/\/|#)\S+$/i.test(url)) return fail("请填写 https://、http:// 地址或 #章节标题。");
      insert("[", fields.get("title") || url, "](<" + url + ">)");
    } else if (form === "页签") {
      const names = fields
        .get("names")
        .split(/[,，、]/)
        .map((v) => v.trim())
        .filter(Boolean);
      if (names.length < 2 || new Set(names).size !== names.length) return fail("请填写至少两个不同的页签名称。");
      const more = names
        .slice(1)
        .map((name) => "\n\n## " + name + "\n\n")
        .join("");
      insert(tabStart + "\n\n## " + names[0] + "\n\n", selection(), more + "\n\n" + tabEnd, true);
    }
  }
  return (
    <>
      <div className="sol-tools" role="group" aria-label="正文工具栏">
        {tools.slice(0, -1).map((t) => (
          <button key={t[0]} aria-label={t[0]} title={t[0]} onClick={() => format(t)}>
            {t[1]}
          </button>
        ))}
        <span />
        {[
          ["链接", "chain"],
          ["图片", "photo"],
          ["表格", "table"],
          ["页签", "panels"],
        ].map(([name, icon]) => (
          <button
            key={name}
            onClick={() => (name === "表格" ? format(tools.at(-1)) : setForm(form === name ? "" : name))}
          >
            <Icon name={icon} />
            {name}
          </button>
        ))}
      </div>
      {form && (
        <form key={form} className="sol-insert" onSubmit={submit}>
          {form === "链接" && (
            <>
              <label>
                链接文字
                <input autoFocus name="title" defaultValue={selection()} />
              </label>
              <label>
                地址
                <input required name="url" placeholder="https:// 或 #章节标题" />
              </label>
            </>
          )}
          {form === "页签" && (
            <label>
              页签名称
              <input autoFocus required name="names" placeholder="用逗号分隔，如分区派工，穿区让行" />
            </label>
          )}
          {form === "图片" && (
            <label>
              插入本地图片
              <input
                type="file"
                aria-label="选择配图"
                accept={pics}
                onChange={(e) => {
                  const file = e.target.files[0];
                  if (!file) return;
                  const image = attach(file);
                  if (image)
                    insert(
                      "![",
                      selection() || "配图",
                      "](" + encodeURI(image.path).replaceAll("(", "%28").replaceAll(")", "%29") + ")",
                      true,
                      image,
                    );
                  else setForm("");
                }}
              />
            </label>
          )}
          <button type="button" className="button" onClick={() => setForm("")}>
            取消
          </button>
          {form !== "图片" && <button className="button green">插入</button>}
        </form>
      )}
    </>
  );
}
