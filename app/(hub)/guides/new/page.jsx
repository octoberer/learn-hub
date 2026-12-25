import { SolutionEditor } from "../../../../components/solution-editor.jsx";

export const metadata = { title: "新建内部方案" };

export default async function NewGuide({ searchParams }) {
  return <SolutionEditor key="new" importing={(await searchParams).import === "1"} />;
}
