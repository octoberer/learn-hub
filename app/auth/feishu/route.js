import { beginLogin } from "../../../lib/feishu.js";

export const runtime = "nodejs";

export function GET(request) {
  return beginLogin(request);
}
