import "./globals.css";

export const metadata = {
  title: { default: "系统群岛", template: "%s · 系统群岛" },
  description: "从割草机器人业务和开源项目出发，探索研发知识、技术原理和架构。",
};

export const viewport = { themeColor: "#101920" };

export default function RootLayout({ children }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
