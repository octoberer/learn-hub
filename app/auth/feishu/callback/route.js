import { completeLogin } from "../../../../lib/feishu.js";

export const runtime = "nodejs";

export function GET(request) {
  return completeLogin(request);
}
