import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { getSession, sessionCookie } from "../../../lib/feishu.js";

export async function GET(request) {
  const { account } = getSession(request.cookies.get(sessionCookie)?.value);
  const headers = { "Cache-Control": "private, no-store" };
  if (!account) return new Response(null, { status: 401, headers });
  const pdf = await readFile(join(process.cwd(), "content/robotics-atlas-2026-12.pdf"));
  return new Response(pdf, {
    headers: {
      ...headers,
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="learn-hub-atlas-2026-12.pdf"',
    },
  });
}
