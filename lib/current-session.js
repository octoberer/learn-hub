import { cache } from "react";
import { cookies } from "next/headers";
import { getSession, sessionCookie } from "./feishu.js";

// Layouts and pages may render independently in an App Router response.
export const currentSession = cache(async () => {
  const jar = await cookies();
  return getSession(jar.get(sessionCookie)?.value);
});
