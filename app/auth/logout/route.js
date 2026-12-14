import { logout } from "../../../lib/feishu.js";

export const runtime = "nodejs";

export function POST(request) {
  return logout(request);
}
