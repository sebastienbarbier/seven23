function errorBlob(error) {
  const data = error && error.response ? error.response.data : null;
  try {
    return JSON.stringify(data || "").toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Classify a failed Shellui account deletion.
 * `owner` means the user is the last company owner.
 * `reauth` means Shellui wants a sign-in from the last few minutes.
 */
export function classifyDeleteError(error) {
  const status = error && error.response ? error.response.status : 0;
  const blob = errorBlob(error);
  if (
    blob.includes("last owner") ||
    blob.includes("only owner") ||
    blob.includes("last company owner") ||
    blob.includes("make another member an owner")
  ) {
    return "owner";
  }
  if (
    status === 401 ||
    blob.includes("recent sign-in") ||
    blob.includes("recent") ||
    blob.includes("reauth") ||
    blob.includes("sign in again") ||
    blob.includes("fresh sign-in")
  ) {
    return "reauth";
  }
  return "other";
}

/**
 * Seven23 returns HTTP 403 PermissionDenied when auth_time is older than
 * five minutes: {"detail": "A recent sign-in is required for this action."}
 */
export function isStepUpError(error) {
  const status = error && error.response ? error.response.status : 0;
  return status === 403 && classifyDeleteError(error) === "reauth";
}

export function readErrorDetail(error, fallback) {
  const data = error && error.response ? error.response.data : null;
  if (typeof data === "string" && data.trim()) {
    return data.trim();
  }
  if (!data || typeof data !== "object") {
    return fallback;
  }
  if (typeof data.detail === "string" && data.detail.trim()) {
    return data.detail.trim();
  }
  if (Array.isArray(data.detail)) {
    const text = data.detail
      .map((item) => String(item))
      .join(" ")
      .trim();
    if (text) {
      return text;
    }
  }
  return fallback;
}

const ACCOUNT_REAUTH =
  "Sign in again to delete this account. Seven23 only allows that for a few minutes after sign-in.";

/**
 * Failure from DELETE /api/v1/user/delete, before any data is removed.
 */
export function accountDeleteFailure(error) {
  if (isStepUpError(error) || classifyDeleteError(error) === "reauth") {
    return {
      dataDeleted: false,
      reauth: ACCOUNT_REAUTH,
    };
  }
  return {
    dataDeleted: false,
    detail: readErrorDetail(error, "The account could not be deleted."),
  };
}

const SLOT_REAUTH =
  "Sign in again to remove this unlock method. Seven23 only allows that for a few minutes after sign-in.";

export function slotDeleteFailure(error) {
  if (isStepUpError(error)) {
    return { stepUp: true, reauth: SLOT_REAUTH };
  }
  return {
    stepUp: false,
    detail: readErrorDetail(
      error,
      "That unlock method could not be removed. The server keeps at least one."
    ),
  };
}

/** A refused sign-in comes with its reason. Other failures stay generic. */
export function vaultLoadError(error) {
  const fallback = "The vault on this server could not be loaded.";
  const status = error && error.response ? error.response.status : 0;
  return status === 401 ? readErrorDetail(error, fallback) : fallback;
}
