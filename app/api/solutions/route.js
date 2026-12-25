import { authenticated, json, readMetadata } from "../../../lib/api.js";
import { putImagePart, saveSolution } from "../../../lib/solution-service.js";

export const runtime = "nodejs";
export function POST(request) {
  return authenticated(request, async (account) =>
    json(await saveSolution(await readMetadata(request, 3 * 1024 * 1024), account)),
  );
}
export function PUT(request) {
  return authenticated(request, async (account) => json(await putImagePart(request, account)));
}
