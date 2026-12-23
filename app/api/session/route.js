import { getSession, sessionCookie } from "../../../lib/feishu.js";

export const runtime = "nodejs";

export function GET(request) {
  const { account, configured, hosted } = getSession(request.cookies.get(sessionCookie)?.value, request.headers.get("host"));
  return Response.json({ account, configured, hosted }, { headers: { "Cache-Control": "no-store" } });
}
