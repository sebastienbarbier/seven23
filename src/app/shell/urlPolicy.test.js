import { isAllowedServerUrl, isSameOriginMessage } from "./urlPolicy";

test("https servers are allowed and script URLs are not", () => {
  expect(isAllowedServerUrl("https://api.seven23.io")).toBe(true);
  expect(isAllowedServerUrl("http://localhost:8000")).toBe(true);
  expect(isAllowedServerUrl("http://127.0.0.1:8000/api")).toBe(true);
  expect(isAllowedServerUrl("http://evil.example")).toBe(false);
  expect(isAllowedServerUrl("javascript:alert(1)")).toBe(false);
  expect(isAllowedServerUrl("https://user:pass@api.seven23.io")).toBe(false);
});

test("host messages must come from this origin", () => {
  expect(
    isSameOriginMessage(
      { origin: "https://app.seven23.io" },
      "https://app.seven23.io"
    )
  ).toBe(true);
  expect(
    isSameOriginMessage(
      { origin: "https://evil.example" },
      "https://app.seven23.io"
    )
  ).toBe(false);
  expect(isSameOriginMessage(null, "https://app.seven23.io")).toBe(false);
});
