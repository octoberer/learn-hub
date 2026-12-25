"use client";

import { Editor } from "@tiptap/core";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { visualContent, visualExtensions, visualMarkdown } from "../lib/solution-visual.js";
import { Icon } from "./icons.jsx";

const commands = [
  ["撤销", "↶", "undo"],
  ["重做", "↷", "redo"],
  ["小标题", "标题", "toggleHeading", "heading", { level: 3 }],
  ["加粗", <b key="b">B</b>, "toggleBold", "bold"],
  ["斜体", <i key="i">I</i>, "toggleItalic", "italic"],
  ["列表", <Icon key="list" name="list" />, "toggleBulletList", "bulletList"],
  ["有序列表", "1.", "toggleOrderedList", "orderedList"],
  ["引用", "❞", "toggleBlockquote", "blockquote"],
  ["代码", "</>", "toggleCodeBlock", "codeBlock"],
];

function panelAt(editor) {
  const pos = editor.state.selection.$from;
  for (let i = pos.depth; i > 0; i--) {
    if (pos.node(i).type.name === "solutionTabs") {
      return { node: pos.node(i), at: pos.before(i) };
    }
  }
}

function TabForm({ editor, close }) {
  const group = panelAt(editor);
  const [rows, setRows] = useState(() => {
    if (!group) return [{ name: "" }, { name: "" }];
    return group.node.toJSON().content.map((p) => ({ name: p.attrs.name, content: p.content }));
  });
  const [error, setError] = useState("");
  function submit(e) {
    e.preventDefault();
    const names = rows.map((row) => row.name.trim());
    if (names.some((n) => !n) || new Set(names).size !== names.length) return setError("请为每个页签填写不同的名称。");
    const { from, to } = editor.state.selection;
    const selected = editor.state.selection.content().content.toJSON() ?? [];
    if (!group && selected.some((n) => n.type === "solutionTabs")) return setError("请在现有页签外选择一段正文。");
    const content = rows.map((row, i) => ({
      type: "solutionPanel",
      attrs: { name: names[i] },
      content: row.content ?? (!group && !i && selected.length ? selected : [{ type: "paragraph" }]),
    }));
    const range = group ? { from: group.at, to: group.at + group.node.nodeSize } : { from, to };
    const tabNode = { type: "solutionTabs", content };
    const chain = editor
      .chain()
      .focus()
      .insertContentAt(range, group ? tabNode : [tabNode, { type: "paragraph" }]);
    chain
      .command(({ tr, commands }) => {
        let start;
        tr.doc.descendants((node, pos) => {
          if (node.type.name === "solutionTabs" && pos >= range.from && start === undefined) start = pos;
        });
        if (start !== undefined) commands.setTextSelection(start + 3);
        return true;
      })
      .run();
    close();
  }
  return (
    <form className="sol-insert write-tab-form" onSubmit={submit}>
      <div>
        {rows.map((row, i) => (
          <label key={i}>
            <input
              aria-label={"页签名称 " + (i + 1)}
              autoFocus={i === 0}
              value={row.name}
              placeholder={"页签 " + (i + 1)}
              maxLength={80}
              onChange={(e) => setRows(rows.map((r, n) => (n === i ? { ...r, name: e.target.value } : r)))}
            />
            {rows.length > 2 && (
              <button
                type="button"
                aria-label={"移除页签 " + (i + 1)}
                onClick={() => {
                  if (row.content && !window.confirm("移除这个页签和其中的内容？")) return;
                  setRows(rows.filter((_, n) => n !== i));
                }}
              >
                ×
              </button>
            )}
          </label>
        ))}
        <button type="button" onClick={() => setRows([...rows, { name: "" }])}>
          ＋ 添加页签
        </button>
      </div>
      {error && <span role="alert">{error}</span>}
      <button type="button" className="button" onClick={close}>
        取消
      </button>
      <button className="button green">{group ? "应用" : "插入"}</button>
    </form>
  );
}

function LinkForm({ editor, close }) {
  const { from, to } = editor.state.selection;
  const selected = editor.state.doc.textBetween(from, to, " ");
  const [error, setError] = useState("");
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const href = data.get("url").trim();
    if (!/^(https?:\/\/|#)[^\s<>]+$/i.test(href)) return setError("请输入网址或 #章节标题。");
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .insertContent({
        type: "text",
        text: data.get("title").trim() || href,
        marks: [{ type: "link", attrs: { href } }],
      })
      .unsetLink()
      .run();
    close();
  }
  return (
    <form className="sol-insert" onSubmit={submit}>
      <label>
        链接文字
        <input name="title" defaultValue={selected} />
      </label>
      <label>
        地址
        <input
          autoFocus
          required
          name="url"
          defaultValue={editor.getAttributes("link").href}
          placeholder="https:// 或 #章节标题"
        />
      </label>
      {error && <span role="alert">{error}</span>}
      {editor.isActive("link") && (
        <button
          type="button"
          className="button"
          onClick={() => {
            editor.chain().focus().unsetLink().run();
            close();
          }}
        >
          取消链接
        </button>
      )}
      <button type="button" className="button" onClick={close}>
        取消
      </button>
      <button className="button green">插入</button>
    </form>
  );
}

export default function VisualEditor(props) {
  const mount = useRef(null);
  const file = useRef(null);
  const live = useRef(props);
  const pending = useRef(null);
  const [editor, setEditor] = useState(null);
  const [form, setForm] = useState("");
  const [, refresh] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => {
    live.current = props;
  });
  function addImage(instance, imageFile) {
    const img = live.current.attach(imageFile);
    if (!img) return;
    const src = encodeURI(img.path).replaceAll("(", "%28").replaceAll(")", "%29");
    pending.current = img;
    instance
      .chain()
      .focus()
      .insertContent({
        type: "paragraph",
        content: [
          {
            type: "image",
            attrs: { src, alt: "配图" },
          },
        ],
      })
      .run();
    if (pending.current) {
      pending.current = null;
      live.current.fail("请把光标放在正文中再插入配图。");
    }
  }

  useEffect(() => {
    let instance;
    try {
      instance = new Editor({
        element: mount.current,
        extensions: visualExtensions,
        content: visualContent(live.current.body),
        enableContentCheck: true,
        onContentError: () => {
          throw new Error("已切到 Markdown，以保留原文格式。");
        },
        editorProps: {
          attributes: { role: "textbox", "aria-multiline": "true", "aria-label": "章节正文", spellcheck: "false" },
          handlePaste(_view, event) {
            const file = event.clipboardData?.files[0];
            if (!file) return false;
            addImage(instance, file);
            return true;
          },
          handleDrop(view, event, _slice, moved) {
            const file = event.dataTransfer?.files[0];
            if (moved || !file || !file.type.startsWith("image/")) return false;
            event.preventDefault();
            event.stopPropagation();
            live.current.doneDragging();
            const pos = view.posAtCoords({ left: event.clientX, top: event.clientY });
            if (pos) instance.commands.setTextSelection(pos.pos);
            addImage(instance, file);
            return true;
          },
        },
        onSelectionUpdate: refresh,
        onTransaction: ({ transaction }) => {
          if (transaction.storedMarksSet) refresh();
        },
        onUpdate: ({ editor }) => {
          const image = pending.current;
          pending.current = null;
          live.current.update(visualMarkdown(editor.getJSON()), image);
        },
      });
      setEditor(instance);
    } catch (error) {
      live.current.fallback(error.message);
    }
    return () => instance?.destroy();
  }, []);

  useLayoutEffect(() => {
    if (!editor) return;
    const images = new Map(props.images.map((img) => [img.path, img.url]));
    for (const img of mount.current.querySelectorAll("img[data-attachment]")) {
      const src = images.get(img.dataset.attachment);
      if (src && img.getAttribute("src") !== src) img.setAttribute("src", src);
      if (!src) img.removeAttribute("src");
    }
  }, [editor, props.images, props.body]);

  const close = () => setForm("");
  const inTabs = editor && panelAt(editor);
  const inTable = editor?.isActive("table");
  const inCode = editor?.isActive("codeBlock");
  const insertionDisabled = inTable || inCode;
  return (
    <>
      {editor && (
        <div className="write-bar">
          <div className="sol-tools" role="group" aria-label="正文工具栏" onMouseDown={(e) => e.preventDefault()}>
            {commands.map(([label, icon, action, mark, arg]) => (
              <button
                type="button"
                key={action}
                title={label}
                aria-label={label}
                aria-pressed={mark ? editor.isActive(mark, arg) : undefined}
                disabled={!mark ? !editor.can()[action]() : inTable && !["bold", "italic"].includes(mark)}
                onClick={() => editor.chain().focus()[action](arg).run()}
              >
                {icon}
              </button>
            ))}
            <span />
            <button
              onClick={() => {
                if (editor.isActive("link")) editor.commands.extendMarkRange("link");
                setForm(form === "link" ? "" : "link");
              }}
              disabled={inCode}
            >
              <Icon name="chain" />
              链接
            </button>
            <button onClick={() => file.current.click()} disabled={insertionDisabled}>
              <Icon name="photo" />
              图片
            </button>
            <button
              disabled={insertionDisabled}
              onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
            >
              <Icon name="table" />
              表格
            </button>
            <button disabled={insertionDisabled} onClick={() => setForm(form === "tabs" ? "" : "tabs")}>
              <Icon name="panels" />
              {inTabs ? "编辑页签" : "页签"}
            </button>
          </div>
          <input
            type="file"
            ref={file}
            hidden
            accept=".png,.jpg,.jpeg,.svg,.gif,.webp"
            aria-label="选择配图"
            onChange={(e) => {
              const img = e.target.files[0];
              if (img) addImage(editor, img);
              e.target.value = "";
            }}
          />
          {inTable && (
            <div className="write-table-tools" onMouseDown={(e) => e.preventDefault()}>
              {[
                ["添加行", "addRowAfter"],
                ["添加列", "addColumnAfter"],
                ["删除行", "deleteRow"],
                ["删除列", "deleteColumn"],
                ["删除表格", "deleteTable"],
              ].map(([name, action]) => (
                <button key={action} onClick={() => editor.chain().focus()[action]().run()}>
                  {name}
                </button>
              ))}
            </div>
          )}
          {form === "link" && <LinkForm editor={editor} close={close} />}
          {form === "tabs" && <TabForm editor={editor} close={close} />}
        </div>
      )}
      <div ref={mount} className="write-content" data-empty={!props.body.trim()} />
    </>
  );
}
