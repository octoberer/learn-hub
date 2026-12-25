import { authenticated } from "../../../lib/api.js";
import { manageTrash } from "../../../lib/upload-service.js";

export const runtime = "nodejs";

export async function POST(request) {
  return authenticated(request, account => manageTrash(request, account));
}
