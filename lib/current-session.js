import { cache } from "react";
import { cookies, headers } from "next/headers";
import { getSession, sessionCookie } from "./feishu.js";

// Layouts and pages may render independently in an App Router response.
export const currentSession = cache(async () => {
  const [jar, requestHeaders] = await Promise.all([cookies(), headers()]);
  return getSession(jar.get(sessionCookie)?.value, requestHeaders.get("host"));
});
