import { numericCompanyId } from "./clientContext";
import { isAllowedServerUrl } from "./urlPolicy";

const PROVIDER_ORDER = ["github", "apple", "microsoft", "google"];
const PROVIDER_LABELS = {
  github: "GitHub",
  apple: "Apple",
  microsoft: "Microsoft",
  azure: "Microsoft",
  "azure-ad": "Microsoft",
  google: "Google",
};
const PROVIDER_ICONS = {
  github: "github",
  apple: "apple",
  microsoft: "microsoft",
  azure: "microsoft",
  "azure-ad": "microsoft",
  google: "google",
};
const NON_OAUTH = new Set(["email", "phone", "sms"]);
const WEB3 = new Set(["ethereum", "solana", "web3_ethereum", "web3_solana"]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function titleCase(value) {
  return String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function asRecord(payload) {
  const record = Array.isArray(payload) ? payload[0] : payload;
  if (!record || typeof record !== "object") {
    return null;
  }
  return record;
}

export function isValidEmail(value) {
  const email = typeof value === "string" ? value.trim() : "";
  return email.length > 0 && email.length <= 254 && EMAIL_PATTERN.test(email);
}

export function describeProvider(id, label) {
  const key = String(id || "")
    .trim()
    .toLowerCase();
  return {
    id: key,
    label:
      (typeof label === "string" && label.trim()) ||
      PROVIDER_LABELS[key] ||
      titleCase(key),
    icon: PROVIDER_ICONS[key] || "generic",
  };
}

function providerRank(provider) {
  const icon = provider.icon === "microsoft" ? "microsoft" : provider.id;
  const index = PROVIDER_ORDER.indexOf(icon);
  return index === -1 ? PROVIDER_ORDER.length : index;
}

/**
 * Turn a Shellui Identity `GET /api/v1/settings` payload into the methods
 * Seven23 can show. Providers are only those the server says are enabled.
 */
export function normalizeAuthSettings(payload) {
  const obj = asRecord(payload);
  const methods = new Set();
  const providers = [];
  const seen = new Set();

  const addProvider = (id, label) => {
    const described = describeProvider(id, label);
    if (
      !described.id ||
      seen.has(described.id) ||
      NON_OAUTH.has(described.id)
    ) {
      return;
    }
    if (WEB3.has(described.id)) {
      return;
    }
    seen.add(described.id);
    providers.push(described);
  };

  if (!obj) {
    return { methods: [], magicLink: false, oauth: false, providers: [] };
  }

  if (Array.isArray(obj.methods)) {
    obj.methods.forEach((method) => {
      if (method === "magic_link" || method === "oauth") {
        methods.add(method);
      }
    });
  }
  if (obj.enable_magic_link === true) {
    methods.add("magic_link");
  }
  if (obj.enable_oauth === true) {
    methods.add("oauth");
  }
  if (obj.external && typeof obj.external === "object") {
    Object.keys(obj.external).forEach((name) => {
      if (obj.external[name] !== true) {
        return;
      }
      const key = name.toLowerCase();
      if (key === "email") {
        methods.add("magic_link");
        return;
      }
      if (NON_OAUTH.has(key) || WEB3.has(key)) {
        return;
      }
      methods.add("oauth");
      addProvider(key);
    });
  }
  if (Array.isArray(obj.oauthClients)) {
    obj.oauthClients.forEach((row) => {
      if (!row || typeof row !== "object") {
        return;
      }
      addProvider(row.provider, row.label);
    });
  }
  if (Array.isArray(obj.oauthProviders)) {
    obj.oauthProviders.forEach((provider) => {
      if (typeof provider === "string") {
        addProvider(provider);
      }
    });
  }
  if (typeof obj.oauth_provider === "string") {
    addProvider(obj.oauth_provider);
  }
  if (providers.length > 0) {
    methods.add("oauth");
  }

  const oauth = methods.has("oauth");
  const ordered = oauth
    ? providers.slice().sort((left, right) => {
        const rank = providerRank(left) - providerRank(right);
        if (rank !== 0) {
          return rank;
        }
        return left.label.localeCompare(right.label);
      })
    : [];

  return {
    methods: Array.from(methods),
    magicLink: methods.has("magic_link"),
    oauth,
    providers: ordered,
  };
}

/** Introduce the sign-in methods this server really offers. */
export function signInIntro({ magicLink, providers }) {
  const names = providers.map((provider) => provider.label);
  const last = names.pop();
  const list = names.length ? `${names.join(", ")} or ${last}` : last;
  if (magicLink) {
    return last
      ? `Get a sign-in link by email, or continue with ${list}.`
      : "Enter your email to get a sign-in link. No password needed.";
  }
  return last ? `Continue with ${list}.` : "";
}

const ERROR_COPY = {
  magic_link_staff_disabled:
    "Staff accounts cannot use an email link. Sign in with a provider instead.",
  pkce_required:
    "This sign-in link could not be checked. Request a new one from this browser.",
  invalid_code_challenge:
    "This sign-in link could not be checked. Request a new one from this browser.",
  invalid_code_challenge_method:
    "This sign-in link could not be checked. Request a new one from this browser.",
  invalid_code_verifier:
    "This sign-in link could not be checked. Request a new one from this browser.",
  pkce_verification_failed:
    "This sign-in link could not be checked. Request a new one from this browser.",
  magic_link_other_browser:
    "Open the email link in the same browser that asked for it.",
  magic_link_disabled: "Email sign-in is turned off for this server.",
  redirect_not_allowed:
    "This server does not allow sign-in to return here. Check the identity redirect allowlist.",
  access_pending:
    "Your account is waiting for an administrator to grant access.",
  access_denied: "This email address is not allowed on this server.",
  recipient_suppressed: "That email address cannot receive mail.",
  email_unavailable:
    "The sign-in email could not be sent. Try again in a moment.",
  rate_limited: "Too many sign-in emails. Wait a minute and try again.",
  company_required:
    "This server has no Shellui company yet. Create one on the identity server, then try again.",
  identity_url: "This server's identity address is not allowed.",
  invalid_email: "Enter a valid email address.",
  network: "The sign-in service could not be reached. Try again.",
  settings: "Sign-in methods could not be loaded. Try again.",
  storage:
    "This browser blocked sign-in storage. Allow site data and try again.",
  expired: "This sign-in link is invalid or has expired. Request a new one.",
  invalid_token:
    "This sign-in link is invalid or has expired. Request a new one.",
  token_expired:
    "This sign-in link is invalid or has expired. Request a new one.",
};

function plainText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);
}

export function loginErrorMessage(code, fallback) {
  const key = typeof code === "string" ? code.trim() : "";
  if (key && ERROR_COPY[key]) {
    return ERROR_COPY[key];
  }
  const text = plainText(fallback);
  if (/expired|invalid link|already been used/i.test(text)) {
    return ERROR_COPY.expired;
  }
  if (text) {
    return text;
  }
  return "Sign-in could not continue. Try again.";
}

function coded(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

export async function fetchAuthSettings(options) {
  const fetchImpl = options.fetchImpl || fetch;
  const identityUrl = String(options.identityUrl || "").replace(/\/+$/, "");
  if (!isAllowedServerUrl(identityUrl)) {
    throw coded(
      "This server's identity address is not allowed.",
      "identity_url"
    );
  }
  const endpoint = new URL(identityUrl + "/api/v1/settings");
  const companyId = numericCompanyId(options.companyId);
  if (companyId) {
    endpoint.searchParams.set("company_id", String(companyId));
  }
  let response;
  try {
    response = await fetchImpl(endpoint.toString(), {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch {
    throw coded("The sign-in service could not be reached.", "network");
  }
  if (!response.ok) {
    throw coded("Sign-in methods could not be loaded.", "settings");
  }
  const payload = await response.json();
  return normalizeAuthSettings(payload);
}

export { coded };
