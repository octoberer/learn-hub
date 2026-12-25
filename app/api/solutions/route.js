import { authenticated, json, readMetadata } from "../../../lib/api.js";
import { saveSolution } from "../../../lib/solution-service.js";

export const runtime = "nodejs";
export function POST(request) {
  return authenticated(request, async (account) =>
    json(await saveSolution(await readMetadata(request), account)),
  );
}
