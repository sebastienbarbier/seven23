import {
  accountDeleteFailure,
  classifyDeleteError,
  isStepUpError,
  slotDeleteFailure,
  vaultLoadError,
} from "./errors";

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

test("Seven23 step-up is a 403 that asks for a recent sign-in", () => {
  const error = {
    response: {
      status: 403,
      data: { detail: "A recent sign-in is required for this action." },
    },
  };
  expect(isStepUpError(error)).toBe(true);
  expect(classifyDeleteError(error)).toBe("reauth");
  expect(accountDeleteFailure(error)).toEqual({
    dataDeleted: false,
    reauth:
      "Sign in again to delete this account. Seven23 only allows that for a few minutes after sign-in.",
  });
  expect(slotDeleteFailure(error).stepUp).toBe(true);
});

test("a slot delete 403 that is not step-up stays a normal failure", () => {
  const error = {
    response: {
      status: 403,
      data: { detail: "You cannot delete this slot." },
    },
  };
  expect(isStepUpError(error)).toBe(false);
  expect(accountDeleteFailure(error)).toEqual({
    dataDeleted: false,
    detail: "You cannot delete this slot.",
  });
  expect(slotDeleteFailure(error)).toEqual({
    stepUp: false,
    detail: "You cannot delete this slot.",
  });
});

test("a delete with no response body still has a readable detail", () => {
  expect(accountDeleteFailure(new Error("network"))).toEqual({
    dataDeleted: false,
    detail: "The account could not be deleted.",
  });
});

test("string and list error bodies stay readable", () => {
  expect(
    accountDeleteFailure({ response: { status: 400, data: "  not json  " } })
  ).toEqual({
    dataDeleted: false,
    detail: "not json",
  });
  expect(
    accountDeleteFailure({
      response: { status: 400, data: { detail: ["First", "Second"] } },
    })
  ).toEqual({
    dataDeleted: false,
    detail: "First Second",
  });
  expect(
    accountDeleteFailure({
      response: { status: 400, data: { detail: "   " } },
    })
  ).toEqual({
    dataDeleted: false,
    detail: "The account could not be deleted.",
  });
});

describe("vaultLoadError", () => {
  const generic = "The vault on this server could not be loaded.";

  it("shows why the server refused the sign-in", () => {
    const detail = "The address is not verified.";
    expect(
      vaultLoadError({ response: { status: 401, data: { detail } } })
    ).toBe(detail);
  });

  it("keeps other failures generic", () => {
    expect(vaultLoadError(new Error("network"))).toBe(generic);
    expect(vaultLoadError({ response: { status: 401, data: "" } })).toBe(
      generic
    );
    expect(vaultLoadError({ response: { status: 500, data: "<html>" } })).toBe(
      generic
    );
  });
});
