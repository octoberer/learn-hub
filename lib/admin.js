import { createHash } from "node:crypto";

// The site owner's app-scoped Feishu account fingerprint. An explicit setting
// replaces the default (an empty value disables access), never match by name.
const owner = "e064130cecce746e6f819c6805ca2d9de3c7839ed16b38937498810cc30f47f3";

export function isAdmin(account, allowed = process.env.LEARN_HUB_ADMIN_HASHES ?? owner) {
  if (!account?.id) return false;
  const hash = createHash("sha256").update(account.id).digest("hex");
  return allowed.split(",").some(value => value.trim() === hash);
}
