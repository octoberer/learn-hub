"use client";

import { useEffect, useMemo, useState } from "react";
import { createActivityQueue } from "../lib/activity-queue.js";
import { Icon } from "./icons.jsx";

async function sendActivity(accountId, event) {
  const post = () => fetch("/api/activity", {
    method: "POST", keepalive: true,
    headers: { "Content-Type": "application/json", "x-learn-hub-account": accountId },
    body: JSON.stringify(event),
  });
  let response = await post();
  if (response.status === 409 || response.status === 503) {
    // Stagger a retry when several readers arrive at once.
    await new Promise(resolve => setTimeout(resolve, 1100 + Math.random() * 900));
    response = await post();
  }
  if (!response.ok) throw new Error("浏览记录暂时不可用");
  return response.json();
}

// Keep successful reads visible when returning to a cached list or opening
// the original in a separate tab. Never manufacture a view from a list row.
export function useActivity(accountId) {
  const [audience, setAudience] = useState({});
  const queue = useMemo(() => createActivityQueue(async event => {
    const result = await sendActivity(accountId, event);
    if (result.readers) {
      setAudience(previous => ({ ...previous, [event.id]: result.readers }));
    }
    return result;
  }), [accountId]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === "hidden") queue.flush(); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", queue.flush);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", queue.flush);
      queue.flush();
    };
  }, [queue]);
  return { audience, track: queue.track };
}

// Server renders and Next.js prefetches do not count. Wait for a visible
// document, including links first opened in a background tab.
function useVisit(track, id, retry = 0) {
  const [readers, setReaders] = useState(null);
  useEffect(() => {
    let active = true;
    if (id) setReaders(null);
    function visit() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", visit);
      track(id ? { kind: "view", id } : { kind: "visit" })
        .then(data => { if (active && id) setReaders(data.readers); })
        .catch(() => { if (active && id) setReaders(false); });
    }
    document.addEventListener("visibilitychange", visit);
    visit();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visit);
    };
  }, [track, id, retry]);
  return readers;
}

export function SiteVisit({ track }) {
  useVisit(track, null);
  return null;
}

export function Readers({ id, track }) {
  const [retry, setRetry] = useState(0);
  const names = useVisit(track, id, retry);
  return <footer className="readers">
    <Icon name="eye" />
    {names === false ? <><span>浏览名单暂时不可用</span>
      <button className="text-action" onClick={() => setRetry(retry + 1)}>重试</button></> :
      names ? <><strong>{names.length} 人浏览</strong><span>{names.join("、")}</span></> :
      <span>正在读取浏览名单…</span>}
  </footer>;
}
