"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { groups, products, topics } from "../content/topics.js";
import { extensions, fileInfo, languages, normalizeUpload, partSize, validatePublication } from "../lib/upload.js";
import { sourcePath } from "../lib/library.js";
import { Icon } from "./icons.jsx";

async function send(url, init) {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "上传未完成，请稍后重试。");
  return data;
}

export function Upload({ options, warning, mode }) {
  const params = useSearchParams();
  const [type, setType] = useState("file");
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const [selected, setSelected] = useState(() => topics.filter(t => t.id === params.get("topic")).map(t => t.id));
  const [related, setRelated] = useState(() => options.filter(t => t.id === params.get("related")).map(t => t.id));
  const [drag, setDrag] = useState(false);
  const busy = progress !== null;
  const activeProduct = params.get("product");
  const back = "/" + (selected[0] || products.find(p => p.id === activeProduct)?.id || "");

  function choose(f) {
    if (!f) return;
    try {
      fileInfo(f.name, f.size);
      if (!title || title === file?.name.replace(/\.[^.]+$/, "")) setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 140));
      setFile(f);
      setError("");
    } catch (failure) {
      setFile(null);
      setError(failure.message);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    let pending;
    try {
      setError("");
      if (!selected.length) throw new Error("请至少选择一个知识主题。");
      if (type === "file" && !file) throw new Error("请选择要上传的文件。");
      const data = normalizeUpload({
        ...Object.fromEntries(form), title, topics: selected, products: form.getAll("products"),
        related: related.map(id => [id, form.get("reason-" + id)]),
        file: type === "file" ? { name: file.name, size: file.size } : undefined,
      }, options);
      validatePublication(data, options);
      setProgress(0);
      let result = await send("/api/uploads", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      if (!result.complete) {
        pending = "/api/uploads/" + result.id;
        for (let offset = 0; offset < file.size; offset += partSize) {
          const bytes = file.slice(offset, offset + partSize);
          result = await send(pending + "?part=" + offset / partSize, { method: "PUT", body: bytes });
          setProgress(Math.round(100 * (offset + bytes.size) / file.size));
        }
        if (!result.complete) throw new Error("文件未传输完整，请重新上传。");
      }
      pending = null;
      window.location.assign(sourcePath(result.id) + "?from=saved&tab=uploads");
    } catch (failure) {
      if (pending) await fetch(pending + "?cancel=1", { method: "DELETE" }).catch(() => {});
      setError(failure instanceof TypeError ? "上传中断，请检查网络连接后重试。" : failure.message);
      setProgress(null);
    }
  }

  return <div className="upload-page">
    <Link className="return" href={back}><Icon name="back" />返回资料库</Link>
    <h1>上传资料</h1>
    <p className="description">{mode === "local" ? "当前为本地资料库，上传内容只保存在这台服务器。" : "上传后，所有能登录 Learn Hub 的成员都可以阅读。请确认你有权分享这份资料。"}</p>
    {warning && <p role="alert" className="warning">{warning}</p>}
    <form onSubmit={submit}>
      <fieldset disabled={busy || !!warning}>
        <div className="upload-grid">
          <section className="form-main">
            <div className="upload-modes">
              {["file", "link"].map(key => <button key={key} type="button" aria-pressed={type === key} onClick={() => { setType(key); setError(""); }}>
                <Icon name={key === "file" ? "file" : "chain"} />{key === "file" ? "上传文件" : "添加链接"}
              </button>)}
            </div>
            {type === "file" ? <label className={"drop-area" + (drag ? " dragging" : "")}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); if (!busy && !warning) choose(e.dataTransfer.files[0]); }}>
              <input type="file" accept={extensions.map(x => "." + x).join(",")} aria-label="选择文件"
                onChange={e => choose(e.target.files[0])} />
              <Icon name={file ? "file" : "upload"} size={26} />
              <strong>{file ? file.name : <>拖放文件到此处，或<span>选择文件</span></>}</strong>
              <small>{file ? (file.size / 1024 / 1024).toFixed(2) + " MB · 点击更换" : "PDF、Office 文档、Markdown、TXT、CSV、PNG、JPG、WebP · 最大 25 MB"}</small>
            </label> : <label className="input-block">原文链接 *
              <input type="url" name="url" required placeholder="https://" maxLength={2048} />
            </label>}
            <label className="input-block">资料标题 *
              <input required value={title} onChange={e => setTitle(e.target.value)} maxLength={140} placeholder="原文或文件的名称" />
            </label>
            <div className="source-inputs">
              <label className="input-block">作者或机构<input name="publisher" maxLength={60} placeholder="选填" /></label>
              <label className="input-block">语言<select name="language">{languages.map(v => <option key={v}>{v}</option>)}</select></label>
            </div>
            <label className="input-block">这份资料能回答什么问题？
              <input name="question" maxLength={140} placeholder="选填，留空时列表展示资料标题" />
            </label>
            <label className="input-block">原文定位
              <input name="section" maxLength={160} placeholder="选填，填写章节、页码或图表位置" />
            </label>
            <label className="input-block">推荐理由
              <textarea name="context" rows="3" maxLength={1000} placeholder="选填，说明资料与业务的关系或适用范围" />
            </label>
          </section>
          <aside className="form-side">
            <section>
              <h2>知识主题 * <small>可选 1–4 个</small></h2>
              <select aria-label="添加知识主题" value="" disabled={busy || selected.length >= 4} onChange={e => setSelected([...selected, e.target.value])}>
                <option value="" disabled>选择主题或基础学科</option>
                {groups.map(g => <optgroup key={g.name} label={g.name}>{g.entries.map(([id, name]) =>
                  <option key={id} value={id} disabled={selected.includes(id)}>{name}</option>)}</optgroup>)}
              </select>
              <div className="chosen">{selected.map(id => <button type="button" className="tag" key={id}
                onClick={() => setSelected(selected.filter(v => v !== id))}>{topics.find(t => t.id === id).name} <Icon name="clear" size={13} /></button>)}</div>
            </section>
            <section>
              <h2>适用产品线 <small>选填</small></h2>
              {products.map(p => <label className="tick" key={p.id}><input type="checkbox" name="products" value={p.id} defaultChecked={p.id === activeProduct} />{p.name}</label>)}
            </section>
            <section>
              <h2>关联资料 <small>选填，最多 3 份</small></h2>
              <p>关联后，两份资料都能找到对方。</p>
              <select aria-label="添加关联资料" value="" disabled={busy || related.length >= 3} onChange={e => setRelated([...related, e.target.value])}>
                <option value="" disabled>从资料库选择</option>
                {options.map(o => <option key={o.id} value={o.id} disabled={related.includes(o.id)}>{o.title}</option>)}
              </select>
              {related.map(id => <div className="chosen-item" key={id}>
                <div>{options.find(o => o.id === id).title}<button type="button" aria-label="移除关联" onClick={() => setRelated(related.filter(v => v !== id))}><Icon name="clear" /></button></div>
                <input name={"reason-" + id} aria-label="关联理由" placeholder="选填，说明两者的联系" maxLength={120} />
              </div>)}
            </section>
          </aside>
        </div>
      </fieldset>
      {error && <p className="warning" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button green" disabled={busy || !!warning} type="submit">{busy ? "正在上传 " + progress + "%" : "发布到资料库"}</button>
        {!busy && <Link className="button" href={back}>取消</Link>}
        {busy && <progress max="100" value={progress} aria-label="上传进度" />}
      </div>
    </form>
  </div>;
}
