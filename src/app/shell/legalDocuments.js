export const SEVEN23_PRIVACY_URL = "https://seven23.io/privacy/";
export const SEVEN23_TERMS_URL = "https://seven23.io/terms/";
export const SEVEN23_LEGAL_URL = "https://seven23.io/legals/";

export const LEGAL_KINDS = ["privacy", "terms", "legal"];

export function legalLinks() {
  return [
    {
      id: "privacy",
      label: "Privacy Policy",
      href: SEVEN23_PRIVACY_URL,
    },
    {
      id: "terms",
      label: "Terms",
      href: SEVEN23_TERMS_URL,
    },
    {
      id: "legal",
      label: "Legal",
      href: SEVEN23_LEGAL_URL,
    },
  ];
}

export function isLegalKind(kind) {
  return LEGAL_KINDS.indexOf(kind) !== -1;
}
