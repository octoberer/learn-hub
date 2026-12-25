import { GuideTabs } from "../../../components/guide-tabs.jsx";
import "../../../components/guides.css";

export const metadata = { title: "专题" };

export default function GuideLayout({ children }) {
  return (
    <div className="guides">
      <GuideTabs />
      {children}
    </div>
  );
}
