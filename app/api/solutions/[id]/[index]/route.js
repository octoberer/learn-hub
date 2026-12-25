import { authenticated } from "../../../../../lib/api.js";
import { serveImage } from "../../../../../lib/solution-service.js";

export const runtime = "nodejs";
export function GET(request, { params }) {
  return authenticated(request, async (account) => {
    const { id, index } = await params;
    return serveImage(account, id, index, request.nextUrl.searchParams.get("v"));
  });
}
