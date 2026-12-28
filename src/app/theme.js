import { createTheme } from "@mui/material/styles";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";

import { darkSurfaces, darktheme } from "./themes/dark";
import { lighttheme } from "./themes/light";

import { colorLuminance } from "./utils/colorLuminance";

const useTheme = () => {
  const theme = useSelector((state) =>
    state.user ? state.app.theme || "light" : "light"
  );
  const url = useSelector((state) =>
    state.app && state.app.url ? state.app.url : "/"
  );

  const [muiTheme, setMuiTheme] = useState(() => lighttheme);
  // Update colors based on theme or url
  useEffect(() => {
    const themeObject = createTheme({
      ...(theme === "dark" ? darktheme : lighttheme),
      components: {
        // MUI 9 reduced ListItemIcon minWidth from 56px to spacing(4.5)/36px.
        // Restore the previous Material Design list icon column width.
        MuiListItemIcon: {
          styleOverrides: {
            root: {
              minWidth: 56,
            },
          },
        },
        // Dark mode uses deep section colors (blueGrey 800 in settings) for bars
        // and filled buttons. As text on dark paper they are close to invisible,
        // so text buttons and focused fields use the light shade of that color.
        ...(theme === "dark" && {
          MuiButton: {
            styleOverrides: {
              root: ({ ownerState, theme }) =>
                ownerState.color === "primary" &&
                ownerState.variant !== "contained" && {
                  color: theme.palette.primary[200],
                  borderColor: theme.palette.primary[200],
                },
            },
          },
          MuiFormLabel: {
            styleOverrides: {
              root: ({ theme }) => ({
                "&.Mui-focused:not(.Mui-error)": {
                  color: theme.palette.primary[200],
                },
              }),
            },
          },
          MuiCheckbox: {
            styleOverrides: {
              root: ({ theme }) => ({
                "&.Mui-checked": { color: theme.palette.primary[200] },
              }),
            },
          },
          MuiRadio: {
            styleOverrides: {
              root: ({ theme }) => ({
                "&.Mui-checked": { color: theme.palette.primary[200] },
              }),
            },
          },
          MuiSwitch: {
            styleOverrides: {
              switchBase: ({ theme }) => ({
                "&.Mui-checked": { color: theme.palette.primary[200] },
                "&.Mui-checked + .MuiSwitch-track": {
                  backgroundColor: theme.palette.primary[300],
                },
              }),
            },
          },
        }),
        // Safari/iOS WebKit bug: outlined label notch fails to expand (especially
        // in flex/Stack layouts), so the floating label overlaps the border.
        // Upstream: https://github.com/mui/material-ui/issues/46891
        // Pending fix: https://github.com/mui/material-ui/pull/48566
        MuiOutlinedInput: {
          styleOverrides: {
            notchedOutline: {
              "& > legend": {
                transition: "none",
              },
            },
            root: ({ theme: muiTheme }) => ({
              "&.Mui-focused > .MuiOutlinedInput-notchedOutline > legend": {
                maxWidth: "none",
              },
              ...(theme === "dark" && {
                "&.Mui-focused:not(.Mui-error) > .MuiOutlinedInput-notchedOutline":
                  { borderColor: muiTheme.palette.primary[300] },
              }),
            }),
          },
        },
        MuiFormControl: {
          styleOverrides: {
            root: {
              "&:has(.MuiInputLabel-shrink) .MuiOutlinedInput-notchedOutline > legend":
                {
                  maxWidth: "none",
                },
            },
          },
        },
      },
    });

    // Default colors are the dashboard one
    let palette = themeObject.palette.dashboard;

    // Override each colors based on url
    if (url.startsWith("/dashboard")) {
      // Do nothing because default color is dashboard
    } else if (url.startsWith("/transactions")) {
      palette = themeObject.palette.transactions;
    } else if (url.startsWith("/categories")) {
      palette = themeObject.palette.categories;
    } else if (url.startsWith("/changes")) {
      palette = themeObject.palette.changes;
    } else if (url.startsWith("/report")) {
      palette = themeObject.palette.report;
    } else if (url.startsWith("/settings")) {
      palette = themeObject.palette.settings;
    } else if (url.startsWith("/search")) {
      palette = themeObject.palette.search;
    } else if (url.startsWith("/convertor")) {
      palette = themeObject.palette.convertor;
    } else if (url.startsWith("/nomads") || url.startsWith("/nomadlist")) {
      palette = themeObject.palette.nomadlist;
    } else {
      palette = themeObject.palette.default;
    }

    themeObject.palette.primary = palette.primary;
    themeObject.palette.primary.main = palette.main;

    // Light: the page is the paper with a veil of the section color, and the frame
    // is that color. Dark: a veil is not visible, so each layer has its own color.
    let frame = palette.main;
    let content = themeObject.palette.background.paper;
    if (theme === "dark") {
      const surfaces = darkSurfaces(palette);
      frame = surfaces.frame;
      content = surfaces.page;
      themeObject.palette.background.default = surfaces.page;
      themeObject.palette.background.paper = surfaces.paper;
      themeObject.palette.transparent.default = `${surfaces.page}00`;
      themeObject.palette.transparent.paper = `${surfaces.paper}00`;
    }

    setMuiTheme(themeObject);

    // Update safari header styling with primary main color
    const darkMainColor = colorLuminance(frame, -0.2);

    // Update meta theme-color for safar
    document
      .getElementsByName("theme-color")
      .forEach((tag) => (tag.content = `${darkMainColor}`));

    // Edit CSS variables to allow in CSS use
    const properties = {
      "--primary-color": themeObject.palette.primary.main,
      "--primary-color-background": darkMainColor,
      "--primary-text-color": palette.text,
      "--frame-color": frame,
      "--content-color": content,
      "--content-veil": theme === "dark" ? 0 : 0.07,
      "--chart-label-opacity": theme === "dark" ? 0.8 : 0.4,
      "--mobile-nav-veil": theme === "dark" ? "5%" : "12%",
      "--loading-color": themeObject.palette.divider,
      "--background-color": themeObject.palette.background.default,
      "--background-transparent": themeObject.palette.transparent.default,
      "--divider-color": themeObject.palette.divider,
      "--text-color": themeObject.palette.text.primary,
      "--text-secondary-color": themeObject.palette.text.secondary,
      "--paper-color": themeObject.palette.background.paper,
      "--paper-transparent": themeObject.palette.transparent.paper,
      "--cardheader-color": themeObject.palette.cardheader,
      "--number-green-color": themeObject.palette.numbers.green,
      "--number-red-color": themeObject.palette.numbers.red,
      "--number-blue-color": themeObject.palette.numbers.blue,
      "--number-yellow-color": themeObject.palette.numbers.yellow,
      "--animation-color": themeObject.palette.animated.paper,
    };

    Object.keys(properties).forEach((key) =>
      document.documentElement.style.setProperty(key, properties[key])
    );
  }, [theme, url]);

  return useMemo(() => createTheme(muiTheme), [muiTheme]);
};

export { useTheme };
