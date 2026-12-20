import {
  numericCompanyId,
  readClientDeviceId,
  readClientTimezone,
  sanitizeLanguage,
} from "./clientContext";
import { coded, isValidEmail, loginErrorMessage } from "./identityAuth";
import { isAllowedServerUrl } from "./urlPolicy";
import { clearWebPkce, prepareWebPkce } from "./webPkce";

async function readFailure(response) {
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const record = payload && typeof payload === "object" ? payload : {};
  const raw = record.error_code || record.code;
  let code = typeof raw === "string" && raw.trim() ? raw.trim() : "";
  if (!code && response.status === 429) {
    code = "rate_limited";
  }
  const message =
    (typeof record.error === "string" && record.error.trim()) ||
    (typeof record.detail === "string" && record.detail.trim()) ||
    "";
  return { code, message };
}

/**
 * Ask Shellui Identity to email a magic link.
 * The PKCE verifier is stored for the host origin that will open `/login/callback`.
 */
export async function sendMagicLink(options) {
  const fetchImpl = options.fetchImpl || fetch;
  const identityUrl = String(options.identityUrl || "").replace(/\/+$/, "");
  if (!isAllowedServerUrl(identityUrl)) {
    throw coded(
      "This server's identity address is not allowed.",
      "identity_url"
    );
  }
  const email = typeof options.email === "string" ? options.email.trim() : "";
  if (!isValidEmail(email)) {
    throw coded("Enter a valid email address.", "invalid_email");
  }
  const companyId = numericCompanyId(options.companyId);
  if (!companyId) {
    throw coded(
      "This server has no Shellui company yet. Create one on the identity server, then try again.",
      "company_required"
    );
  }
  const origin = String(options.origin || "").replace(/\/+$/, "");
  if (!isAllowedServerUrl(origin)) {
    throw coded(
      "This server does not allow sign-in to return here.",
      "redirect_not_allowed"
    );
  }

  const pkce = await prepareWebPkce(
    origin + "/login/callback",
    "magic_link",
    options.storage
  );
  const timeZone =
    options.timeZone != null ? options.timeZone : readClientTimezone();
  const deviceStorage =
    options.storage && options.storage.localStorage
      ? options.storage.localStorage
      : undefined;
  const deviceId =
    options.deviceId != null
      ? options.deviceId
      : readClientDeviceId(deviceStorage);
  const language = sanitizeLanguage(
    options.language != null
      ? options.language
      : typeof navigator !== "undefined"
        ? navigator.language
        : ""
  );
  const body = {
    company_id: companyId,
    email,
    redirect_to: pkce.redirectTo,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256",
  };
  if (timeZone) {
    body.client_timezone = timeZone;
  }
  if (deviceId) {
    body.client_device_id = deviceId;
  }
  if (language) {
    body.language = language;
  }

  let response;
  try {
    response = await fetchImpl(identityUrl + "/api/v1/magic-link/request", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    clearWebPkce(pkce.flowId, options.storage);
    throw coded("The sign-in service could not be reached.", "network");
  }
  if (!response.ok) {
    clearWebPkce(pkce.flowId, options.storage);
    const failure = await readFailure(response);
    throw coded(
      loginErrorMessage(failure.code, failure.message),
      failure.code || "magic_link"
    );
  }
  return { ok: true, flowId: pkce.flowId };
}
