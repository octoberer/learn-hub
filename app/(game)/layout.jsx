import { Suspense } from "react";
import { cookies } from "next/headers";
import { getSession, sessionCookie } from "../../lib/feishu.js";
import { GameFrame } from "../../components/game-frame.jsx";
import { Login } from "../../components/login.jsx";

export const runtime = "nodejs";

export default async function GameLayout({ children }) {
  const jar = await cookies();
  const session = getSession(jar.get(sessionCookie)?.value);
  if (!session.account) {
    return <Suspense fallback={null}><Login session={session} /></Suspense>;
  }
  return <GameFrame account={session.account}>{children}</GameFrame>;
}
