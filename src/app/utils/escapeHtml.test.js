import { escapeHtml } from "./escapeHtml";

test("markup in a currency sign is escaped", () => {
  expect(escapeHtml("<img src=x onerror=alert(1)>")).toBe(
    "&lt;img src=x onerror=alert(1)&gt;"
  );
  expect(escapeHtml("a&b")).toBe("a&amp;b");
});
