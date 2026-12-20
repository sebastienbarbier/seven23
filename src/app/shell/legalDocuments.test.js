import {
  LEGAL_SANITIZE_CONFIG,
  sanitizeLegalHtml,
} from "../components/login/legalHtml";
import {
  SEVEN23_LEGAL_URL,
  SEVEN23_PRIVACY_URL,
  SEVEN23_TERMS_URL,
  isLegalKind,
  legalLinks,
} from "./legalDocuments";

test("privacy, terms, and legal each have a stable public page", () => {
  const links = legalLinks();
  expect(links.map((link) => link.id)).toEqual(["privacy", "terms", "legal"]);
  expect(links.map((link) => link.href)).toEqual([
    SEVEN23_PRIVACY_URL,
    SEVEN23_TERMS_URL,
    SEVEN23_LEGAL_URL,
  ]);
  expect(
    links.every((link) => link.href.startsWith("https://seven23.io/"))
  ).toBe(true);
  expect(isLegalKind("privacy")).toBe(true);
  expect(isLegalKind("cookies")).toBe(false);
});

test("DOMPurify is used when the browser build or a document is available", () => {
  jest.isolateModules(() => {
    jest.doMock("dompurify", () => ({
      sanitize(html, config) {
        expect(config.ALLOWED_ATTR).toEqual(["href"]);
        return html;
      },
    }));
    const { sanitizeLegalHtml } = require("../components/login/legalHtml");
    expect(sanitizeLegalHtml("<p>Hi</p>")).toBe("<p>Hi</p>");
    expect(sanitizeLegalHtml(null)).toBe("");
  });

  jest.isolateModules(() => {
    jest.doMock("dompurify", () => (win) => {
      expect(win.document).toBeTruthy();
      return { sanitize: () => "from-window" };
    });
    global.window = { document: {} };
    const { sanitizeLegalHtml } = require("../components/login/legalHtml");
    expect(sanitizeLegalHtml("<p>Hi</p>")).toBe("from-window");
    delete global.window;
  });
});

test("server terms HTML is not rendered without a document", () => {
  const clean = sanitizeLegalHtml(
    '<h2>Terms</h2><p>Read <a href="https://seven23.io/terms/">terms</a>.</p><script>alert(1)</script>'
  );
  expect(clean).toBe("");
  expect(sanitizeLegalHtml(null)).toBe("");
});

test("the legal allowlist keeps text and links, not scripts or images", () => {
  expect(LEGAL_SANITIZE_CONFIG.ALLOWED_TAGS).toEqual([
    "p",
    "br",
    "strong",
    "em",
    "ul",
    "ol",
    "li",
    "a",
    "h1",
    "h2",
    "h3",
  ]);
  expect(LEGAL_SANITIZE_CONFIG.ALLOWED_ATTR).toEqual(["href"]);
  expect(LEGAL_SANITIZE_CONFIG.ALLOWED_TAGS).not.toContain("script");
  expect(LEGAL_SANITIZE_CONFIG.ALLOWED_TAGS).not.toContain("img");
});
