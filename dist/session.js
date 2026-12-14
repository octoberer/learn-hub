const app = document.querySelector("#app");
const loginButton = document.querySelector("#feishu-login");
const retryButton = document.querySelector("#retry-session");
const message = document.querySelector("#login-message");
const nav = document.querySelector("#session-nav");
const controls = document.querySelector("#session-controls");
const name = document.querySelector("#account-name");

const errors = new Map([
  ["not_configured", "请先在项目的 .env 填写飞书 App ID 和 App Secret，再重启本地服务。"],
  ["invalid_state", "登录已过期或由另一页面发起。请在此页面重新登录。"],
  ["denied", "飞书授权未完成，可以重新登录。"],
  ["credentials", "飞书未接受应用凭证。请核对服务端配置的 App ID 和 App Secret。"],
  ["app_access", "当前账号无法使用该飞书应用。请检查应用版本和可用范围。"],
  ["callback", "飞书回调地址不匹配。请核对开放平台安全设置和本地启动地址。"],
  ["profile", "未能获取飞书身份，请核对应用的用户基本信息权限。"],
  ["provider", "飞书登录暂时未完成，请重新登录。"],
]);

const params = new URLSearchParams(location.search);
const loginError = params.get("login_error");
if (loginError) {
  params.delete("login_error");
  const query = params.toString();
  history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + location.hash);
}

function loginHref() {
  loginButton.href = "/auth/feishu?" + new URLSearchParams({ route: location.hash }).toString();
}

async function checkSession() {
  retryButton.hidden = true;
  try {
    const response = await fetch("/api/session", { cache: "no-store" });
    if (!response.ok) throw new Error("session");
    const { account, configured, hosted } = await response.json();
    if (!account) {
      loginButton.hidden = !configured;
      loginHref();
      const missing = hosted
        ? "请在 Vercel 项目中配置飞书 App ID、App Secret 和 HTTPS 站点地址，再重新部署。"
        : errors.get("not_configured");
      message.textContent = errors.get(loginError === "not_configured" ? null : loginError) ??
        (configured ? "使用飞书账号进入，继续你的关卡和航行记录。" : missing);
      return;
    }

    app.dataset.account = account.id;
    name.textContent = account.name;
    name.title = account.name;
    nav.hidden = false;
    controls.hidden = false;
    await import("./game.js");
  } catch {
    nav.hidden = true;
    controls.hidden = true;
    message.textContent = "暂时无法连接本地服务，请重新检查。";
    retryButton.hidden = false;
  }
}

window.addEventListener("hashchange", loginHref);
retryButton.addEventListener("click", checkSession);
checkSession();
