import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import SvgIcon from "@mui/material/SvgIcon";

import { useThemeSwitch } from "../../hooks/useThemeSwitch";

// Same icons as on seven23.io
const SUN =
  "M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z";
const MOON =
  "M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z";

/** Like "Hide" and "Show", the row names what a click does. */
export default function ThemeMenuItem({ onSwitch }) {
  const { theme, switchTheme } = useThemeSwitch(onSwitch);
  const isDark = theme === "dark";

  return (
    <ListItemButton className="themeMenuItem" onClick={switchTheme}>
      <ListItemIcon>
        <SvgIcon
          sx={{
            fill: "none",
            stroke: "currentColor",
            strokeWidth: 2,
            strokeLinecap: "round",
            strokeLinejoin: "round",
          }}
        >
          <path d={isDark ? SUN : MOON} />
        </SvgIcon>
      </ListItemIcon>
      <ListItemText primary={isDark ? "Light theme" : "Dark theme"} />
    </ListItemButton>
  );
}
