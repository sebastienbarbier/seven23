import * as Sentry from "@sentry/browser";
import React from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import { PersistGate } from "redux-persist/integration/react";

import { StyledEngineProvider } from "@mui/material/styles";
import { LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterMoment } from "@mui/x-date-pickers/AdapterMoment";

import axios from "axios";

import ServerActions from "./actions/ServerActions";
import { Main } from "./main";
import { installMainAuth } from "./shell/session";
import { persistor, store } from "./store";

installMainAuth(axios);

// Inject SCSS, @import other dependancies
import "../www/styles/index.scss";

import package_json from "../../package.json";
const VERSION = package_json.version;

// Integrate SENTRY to catch and report errors
if (process.env.SENTRY_DSN && process.env.BUILD_DATE != undefined) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    release: `seven23@${VERSION}-build.${process.env.GIT_COMMIT}`,
    beforeSend(event) {
      if (event.request) {
        delete event.request.headers;
        delete event.request.data;
        delete event.request.cookies;
      }
      if (event.breadcrumbs) {
        event.breadcrumbs = event.breadcrumbs.filter(
          (crumb) => crumb.category !== "console"
        );
      }
      return event;
    },
  });
}

if (process.env.NODE_ENV == "development") {
  document.title = "Seven23 - localhost";
} else if (process.env.IS_DEVELOP) {
  document.title = "Seven23 - next";
}

if (process.env.BUILD_DATE != undefined) {
  console.log(`seven23@${VERSION}-build.${process.env.GIT_COMMIT}`);
  console.log(`Build date: ${process.env.BUILD_DATE}`);
} else {
  console.log(`seven23@${VERSION}-dev`);
}

// Cutsom event on resize using requestAnimationFrame
// https://developer.mozilla.org/en-US/docs/Web/Events/resize
(function () {
  var throttle = function (type, name, obj) {
    obj = obj || window;
    var running = false;
    var func = function () {
      if (running) {
        return;
      }
      running = true;
      requestAnimationFrame(function () {
        obj.dispatchEvent(new CustomEvent(name));
        running = false;
      });
    };
    obj.addEventListener(type, func);
  };

  throttle("resize", "optimizedResize");
})();

const container = document.getElementById("app");
const root = createRoot(container);

// Set background for html and body to black so when iPhone
// rotate we don't see primary color. Looks better.
const timer = setTimeout(() => {
  document.documentElement.style.setProperty(
    "--html-background-color",
    "black"
  );
}, 1000);

// If for some reason app crash, we change background to white.
window.onerror = function (err) {
  clearTimeout(timer);
  document.documentElement.style.setProperty(
    "--html-background-color",
    "var(--primary-color)"
  );
};

root.render(
  <React.StrictMode>
    <Provider store={store}>
      <PersistGate
        loading={null}
        persistor={persistor}
        onBeforeLift={() => store.dispatch(ServerActions.followHost())}
      >
        <StyledEngineProvider injectFirst>
          <LocalizationProvider dateAdapter={AdapterMoment}>
            <Main />
          </LocalizationProvider>
        </StyledEngineProvider>
      </PersistGate>
    </Provider>
  </React.StrictMode>
);

if (window.Cypress) {
  window.appStore = store;
}
