import IconButton from "@mui/material/IconButton";
import SvgIcon from "@mui/material/SvgIcon";

import { useThemeSwitch } from "../hooks/useThemeSwitch";

// Same icons as on seven23.io
const SUN =
  "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z";
const MOON =
  "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z";

export default function ThemeButton() {
  const { theme, switchTheme } = useThemeSwitch();
  const isDark = theme === "dark";
  const label = isDark
    ? "Switch to the light theme"
    : "Switch to the dark theme";

  return (
    <IconButton
      className="themeButton"
      aria-label={label}
      title={label}
      onClick={switchTheme}
    >
      <SvgIcon
        sx={{
          fontSize: 22,
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 2,
          strokeLinecap: "round",
          strokeLinejoin: "round",
        }}
      >
        <path d={isDark ? MOON : SUN} />
      </SvgIcon>
    </IconButton>
  );
}
