import { createServer } from "node:http";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";
import { callbackPath, createHandler, parseOrigin } from "./app.mjs";

try {
  loadEnvFile(fileURLToPath(new URL("./.env", import.meta.url)));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const port = Number(process.env.ARCHIPELAGO_PORT || 46827);
const bindHost = process.env.ARCHIPELAGO_BIND_HOST || "127.0.0.1";
const entry = parseOrigin(process.env.ARCHIPELAGO_ORIGIN || `http://127.0.0.1:${port}`);

createServer(createHandler({ entry })).listen(port, bindHost, () => {
  console.log(`系统群岛  ${entry.origin}`);
  console.log(`飞书回调  ${entry.origin + callbackPath}`);
  if (!process.env.FEISHU_APP_ID?.trim() || !process.env.FEISHU_APP_SECRET?.trim()) {
    console.log("在 .env 填入 FEISHU_APP_ID 和 FEISHU_APP_SECRET 后重启服务。");
  }
});
