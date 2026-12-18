/**
 * Writable fields on seven23_server v2 PATCH /api/v1/user/.
 * The body is flat. A nested `{ profile: { key_verified } }` is ignored.
 */
export const USER_PROFILE_FIELDS = [
  "first_name",
  "avatar",
  "auto_sync",
  "key_verified",
  "social_networks",
];

export function userProfilePatch(input) {
  const source = input && typeof input === "object" ? input : {};
  const nested =
    source.profile && typeof source.profile === "object" ? source.profile : {};
  const patch = {};
  USER_PROFILE_FIELDS.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(source, field)) {
      patch[field] = source[field];
    }
    if (Object.prototype.hasOwnProperty.call(nested, field)) {
      patch[field] = nested[field];
    }
  });
  return patch;
}
