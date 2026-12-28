import { darkSurfaces, darktheme } from "./dark";

const SECTIONS = [
  "default",
  "dashboard",
  "transactions",
  "categories",
  "changes",
  "report",
  "settings",
  "search",
  "convertor",
  "nomadlist",
];

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe("dark theme", () => {
  it.each(SECTIONS)("keeps %s readable", (name) => {
    const section = darktheme.palette[name];
    const { page, paper } = darkSurfaces(section);

    // Cards are lighter than the page behind them.
    expect(luminance(paper)).toBeGreaterThan(luminance(page));

    // White labels on bars and buttons, colored text and amounts on cards.
    expect(contrast("#ffffff", section.main)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(section.text, paper)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(darktheme.palette.text.secondary, paper)
    ).toBeGreaterThanOrEqual(4.5);
    Object.values(darktheme.palette.numbers).forEach((color) =>
      expect(contrast(color, paper)).toBeGreaterThanOrEqual(4.5)
    );
  });
});
