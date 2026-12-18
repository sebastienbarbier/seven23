import { userProfilePatch } from "./profilePatch";

test("key_verified is sent as a flat v2 profile field", () => {
  expect(userProfilePatch({ key_verified: true })).toEqual({
    key_verified: true,
  });
  expect(userProfilePatch({ key_verified: false })).toEqual({
    key_verified: false,
  });
});

test("a nested profile object is flattened onto the v2 body", () => {
  expect(
    userProfilePatch({
      profile: { key_verified: true, auto_sync: false, avatar: "NONE" },
    })
  ).toEqual({
    key_verified: true,
    auto_sync: false,
    avatar: "NONE",
  });
});

test("nested key_verified wins over a flat field on the same object", () => {
  expect(
    userProfilePatch({
      key_verified: false,
      first_name: "Ada",
      profile: { key_verified: true },
    })
  ).toEqual({
    key_verified: true,
    first_name: "Ada",
  });
});
