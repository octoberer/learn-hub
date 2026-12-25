"use client";

import { useState } from "react";
import { useLibrary } from "./frame.jsx";
import { Icon } from "./icons.jsx";
import { Empty } from "./rows.jsx";

const date = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "medium" });

export function Trash({ trash }) {
  const { accountId } = useLibrary();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const count = trash?.items.length ?? 0;

  async function submit(item) {
    if (busy) return;
    if (!item && !window.confirm("永久删除回收站中的 " + count + " 份资料？对应的附件、评价和浏览记录也会删除。清空后无法恢复。")) return;
    setBusy(item?.id ?? "empty");
    setError("");
    try {
      const response = await fetch("/api/trash", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-learn-hub-account": accountId },
        body: JSON.stringify(item ? { action: "restore", id: item.id, revision: item.revision }
          : { action: "empty", snapshot: trash.snapshot }),
      });
      if (!response.ok) throw new Error((await response.json()).error);
      window.location.reload();
    } catch (failure) {
      setBusy("");
      setError(failure.message || "操作失败，请刷新后再试。");
    }
  }

  return <div className="trash">
    <div className="heading">
      <h1>回收站</h1>
      <button className="button empty-trash" disabled={!count || !!busy} onClick={() => submit()}>
        <Icon name="trash" />{busy === "empty" ? "正在清空…" : "清空回收站"}
      </button>
    </div>
    <p className="description">这里只显示你能管理的资料。恢复后会重新出现在资料库，清空后无法恢复。</p>
    {error && <p className="warning" role="alert">{error} <button className="text-action" onClick={() => window.location.reload()}>刷新</button></p>}
    {!trash ? <p role="alert">暂时无法读取回收站，请稍后刷新。</p> :
      !count ? <Empty icon="trash" title="回收站是空的"><p>删除的资料会先移到这里。</p></Empty> :
      <ul className="source-list">{trash.items.map(item => <li className="trash-row" key={item.id}>
        <div>
          <h3>{item.url ? <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title} <Icon name="open" size={13} /></a> : item.title}</h3>
          <div className="byline">{item.publisher} · 创建人 {item.creator} · <time dateTime={item.trashedAt}>{date.format(new Date(item.trashedAt))}</time> 移入</div>
          {item.purging ? <p>已开始永久删除。若清理中断，请再次清空。</p> : item.reason && <p>{item.reason}</p>}
        </div>
        <button className="button" disabled={!!busy || item.purging} onClick={() => submit(item)} aria-label={"恢复 " + item.title}>
          <Icon name="restore" />{busy === item.id ? "恢复中…" : "恢复"}
        </button>
      </li>)}</ul>}
  </div>;
}
