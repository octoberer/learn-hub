import Link from "next/link";
import { Topbar } from "../components/topbar.jsx";

export default function NotFound() {
  return <>
    <Topbar />
    <main className="shell">
      <section className="panel journal-empty">
        <h1>找不到这个关卡</h1>
        <p className="muted">回到地图可以查看当前可访问的区域。</p>
        <Link className="button primary" href="/">返回世界地图</Link>
      </section>
    </main>
  </>;
}
