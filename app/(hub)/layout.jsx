import { Suspense } from "react";
import { currentSession } from "../../lib/current-session.js";
import { isAdmin } from "../../lib/admin.js";
import { LibraryFrame } from "../../components/frame.jsx";
import { Login } from "../../components/login.jsx";

export const runtime = "nodejs";

export default async function HubLayout({ children }) {
  const session = await currentSession();
  if (!session.account) return <Suspense fallback={null}><Login session={session} /></Suspense>;
  return <LibraryFrame key={session.account.id} account={session.account} admin={isAdmin(session.account)}>{children}</LibraryFrame>;
}
