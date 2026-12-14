import "./globals.css";

export const metadata = {
  title: { default: "系统群岛", template: "%s · 系统群岛" },
  description: "一套面向研发人员的技术闯关游戏。用实验和证据探索数据、通信、建模、验证与交付。",
};

export const viewport = { themeColor: "#101920" };

export default function RootLayout({ children }) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
