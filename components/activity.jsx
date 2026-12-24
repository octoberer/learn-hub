"use client";

import { useEffect, useState } from "react";
import { Icon } from "./icons.jsx";

export async function sendActivity(accountId, event) {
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

// Server renders and Next.js prefetches do not count. Wait for a visible
// document, including links first opened in a background tab.
function useVisit(accountId, id, retry = 0) {
  const [readers, setReaders] = useState(null);
  useEffect(() => {
    let active = true;
    if (id) setReaders(null);
    function visit() {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", visit);
      sendActivity(accountId, id ? { kind: "view", id } : { kind: "visit" })
        .then(data => { if (active && id) setReaders(data.readers); })
        .catch(() => { if (active && id) setReaders(false); });
    }
    document.addEventListener("visibilitychange", visit);
    visit();
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visit);
    };
  }, [accountId, id, retry]);
  return readers;
}

export function SiteVisit({ accountId }) {
  useVisit(accountId, null);
  return null;
}

export function Readers({ id, accountId }) {
  const [retry, setRetry] = useState(0);
  const names = useVisit(accountId, id, retry);
  return <footer className="readers">
    <Icon name="eye" />
    {names === false ? <><span>浏览名单暂时不可用</span>
      <button className="text-action" onClick={() => setRetry(retry + 1)}>重试</button></> :
      names ? <><strong>{names.length} 人浏览</strong><span>{names.join("、")}</span></> :
      <span>正在读取浏览名单…</span>}
  </footer>;
}
