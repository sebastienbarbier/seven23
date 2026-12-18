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
    blob.includes("recent") ||
    blob.includes("reauth") ||
    blob.includes("sign in again") ||
    blob.includes("fresh sign-in")
  ) {
    return "reauth";
  }
  return "other";
}
