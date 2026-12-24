import { authenticated } from "../../../../lib/api.js";
import { download, editUpload, removeUpload, uploadPart } from "../../../../lib/upload-service.js";
export const runtime = "nodejs";
export async function PATCH(request, { params }) {
  const { id } = await params;
  return authenticated(request, account => editUpload(request, id, account));
}
export async function PUT(request, { params }) {
  const { id } = await params;
  return authenticated(request, account => uploadPart(request, id, account));
}
export async function GET(request, { params }) {
  const { id } = await params;
  return authenticated(request, () => download(id));
}
export async function DELETE(request, { params }) {
  const { id } = await params;
  const query = request.nextUrl.searchParams;
  const revision = Number(query.get("revision") ?? 0);
  return authenticated(request, account => removeUpload(id, account, query.get("cancel") === "1", revision));
}
