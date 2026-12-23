import { catalog } from "../../../lib/catalog.js";
import { Upload } from "../../../components/upload.jsx";

export const metadata = { title: "上传资料" };
export default async function UploadPage() {
  const data = await catalog();
  if (!data) return null;
  const options = data.sources.map(({ id, title, question, url }) => ({ id, title, question, url }));
  return <Upload options={options} warning={data.warning} mode={data.mode} />;
}
