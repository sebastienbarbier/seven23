import { API_DEFAULT_URL } from "../constants";
import { isAllowedServerUrl } from "./urlPolicy";

export const SHELLUI_DEFAULT_IDENTITY = "https://id.eu.shellui.com";
export const SHELLUI_DEFAULT_COMPANY_ID = 8;
export const SHELLUI_DEFAULT_ADMIN = "https://admin.shellui.com";
export const HOST_SERVER_KEY = "seven23.host.server";
export const HOST_BOOTED_KEY = "seven23.host.booted";

function trimSlash(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.trim().replace(/\/+$/, "");
}

/**
 * Normalize the `shellui` object from GET /api/init.
 * A missing block uses the EU Shellui defaults (company 8).
 * An explicit null company_id is kept so a self-hosted identity can omit the tenant.
 */
export function resolveShellui(shellui) {
  const source = shellui && typeof shellui === "object" ? shellui : null;
  const hasCompany =
    source !== null &&
    Object.prototype.hasOwnProperty.call(source, "company_id");

  const identity = trimSlash(source && source.identity_url);
  const admin = trimSlash(source && source.admin_url);
  return {
    identity_url: isAllowedServerUrl(identity)
      ? identity
      : SHELLUI_DEFAULT_IDENTITY,
    company_id: hasCompany ? source.company_id : SHELLUI_DEFAULT_COMPANY_ID,
    admin_url: isAllowedServerUrl(admin) ? admin : SHELLUI_DEFAULT_ADMIN,
  };
}

export function readStoredServerUrl() {
  if (typeof localStorage === "undefined") {
    return API_DEFAULT_URL;
  }
  const direct = localStorage.getItem(HOST_SERVER_KEY);
  if (direct && isAllowedServerUrl(trimSlash(direct))) {
    return trimSlash(direct);
  }
  try {
    const root = JSON.parse(localStorage.getItem("persist:root") || "{}");
    const server = JSON.parse(root.server || "{}");
    if (server.url && isAllowedServerUrl(trimSlash(server.url))) {
      return trimSlash(server.url);
    }
  } catch {
    return API_DEFAULT_URL;
  }
  return API_DEFAULT_URL;
}
