import "./globals.css";

export const metadata = {
  title: { default: "Learn Hub", template: "%s · Learn Hub" },
  description: "按业务领域、专业技术、基础学科和技术探索查找或分享研发资料。",
};
export const viewport = { themeColor: "#f6f8fa" };

export default function RootLayout({ children }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
