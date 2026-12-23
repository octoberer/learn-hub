import "./globals.css";

export const metadata = {
  title: { default: "Learn Hub", template: "%s · Learn Hub" },
  description: "围绕割草机器人业务问题查找技术文档、图解和现场案例。",
};
export const viewport = { themeColor: "#f6f8fa" };

export default function RootLayout({ children }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
