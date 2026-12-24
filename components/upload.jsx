"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { products } from "../content/topics.js";
import { ClassificationFields, classificationPayload, initialClassification } from "./classification.jsx";
import { extensions, fileInfo, languages, normalizeUpload, partSize, validatePublication } from "../lib/upload.js";
import { sourcePath } from "../lib/library.js";
import { Icon } from "./icons.jsx";
import { RelationFields } from "./relations.jsx";

async function send(url, init) {
  const response = await fetch(url, init);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "上传未完成，请稍后重试。");
  return data;
}

export function Upload({ options, warning, mode, source, onCancel }) {
  const params = useSearchParams();
  const [type, setType] = useState(source && !source.file ? "link" : "file");
  const [file, setFile] = useState(null);
  const [title, setTitle] = useState(source?.title ?? "");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null);
  const product = products.find(p => p.id === params.get("product"))?.id;
  const initial = initialClassification(source ?? {
    dimension: params.get("dimension"), topics: [params.get("topic")],
    direction: params.get("direction"), products: product ? [product] : [],
  });
  const [classification, setClassification] = useState(initial);
  const [related, setRelated] = useState(() => source?.related ?? options.filter(t => t.id === params.get("related")).map(t => [t.id, ""]));
  const [drag, setDrag] = useState(false);
  const busy = progress !== null;
  const section = initial.primary || initial.dimension;
  const backParams = new URLSearchParams();
  if (section && product) backParams.set("product", product);
  if (initial.direction) backParams.set("direction", initial.direction);
  const back = "/" + (section || product || "") + (backParams.size ? "?" + backParams : "");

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
      if (source) {
        const details = { ...Object.fromEntries(form), title, ...classificationPayload(classification), related };
        setProgress(0);
        await send("/api/uploads/" + source.id, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision: source.revision ?? 0, details }),
        });
        window.location.reload();
        return;
      }
      if (type === "file" && !file) throw new Error("请选择要上传的文件。");
      const data = normalizeUpload({
        ...Object.fromEntries(form), title, ...classificationPayload(classification),
        related,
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
      setError(failure instanceof TypeError ? "连接中断，请检查网络后重试。" : failure.message);
      setProgress(null);
    }
  }

  return <div className="upload-page">
    {source ? <button className="return" onClick={onCancel} disabled={busy}><Icon name="back" />返回资料详情</button> :
      <Link className="return" href={back}><Icon name="back" />返回资料库</Link>}
    <h1>{source ? "编辑资料" : "上传资料"}</h1>
    <p className="description">{source ? "创建人 " + source.creator + " · 修改对所有成员可见，已有收藏、笔记和评价会保留。" :
      mode === "local" ? "当前为本地资料库，上传内容只保存在这台服务器。" : "上传后，所有能登录 Learn Hub 的成员都可以阅读。请确认你有权分享这份资料。"}</p>
    {warning && <p role="alert" className="warning">{warning}</p>}
    <form onSubmit={submit}>
      <fieldset disabled={busy || !!warning}>
        <div className="upload-grid">
          <section className="form-main">
            {!source && <div className="upload-modes">
              {["file", "link"].map(key => <button key={key} type="button" aria-pressed={type === key} onClick={() => { setType(key); setError(""); }}>
                <Icon name={key === "file" ? "file" : "chain"} />{key === "file" ? "上传文件" : "添加链接"}
              </button>)}
            </div>}
            {source?.file ? <p className="description"><Icon name="file" /> {source.file.name} · 编辑资料信息会保留原文件</p> :
            type === "file" ? <label className={"drop-area" + (drag ? " dragging" : "")}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); if (!busy && !warning) choose(e.dataTransfer.files[0]); }}>
              <input type="file" accept={extensions.map(x => "." + x).join(",")} aria-label="选择文件"
                onChange={e => choose(e.target.files[0])} />
              <Icon name={file ? "file" : "upload"} size={26} />
              <strong>{file ? file.name : <>拖放文件到此处，或<span>选择文件</span></>}</strong>
              <small>{file ? (file.size / 1024 / 1024).toFixed(2) + " MB · 点击更换" : "PDF、Office 文档、Markdown、TXT、CSV、PNG、JPG、WebP · 最大 25 MB"}</small>
            </label> : <label className="input-block">原文链接 *
              <input type="url" name="url" defaultValue={source?.url} required placeholder="https://" maxLength={2048} />
            </label>}
            <label className="input-block">资料标题 *
              <input required value={title} onChange={e => setTitle(e.target.value)} maxLength={140} placeholder="原文或文件的名称" />
            </label>
            <div className="source-inputs">
              <label className="input-block">{source?.community ? "来源平台" : "作者或机构"}<input name="publisher" defaultValue={source?.publisher} maxLength={60} placeholder="选填" /></label>
              <label className="input-block">语言<select name="language" defaultValue={source?.language}>{languages.map(v => <option key={v}>{v}</option>)}</select></label>
            </div>
            {source?.community && <label className="input-block">原文作者 *
              <input name="author" defaultValue={source.author} required maxLength={100} />
            </label>}
            <label className="input-block">这份资料能回答什么问题？
              <input name="question" defaultValue={source?.question === source?.title ? "" : source?.question} maxLength={140} placeholder="选填，留空时列表展示资料标题" />
            </label>
            <label className="input-block">原文定位
              <input name="section" defaultValue={source?.section} maxLength={160} placeholder="选填，填写章节、页码或图表位置" />
            </label>
            <label className="input-block">{source && !source.uploaded ? "与业务的关系" : "推荐理由"}
              <textarea name="context" defaultValue={source?.context} rows="3" maxLength={1000} placeholder="选填，说明资料与业务的关系或适用范围" />
            </label>
            {source && <label className="input-block">适用范围
              <textarea name="scope" defaultValue={source.scope} rows="3" maxLength={1000} placeholder="选填，说明版本限制、适用条件等" />
            </label>}
          </section>
          <aside className="form-side">
            <ClassificationFields value={classification} onChange={setClassification} />
            <section>
              <h2>关联资料 <small>选填</small></h2>
              <RelationFields options={options} rows={related} onChange={setRelated} />
            </section>
          </aside>
        </div>
      </fieldset>
      {error && <p className="warning" role="alert">{error}</p>}
      <div className="form-actions">
        <button className="button green" disabled={busy || !!warning} type="submit">{source ? (busy ? "保存中…" : "保存修改") : busy ? "正在上传 " + progress + "%" : "发布到资料库"}</button>
        {!busy && (source ? <button type="button" className="button" onClick={onCancel}>取消</button> : <Link className="button" href={back}>取消</Link>)}
        {busy && !source && <progress max="100" value={progress} aria-label="上传进度" />}
      </div>
    </form>
  </div>;
}
