import { useEffect } from "react";
import { useDispatch } from "react-redux";

import UserActions from "../actions/UserActions";
import { ensureShell, subscribeShellTheme } from "./session";
import { resolvedColorMode } from "./theme";

function prefersDark() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

/**
 * Keep Seven23's light/dark theme aligned with the Shellui host.
 * System follows the device preference, the same way the host does.
 */
export default function ShellThemeSync() {
  const dispatch = useDispatch();

  useEffect(() => {
    let stop = function () {};
    let media = null;
    let onMedia = null;
    let cancelled = false;

    const apply = (appearance) => {
      const mode = resolvedColorMode(appearance, prefersDark());
      if (mode) {
        dispatch(UserActions.setTheme(mode, { fromShell: true }));
      }
      if (media && onMedia) {
        if (media.removeEventListener) {
          media.removeEventListener("change", onMedia);
        } else if (media.removeListener) {
          media.removeListener(onMedia);
        }
        media = null;
        onMedia = null;
      }
      if (
        appearance &&
        appearance.colorScheme === "system" &&
        window.matchMedia
      ) {
        media = window.matchMedia("(prefers-color-scheme: dark)");
        onMedia = () => {
          dispatch(
            UserActions.setTheme(media.matches ? "dark" : "light", {
              fromShell: true,
            })
          );
        };
        if (media.addEventListener) {
          media.addEventListener("change", onMedia);
        } else if (media.addListener) {
          media.addListener(onMedia);
        }
      }
    };

    ensureShell().then((embedded) => {
      if (cancelled || !embedded) {
        return;
      }
      stop = subscribeShellTheme(apply);
    });

    return () => {
      cancelled = true;
      stop();
      if (media && onMedia) {
        if (media.removeEventListener) {
          media.removeEventListener("change", onMedia);
        } else if (media.removeListener) {
          media.removeListener(onMedia);
        }
      }
    };
  }, [dispatch]);

  return null;
}
