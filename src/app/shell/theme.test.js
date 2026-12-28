import {
  appearanceWithColorScheme,
  resolvedColorMode,
  createChoiceGuard,
} from "./theme";

test("explicit Shellui schemes win over the resolved mode", () => {
  expect(resolvedColorMode({ colorScheme: "dark", mode: "light" })).toBe(
    "dark"
  );
  expect(resolvedColorMode({ colorScheme: "light", mode: "dark" })).toBe(
    "light"
  );
});

test("system follows the device preference, then the resolved mode", () => {
  expect(
    resolvedColorMode({ colorScheme: "system", mode: "light" }, true)
  ).toBe("dark");
  expect(
    resolvedColorMode({ colorScheme: "system", mode: "light" }, false)
  ).toBe("light");
  expect(resolvedColorMode({ colorScheme: "system", mode: "dark" })).toBe(
    "dark"
  );
});

test("a missing appearance does not invent a theme", () => {
  expect(resolvedColorMode(null)).toBe(null);
  expect(resolvedColorMode({})).toBe(null);
});

test("publishing a scheme keeps the Shellui theme name", () => {
  const next = appearanceWithColorScheme(
    { name: "shellui", colorScheme: "system", mode: "dark", colors: { a: 1 } },
    "light"
  );
  expect(next).toEqual({
    name: "shellui",
    colorScheme: "light",
    mode: "light",
    colors: { a: 1 },
  });
});

describe("createChoiceGuard", () => {
  const dark = { colorScheme: "dark" };
  const system = { colorScheme: "system" };

  it("follows the shell when nothing was chosen in the app", () => {
    expect(createChoiceGuard().isOutdated(system)).toBe(false);
  });

  it("ignores the previous setting until the shell confirms the choice", () => {
    const guard = createChoiceGuard();
    guard.expect("dark");
    expect(guard.isOutdated(system)).toBe(true);
    expect(guard.isOutdated(dark)).toBe(false);
    expect(guard.isOutdated(system)).toBe(false);
  });

  it("follows the shell again when it never confirms", () => {
    let time = 0;
    const guard = createChoiceGuard(2000, () => time);
    guard.expect("dark");
    time = 1999;
    expect(guard.isOutdated(system)).toBe(true);
    time = 2000;
    expect(guard.isOutdated(system)).toBe(false);
  });
});
