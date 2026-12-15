import { Suspense } from "react";
import { currentSession } from "../../lib/current-session.js";
import { GameFrame } from "../../components/game-frame.jsx";
import { Login } from "../../components/login.jsx";

export const runtime = "nodejs";

export default async function GameLayout({ children }) {
  const session = await currentSession();
  if (!session.account) {
    return <Suspense fallback={null}><Login session={session} /></Suspense>;
  }
  return <GameFrame account={session.account}>{children}</GameFrame>;
}
