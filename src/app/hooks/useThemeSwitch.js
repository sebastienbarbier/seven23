import { flushSync } from "react-dom";
import { useDispatch, useSelector } from "react-redux";

import UserActions from "../actions/UserActions";
import { themeReveal } from "../utils/themeReveal";

/**
 * Current theme, and a click handler that switches between light and dark.
 * onSwitch runs with the change, for example to close the menu it came from.
 */
export function useThemeSwitch(onSwitch) {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.app.theme);

  const switchTheme = (event) =>
    themeReveal(event, () =>
      // The new colors must be on the page before the circle opens.
      flushSync(() => {
        dispatch(UserActions.setTheme(theme === "dark" ? "light" : "dark"));
        onSwitch?.();
      })
    );

  return { theme, switchTheme };
}
