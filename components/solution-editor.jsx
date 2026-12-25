"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useLibrary } from "./frame.jsx";
import { Icon } from "./icons.jsx";
import { SolutionReader } from "./solution-reader.jsx";
import { PublishButton } from "./solution-publish.jsx";
import { ImportPanel, Tools } from "./solution-tools.jsx";
import { blankPart, blankSolution, extension, imageTypes, isImage, packageLimit } from "../lib/solutions.js";
import { basename, importSolution, referencedImages } from "../lib/solution-markdown.js";
import { persist } from "../lib/solution-client.js";

import "./solution-editor.css";

const VisualEditor = dynamic(() => import("./solution-visual.jsx"), {
  ssr: false,
  loading: () => (
    <p className="write-loading" role="status">
      正在打开编辑器…
    </p>
  ),
});

export function SolutionEditor({ entry, importing }) {
  const { accountId } = useLibrary();
  const [record, setRecord] = useState(entry);
  const [doc, setDoc] = useState(() => entry?.doc ?? blankSolution());
  const [index, setIndex] = useState(0);
  const [removed, setRemoved] = useState(null);
  const [panel, setPanel] = useState(!!importing);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, fail] = useState("");
  const [dirty, setDirty] = useState(false);
  const [drag, setDrag] = useState(false);
  const [source, setSource] = useState(false);
  const [epoch, remount] = useState(0);
  const heading = useRef(null);
  const area = useRef(null);
  const objects = useRef(new Set());
  const leaving = useRef(false);
  const part = doc.parts[index];

  useEffect(() => {
    const urls = objects.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    if (!dirty && !busy) return;
    function before(e) {
      if (!leaving.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    function follow(e) {
      const a = e.target.closest("a[href]");
      if (!a || a.target === "_blank" || a.getAttribute("href").startsWith("#") || e.ctrlKey || e.metaKey) return;
      if (busy || !window.confirm("尚有未保存的改动，确定离开？")) e.preventDefault();
      else leaving.current = true;
    }
    window.addEventListener("beforeunload", before);
    document.addEventListener("click", follow, true);
    return () => {
      window.removeEventListener("beforeunload", before);
      document.removeEventListener("click", follow, true);
    };
  }, [dirty, busy]);

  function change(values) {
    fail("");
    setDirty(true);
    setDoc({ ...doc, ...values });
  }
  function revise(fields, image) {
    change({
      parts: doc.parts.map((p, i) => (i === index ? { ...p, ...fields } : p)),
      images: image ? [...doc.images, image] : doc.images,
    });
  }
  function selectChapter(next, focus = false) {
    if (next === index && !focus) return;
    setIndex(next);
    remount((n) => n + 1);
    setSource(false);
    fail("");
    requestAnimationFrame(() => {
      const el = heading.current;
      if (!el) return;
      if (focus) el.focus({ preventScroll: true });
      if (el.getBoundingClientRect().top < 70) el.scrollIntoView({ block: "start" });
    });
  }
  function move(delta) {
    const parts = [...doc.parts];
    parts.splice(index + delta, 0, ...parts.splice(index, 1));
    change({ parts });
    selectChapter(index + delta);
  }
  function remove() {
    const parts = [...doc.parts];
    setRemoved({ index, part: parts.splice(index, 1)[0] });
    change({ parts });
    selectChapter(Math.min(index, parts.length - 1), true);
  }
  function restore() {
    const parts = [...doc.parts];
    const at = Math.min(parts.length, removed.index);
    parts.splice(at, 0, removed.part);
    change({ parts });
    selectChapter(at, true);
    setRemoved(null);
  }
  function attach(file) {
    if (
      !isImage(file.name) ||
      !file.size ||
      doc.images.length >= 100 ||
      doc.images.reduce((n, img) => n + img.size, file.size) > packageLimit
    ) {
      fail("请选择有效图片，最多 100 张，总大小不超过 20 MB。");
      return;
    }
    const name = file.name.normalize("NFC").replace(/[#?%\\]/g, "_");
    const taken = (path) => doc.images.some((i) => i.path === path);
    const missing = [...referencedImages(doc)].find(
      (p) => basename(p) === name && !p.split("/").includes("..") && !taken(p),
    );
    let path = missing || "images/" + name;
    for (let i = 2; taken(path); i++) path = "images/" + i + "-" + name;
    const url = URL.createObjectURL(file.slice(0, file.size, imageTypes[extension(path)]));
    objects.current.add(url);
    const image = { path, file, size: file.size, url };
    if (missing) {
      change({ images: [...doc.images, image] });
      return;
    }
    return image;
  }

  function open(url) {
    leaving.current = true;
    window.location.replace(url);
  }

  async function saveDraft() {
    if (busy || !dirty) return;
    fail("");
    setBusy("正在保存…");
    try {
      const saved = await persist(doc, accountId, record, "draft");
      if (!record) window.history.replaceState(null, "", "/guides/" + saved.id + "/edit");
      setRecord({ ...saved, hasDraft: true, hasLive: record?.hasLive });
      setDoc(saved.doc);
      setDirty(false);
      setBusy("");
    } catch (e) {
      fail(e.message);
      setBusy("");
    }
  }
  async function load(files) {
    if (!files.length || busy) return;
    if (dirty) {
      setPanel(true);
      return fail("请先保存当前改动，再导入新草稿。");
    }
    setBusy("正在读取文档和配图…");
    fail("");
    try {
      const imported = await importSolution(files);
      setBusy("正在保存新草稿…");
      const saved = await persist(imported.doc, accountId, null, "draft");
      open("/guides/" + saved.id + "/edit");
    } catch (e) {
      fail(e.message);
      setBusy("");
      setPanel(true);
    }
  }

  const missing =
    record && !dirty
      ? [...referencedImages(record.doc)].filter((path) => !record.doc.images.some((i) => i.path === path))
      : [];
  const status =
    busy ||
    (dirty
      ? "有改动未保存"
      : record?.hasDraft
        ? "草稿已保存 · 仅自己可见"
        : record
          ? "已发布 · 团队可见"
          : "空白草稿 · 仅自己可见");
  return (
    <fieldset
      className={"sol-editor" + (drag ? " dragging" : "")}
      disabled={!!busy}
      onKeyDown={(e) => {
        if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
          e.preventDefault();
          if (!e.nativeEvent.isComposing) saveDraft();
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDrag(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          setDrag(false);
          load([...e.dataTransfer.files]);
        }
      }}
    >
      <div className="sol-row write-actions">
        <a href={record?.hasDraft ? "/guides?tab=drafts" : "/guides?tab=team"}>
          <Icon name="back" /> 方案库
        </a>
        <div className="sol-actions">
          <span className="sol-muted" role="status">
            {status}
          </span>
          {!preview && (
            <button className="button" onClick={() => setPanel(!panel)} aria-expanded={panel}>
              <Icon name="upload" />
              导入文件
            </button>
          )}
          <button className="button" onClick={saveDraft} disabled={!dirty}>
            保存草稿
          </button>
          {preview ? (
            <button
              className="button"
              onClick={() => {
                setPreview(false);
                window.scrollTo(0, 0);
              }}
            >
              <Icon name="edit" />
              返回编辑
            </button>
          ) : (
            <button
              className="button"
              onClick={() => {
                setPreview(true);
                window.scrollTo(0, 0);
                fail("");
              }}
            >
              <Icon name="eye" />
              预览
            </button>
          )}
          <PublishButton
            title={doc.title}
            count={doc.parts.length}
            hasLive={record?.hasLive}
            disabled={!!record && !record.hasDraft && !dirty}
            onPublish={async (title) => {
              const saved = await persist({ ...doc, title }, accountId, record, "publish");
              open("/guides/" + saved.id);
            }}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      {missing.length > 0 && (
        <p className="warning">
          有 {missing.length} 张配图未导入（{missing.slice(0, 3).join("、") || "外部图片"}
          ）。用工具栏「图片」补入同名文件，或修改图片引用。
        </p>
      )}
      {preview && <SolutionReader doc={doc} />}
      <div hidden={preview}>
        {panel && <ImportPanel onImport={load} close={() => setPanel(false)} />}
        <div className="sol-work" inert={!!busy}>
          <aside>
            <h2>
              章节 <span>{doc.parts.length}</span>
            </h2>
            <div className="sol-parts">
              {doc.parts.map((p, i) => (
                <button key={i} aria-current={index === i ? "step" : undefined} onClick={() => selectChapter(i)}>
                  <small>{String(i + 1).padStart(2, "0")}</small>
                  {p.name || (!i && doc.parts.length > 1 ? "开篇" : "未命名章节")}
                </button>
              ))}
            </div>
            <button
              disabled={doc.parts.length >= 200}
              onClick={() => {
                change({ parts: [...doc.parts, blankPart()] });
                selectChapter(doc.parts.length, true);
              }}
            >
              <Icon name="plus" />
              添加章节
            </button>
            {removed && (
              <button onClick={restore} disabled={doc.parts.length >= 200}>
                <Icon name="restore" />
                撤销删除
              </button>
            )}
          </aside>
          <div className="sol-sheet">
            <div className="sol-titles">
              <input
                aria-label="方案标题"
                placeholder="输入方案标题"
                maxLength={200}
                value={doc.title}
                onChange={(e) => change({ title: e.target.value })}
              />
              <input
                aria-label="方案简介"
                placeholder="要解决什么问题？写一句简介（选填）"
                maxLength={500}
                value={doc.summary}
                onChange={(e) => change({ summary: e.target.value })}
              />
            </div>
            <div className="sol-heading">
              <input
                ref={heading}
                aria-label="章节标题"
                placeholder="章节标题（选填）"
                value={part.name}
                maxLength={200}
                onChange={(e) => revise({ name: e.target.value })}
              />
              <div className="write-mode" role="group" aria-label="编辑方式">
                <button
                  aria-pressed={!source}
                  onClick={() => {
                    fail("");
                    setSource(false);
                  }}
                >
                  图文
                </button>
                <button
                  aria-pressed={source}
                  onClick={() => {
                    fail("");
                    setSource(true);
                  }}
                >
                  Markdown
                </button>
              </div>
              <button title="上移章节" aria-label="上移章节" disabled={!index} onClick={() => move(-1)}>
                <Icon name="up" />
              </button>
              <button
                title="下移章节"
                aria-label="下移章节"
                disabled={index === doc.parts.length - 1}
                onClick={() => move(1)}
              >
                <Icon name="lower" />
              </button>
              <button title="删除章节" aria-label="删除章节" disabled={doc.parts.length === 1} onClick={remove}>
                <Icon name="trash" />
              </button>
            </div>
            {source ? (
              <>
                <Tools
                  key={index}
                  area={area}
                  update={(body, image) => revise({ body }, image)}
                  attach={attach}
                  fail={fail}
                />
                <textarea
                  key={"body" + index}
                  ref={area}
                  aria-label="章节正文"
                  placeholder="在这里写正文，也可以用上方工具栏插入图片、表格和页签。"
                  value={part.body}
                  onChange={(e) => revise({ body: e.target.value })}
                />
              </>
            ) : (
              <VisualEditor
                key={epoch}
                body={part.body}
                images={doc.images}
                update={(body, image) => revise({ body }, image)}
                attach={attach}
                fail={fail}
                fallback={(message) => {
                  setSource(true);
                  fail(message);
                }}
                doneDragging={() => setDrag(false)}
              />
            )}
            <footer>
              <span>
                第 {index + 1} / {doc.parts.length} 章 · {doc.images.length} 张配图
              </span>
              <span>⌘ / Ctrl + S 保存草稿</span>
            </footer>
          </div>
        </div>
      </div>
    </fieldset>
  );
}
