import { flushSync } from "react-dom";
import { useDispatch, useSelector } from "react-redux";

import UserActions from "../actions/UserActions";
import { themeReveal } from "../utils/themeReveal";

/** Current theme, and a click handler that switches between light and dark. */
export function useThemeSwitch() {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.app.theme);

  const switchTheme = (event) =>
    themeReveal(event, () =>
      // The new colors must be on the page before the circle opens.
      flushSync(() =>
        dispatch(UserActions.setTheme(theme === "dark" ? "light" : "dark"))
      )
    );

  return { theme, switchTheme };
}
