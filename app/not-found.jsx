import Link from "next/link";
import { Mark } from "../components/icons.jsx";

export default function NotFound() {
  return <main className="login">
    <Mark size={48} />
    <h1>未找到该页面</h1>
    <p>这条链接可能已失效，试试按关键词搜索资料。</p>
    <Link className="button" href="/">返回资料库</Link>
  </main>;
}
