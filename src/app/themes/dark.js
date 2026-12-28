import {
  blue,
  blueGrey,
  brown,
  cyan,
  deepOrange,
  green,
  grey,
  indigo,
  orange,
  pink,
  red,
} from "@mui/material/colors";
import { mixColors } from "../utils/mixColors";

const darktheme = {
  palette: {
    mode: "dark",
    primary: blue,
    // Replaced for each section by darkSurfaces.
    background: {
      default: "#131316",
      paper: "#212227",
    },
    transparent: {
      default: "rgba(19, 19, 22, 0%)",
      paper: "rgba(33, 34, 39, 0%)",
    },
    text: {
      primary: "#f2f1ee",
      secondary: "#adafb5",
    },
    numbers: {
      red: "#ff8a80",
      blue: "#6cb8ff",
      green: "#7bdc93",
      yellow: "#ffc266",
    },
    brand: {
      nomadlist: "rgb(255, 71, 66)",
    },
    cardheader: "rgba(255, 255, 255, 0.12)",
    animated: {
      paper: grey[500],
    },
    // Define color per category in theme to adjust constrast
    default: {
      primary: blue,
      main: blue[800],
      text: blue[300],
    },
    dashboard: {
      primary: blue,
      main: blue[800],
      text: blue[300],
    },
    transactions: {
      primary: cyan,
      main: cyan[800],
      text: cyan[300],
    },
    categories: {
      primary: green,
      main: green[800],
      text: green[300],
    },
    changes: {
      primary: orange,
      main: "#cf3f12",
      text: deepOrange[200],
      tint: 0.025,
    },
    report: {
      primary: indigo,
      main: indigo[500],
      text: indigo[200],
    },
    settings: {
      primary: blueGrey,
      main: blueGrey[600],
      text: blueGrey[200],
    },
    search: {
      primary: pink,
      main: pink[700],
      text: pink[200],
      tint: 0.025,
    },
    convertor: {
      primary: brown,
      main: brown[500],
      text: brown[200],
      tint: 0.025,
    },
    nomadlist: {
      primary: red,
      main: "#c62828",
      text: red[200],
      tint: 0.025,
    },
  },
};

// Three layers, each one lighter than the one behind it, so cards stand out from the
// page. All of them carry a little of the color of the section.
const PAGE = "#131316";
const PAPER = "#212227";
const FRAME = "#101013";

// Warm colors turn brown when they are mixed with grey, so they get less (tint).
function darkSurfaces({ main, tint = 0.08 }) {
  return {
    frame: mixColors(main, FRAME, 0.34),
    page: mixColors(main, PAGE, tint * 0.75),
    paper: mixColors(main, PAPER, tint),
  };
}

export { darkSurfaces, darktheme };
