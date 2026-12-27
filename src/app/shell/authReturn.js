/**
 * Decide what the fullscreen host should do with a Shellui auth URL.
 * A code exchange stays on `/login/callback` so the host can finish it.
 * A bare error, or the shell login page, comes back into the Seven23 app.
 */

function noticeFrom(params) {
  const error =
    params.get("shellui_oauth_error") ||
    params.get("error_description") ||
    params.get("error") ||
    "";
  const code = params.get("shellui_oauth_error_code") || "";
  if (!error && !code) {
    return null;
  }
  return {
    error: String(error).slice(0, 500),
    code: String(code).slice(0, 80),
  };
}

function hasExchange(url) {
  const params = url.searchParams;
  if (params.get("shellui_auth_code") || params.get("code")) {
    return true;
  }
  return /access_token|id_token/.test(url.hash || "");
}

export function classifyAuthReturn(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return { action: "stay", notice: null };
  }
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const notice = noticeFrom(url.searchParams);
  if (path === "/login") {
    return { action: "enter-app", notice };
  }
  if (path === "/login/callback" && !hasExchange(url) && notice) {
    return { action: "enter-app", notice };
  }
  return { action: "stay", notice: null };
}
