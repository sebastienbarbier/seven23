import { mixColors } from "./mixColors";

describe("mixColors", () => {
  it("returns the base or the color at both ends", () => {
    expect(mixColors("#1565c0", "#131316", 0)).toBe("#131316");
    expect(mixColors("#1565c0", "#131316", 1)).toBe("#1565c0");
  });

  it("mixes in between and keeps two digits per channel", () => {
    expect(mixColors("#ffffff", "#000000", 0.5)).toBe("#808080");
    expect(mixColors("#0a0000", "#000000", 0.5)).toBe("#050000");
  });
});
