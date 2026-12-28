# Theme and colors

Seven23 has a light and a dark theme. The app follows the Shellui appearance setting (light, dark, or system), and people can switch it with the button of the side bar on a computer, or in **Settings > Theme**.

## Files

| File | Content |
| --- | --- |
| `src/app/themes/light.js` | Colors of the light theme |
| `src/app/themes/dark.js` | Colors of the dark theme, and `darkSurfaces` |
| `src/app/theme.js` | Picks the theme and the section, and sets the CSS variables |

## Sections

Each section has its own color: blue for the dashboard, cyan for transactions, green for categories, orange for changes, and so on. A section has these keys:

| Key | Use |
| --- | --- |
| `primary` | Material UI color, with its shades |
| `main` | Bars and filled buttons, with white text on top |
| `text` | Colored text on a card |
| `tint` | Dark theme only. How much of the color goes into the page and the cards. The default is `0.08`. Warm colors use less, because they turn brown when mixed with grey |

Do not use `main` for text: in the dark theme it is too close to the background.

## Surfaces

The app has three layers. Use these CSS variables instead of a fixed color:

| Variable | Layer |
| --- | --- |
| `--frame-color` | Around the app, and the bar at the top on a phone |
| `--content-color` | The page behind the cards |
| `--paper-color` | Cards, panels, and forms |

In the light theme, the frame is the section color and the page is the paper color with a light veil of the section color. In the dark theme, `darkSurfaces` computes the three layers from the section color, and each card is lighter than the page behind it.

Other useful variables are `--primary-color` (same as `main`), `--primary-text-color` (same as `text`), `--text-color`, `--divider-color`, and `--number-red-color`, `--number-green-color`, `--number-blue-color`, `--number-yellow-color` for amounts.

## Switching

`useThemeSwitch` gives the current theme and a click handler. The handler uses `themeReveal`, which opens the new theme in a circle from the clicked element with the View Transitions API. The colors change at once when the browser does not have it, or when the user asked for less motion.

Charts drawn with d3 are not redrawn when the theme changes. Give them CSS variables, or add the computed color to the dependencies of `useD3`.

## Changing a color

1. Edit `light.js` or `dark.js`.
2. Run `npx jest src/app/themes`. The test fails if a text of the dark theme has a contrast below 4.5 to 1.
3. Look at every section on a computer and on a phone, in both themes.
