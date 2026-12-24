import { authenticated } from "../../../lib/api.js";
import { startUpload } from "../../../lib/upload-service.js";
export const runtime = "nodejs";
export function POST(request) {
  return authenticated(request, account => startUpload(request, account));
}
