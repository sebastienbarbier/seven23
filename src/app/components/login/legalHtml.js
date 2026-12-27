import DOMPurify from "dompurify";

export const LEGAL_SANITIZE_CONFIG = {
  ALLOWED_TAGS: [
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
  ],
  ALLOWED_ATTR: ["href"],
};

function resolvePurify() {
  if (DOMPurify && typeof DOMPurify.sanitize === "function") {
    return DOMPurify;
  }
  if (
    typeof DOMPurify === "function" &&
    typeof window !== "undefined" &&
    window.document
  ) {
    return DOMPurify(window);
  }
  return null;
}

/**
 * Server terms are HTML from the hosting instance.
 * DOMPurify runs in the browser. With no document, nothing is rendered.
 */
export function sanitizeLegalHtml(html) {
  const source = typeof html === "string" ? html : "";
  const purify = resolvePurify();
  if (!purify) {
    return "";
  }
  return purify.sanitize(source, LEGAL_SANITIZE_CONFIG);
}
