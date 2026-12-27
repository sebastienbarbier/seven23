import { appearanceWithColorScheme, resolvedColorMode } from "./theme";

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
