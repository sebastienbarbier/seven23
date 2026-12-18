import { classifyDeleteError } from "./errors";

test("last company owner is reported separately from other failures", () => {
  expect(
    classifyDeleteError({
      response: {
        status: 400,
        data: { detail: "You are the last owner of this company." },
      },
    })
  ).toBe("owner");
});

test("a recent sign-in is required after a 401", () => {
  expect(
    classifyDeleteError({
      response: { status: 401, data: { error_code: "recent_login_required" } },
    })
  ).toBe("reauth");
});

test("a circular error body does not throw", () => {
  const data = {};
  data.self = data;
  expect(classifyDeleteError({ response: { status: 500, data } })).toBe(
    "other"
  );
});

test("other failures stay generic", () => {
  expect(classifyDeleteError({ response: { status: 500, data: {} } })).toBe(
    "other"
  );
});
