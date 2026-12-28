/**
 * Mix two #rrggbb colors. An amount of 0 returns the base, 1 returns the color.
 */
function mixColors(color, base, amount) {
  const channel = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(channel(color, i) * amount + channel(base, i) * (1 - amount))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

export { mixColors };
