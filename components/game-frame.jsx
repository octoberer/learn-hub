"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Topbar } from "./topbar.jsx";
import { accountKey, completedMissions, emptyProgress, legacyKey, loadProgress } from "../lib/progress.js";
import { legacyPath } from "../lib/paths.js";

const GameContext = createContext(null);
export const useGame = () => useContext(GameContext);

export function GameFrame({ account, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const key = accountKey(account.id);
  const [progress, setProgress] = useState(emptyProgress);
  const [legacy, setLegacy] = useState(emptyProgress);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");
  const snapshot = useRef(progress);

  useEffect(() => {
    const stored = loadProgress(key);
    snapshot.current = stored;
    setProgress(stored);
    setLegacy(loadProgress(legacyKey));
    setReady(true);
  }, [key]);

  useEffect(() => {
    const followLegacyLink = () => {
      const destination = legacyPath(window.location.hash);
      if (destination) router.replace(destination);
    };
    followLegacyLink();
    window.addEventListener("hashchange", followLegacyLink);
    return () => window.removeEventListener("hashchange", followLegacyLink);
  }, [router]);

  function save(update) {
    const next = update(snapshot.current);
    if (next === snapshot.current) return false;
    snapshot.current = next;
    setProgress(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      setStatus("浏览器存储不可用，本次记录可能在刷新后丢失。");
      return false;
    }
  }

  const xp = completedMissions(progress).reduce((sum, mission) => sum + mission.xp, 0) +
    Object.keys(progress.learning).length * 50;
  return (
    <GameContext.Provider value={{ progress, legacy, ready, save, setStatus }}>
      <Topbar account={account} pathname={pathname} xp={xp} />
      <main id="app" className="shell">{children}</main>
      <div className="sr-only" role="status" aria-live="polite">{status}</div>
    </GameContext.Provider>
  );
}
