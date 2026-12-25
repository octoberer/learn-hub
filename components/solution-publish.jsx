"use client";

import { useRef, useState } from "react";

export function PublishButton({ title, count, hasLive, disabled, onPublish }) {
  const dialog = useRef(null);
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function show() {
    setError("");
    input.current.value = title;
    dialog.current.showModal();
    if (!title) input.current.focus();
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const value = input.current.value.trim();
    if (!value) {
      setError("请先填写方案标题。");
      input.current.focus();
      return;
    }
    setError("");
    setBusy(true);
    try {
      await onPublish(value);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="button green" aria-haspopup="dialog" disabled={disabled || busy} onClick={show}>
        发布到团队
      </button>
      <dialog
        className="sol-publish"
        aria-label="发布到团队"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
      >
        <form onSubmit={submit}>
          <h2>发布到团队</h2>
          <p>
            这份方案共 {count} 章。
            {hasLive ? "确认后将替换团队正在阅读的版本。" : "确认后，团队成员都能阅读方案和配图。"}
          </p>
          <label>
            发布标题
            <input ref={input} placeholder="填写标题后发布" maxLength={200} disabled={busy} required />
          </label>
          {error && (
            <p className="warning" role="alert">
              {error}
            </p>
          )}
          <div className="sol-actions">
            <button type="button" className="button" disabled={busy} onClick={() => dialog.current.close()}>
              取消
            </button>
            <button className="button green" disabled={busy}>
              {busy ? "正在发布…" : "确认发布"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
