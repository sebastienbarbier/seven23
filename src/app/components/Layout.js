/**
 * In this file, we create a React component
 * which incorporates components provided by Material-UI.
 */
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Outlet,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { SERVER_LOAD, SERVER_LOADED, SHELL_SESSION_ENDED } from "../constants";

import axios from "axios";
import moment from "moment";

import encryption from "../encryption";

import Box from "@mui/material/Box";

import AppActions from "../actions/AppActions";
import ServerActions from "../actions/ServerActions";
import UserActions from "../actions/UserActions";
import SignInDialog from "./login/SignInDialog";
import SignedOutScreen from "./login/SignedOutScreen";
import { adoptLoginNotice } from "../shell/loginBridge";
import { onFirstShellToken } from "../shell/session";
import { needsSignIn, onSessionEnd } from "../shell/signedOut";
import { SIGN_IN_PATH } from "../shell/signInRoute";
import TransactionActions from "../actions/TransactionActions";
import useRouteTitle from "../hooks/useRouteTitle";

// Component for router
import Navigation from "./Navigation";

import SnackbarsManager from "./snackbars/SnackbarsManager";

import MobileTopBar from "./layout/MobileTopBar";
import ModalComponent from "./layout/ModalComponent";

import LauncherAnimation from "./launcher/LauncherAnimation";

import { isStandAlone } from "../utils/isStandAlone";
import { normalizeServerUrl } from "../utils/url";
import InstallApp from "./alerts/InstallApp";
import VaultGate from "./vault/VaultGate";

import "./Layout.scss";

const DURATION_ANIMATION = 400;

export default function Layout(props) {
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const path = useSelector((state) => state.app.url);
  const isLogged = useSelector((state) => state.server.isLogged);
  const titleObject = useRouteTitle();

  // hasAccount is used to define some basic behaviour if user need to create an account
  // Current selected account to show/hide some elements if account.isLocal
  const account = useSelector((state) => state.account);
  const mustSignIn = useSelector(needsSignIn);
  const hasAccount = useSelector(
    (state) =>
      state.accounts.remote.length + state.accounts.local.length >= 1 &&
      !needsSignIn(state)
  );

  useEffect(() => {
    return onSessionEnd(() => dispatch({ type: SHELL_SESSION_ENDED }));
  }, []);

  // An open form would stay over the sign-in screen.
  useEffect(() => {
    if (mustSignIn) {
      dispatch(AppActions.closeModal());
    }
  }, [mustSignIn]);

  //
  // Update Redux URL to adjust history and category color
  //
  useEffect(() => {
    dispatch(AppActions.navigate(location.pathname));
    if (titleObject.title) {
      dispatch(AppActions.setNavBar(titleObject.title, titleObject.back));
    }
    dispatch(AppActions.hideNavigation(false));
  }, [location]);

  // Redirect
  const nbAccount = useSelector(
    (state) => state.accounts.remote.length + state.accounts.local.length
  );

  // Set server on start
  const [queryParameters] = useSearchParams();

  useEffect(() => {
    // Redirect on load based on redux stored path, except creation phase
    if (
      nbAccount >= 1 &&
      !window.location.pathname.startsWith("/reset") &&
      !window.location.pathname.startsWith("/logout")
    ) {
      navigate(path);
    }
    // Stop listening once a session is in: a late message must not sign the
    // user back in after a logout.
    const stopWaiting = onFirstShellToken(() => {
      dispatch(UserActions.restoreSession());
    });
    dispatch(UserActions.restoreSession()).then((session) => {
      if (session) {
        stopWaiting();
      }
    });
    let ignoreNotice = false;
    adoptLoginNotice().then((notice) => {
      if (ignoreNotice || !notice) {
        return;
      }
      if (mustSignIn) {
        // The sign-in screen is already there and shows the notice.
        return;
      }
      if (nbAccount >= 1) {
        dispatch(
          AppActions.openModal(
            <SignInDialog onClose={() => dispatch(AppActions.closeModal())} />
          )
        );
        return;
      }
      navigate(SIGN_IN_PATH);
    });

    if (queryParameters.get("server")) {
      if (!isLogged) {
        dispatch(ServerActions.connectFromLink(queryParameters.get("server")));
      }
    }
    return () => {
      ignoreNotice = true;
      stopWaiting();
    };
  }, []);

  useEffect(() => {
    const openSignIn = () => {
      dispatch(
        AppActions.openModal(
          <SignInDialog onClose={() => dispatch(AppActions.closeModal())} />
        )
      );
    };
    window.addEventListener("seven23-sign-in", openSignIn);
    return () => window.removeEventListener("seven23-sign-in", openSignIn);
  }, [dispatch]);

  // Store path in redux to reload last loaded page
  useEffect(() => {
    dispatch(AppActions.navigate(location.pathname));

    if (location.pathname == "/") {
      setShowAppModal(true);
    } else {
      setShowAppModal(false);
    }
  }, [location.pathname]);

  // TODO: Remove ? Looks like a bad fix.
  const transactions = useSelector((state) => state.transactions);

  useEffect(() => {
    // REFRESH transaction if needed
    if (transactions === null && account) {
      dispatch({
        type: SERVER_LOAD,
      });
      dispatch(TransactionActions.refresh()).then(() => {
        dispatch({
          type: SERVER_LOADED,
        });
      });
    }
  }, []);

  //
  // Handle cipher   update for security
  //
  const cipher = useSelector((state) => (state.user ? state.user.cipher : ""));
  useEffect(() => {
    if (cipher) {
      encryption.key(cipher);
    }
  }, [cipher]);

  //
  // Handle Axios configuration and listenners
  //
  const baseURL = useSelector((state) =>
    state.server ? normalizeServerUrl(state.server.url) : ""
  );

  axios.defaults.baseURL = baseURL;
  axios.defaults.timeout = 50000; // Default timeout for every request
  axios.interceptors.response.use(
    (response) => response,
    (error) => {
      if (error && error.response && error.response.status === 503) {
        dispatch(ServerActions.maintenance());
      }
      return Promise.reject(error);
    }
  );

  useEffect(() => {
    // On every url update from redux, we update axios default baseURL
    axios.defaults.baseURL = baseURL;
  }, [baseURL]);

  //
  // Deal with VISIBILITY events to show WElcome back and update if needed
  //
  const lastSync = useSelector((state) => state.server.last_sync);
  const lastSeen = useSelector((state) => state.app.last_seen);
  const autoSync = useSelector((state) =>
    Boolean(
      state &&
      state.user &&
      state.user.profile &&
      state.user.profile.profile &&
      state.user.profile.profile.auto_sync
    )
  );

  // Without a session yet, a sync would fail. The first load brings the data.
  const hasSession = useSelector((state) => Boolean(state.user.token));
  const hasSessionRef = useRef(hasSession);
  hasSessionRef.current = hasSession;

  useEffect(() => {
    moment.updateLocale("en", {
      week: {
        dow: 1, // First day of week is Monday
      },
    });

    // Using Page visibility API
    // https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API
    var hidden, visibilityChange;
    if (typeof document.hidden !== "undefined") {
      // Opera 12.10 and Firefox 18 and later support
      hidden = "hidden";
      visibilityChange = "visibilitychange";
    } else if (typeof document.msHidden !== "undefined") {
      hidden = "msHidden";
      visibilityChange = "msvisibilitychange";
    } else if (typeof document.webkitHidden !== "undefined") {
      hidden = "webkitHidden";
      visibilityChange = "webkitvisibilitychange";
    }

    function handleVisibilityChange() {
      if (!document[hidden]) {
        const minutes = moment().diff(moment(lastSync), "minutes");
        if (hasSessionRef.current && autoSync && lastSync && minutes >= 60) {
          dispatch(ServerActions.sync());
        }
        const minutes_last_seen = moment().diff(moment(lastSeen), "minutes");
        if (minutes_last_seen > 60 * 24 * 2) {
          dispatch(AppActions.snackbar("Welcome back 👋"));
          dispatch(AppActions.lastSeen());
        } else if (minutes_last_seen >= 1) {
          dispatch(AppActions.lastSeen());
        }
      }
    }
    document.addEventListener(visibilityChange, handleVisibilityChange, false);
    handleVisibilityChange();

    return () => {
      document.removeEventListener(visibilityChange, handleVisibilityChange);
    };
  }, [lastSync, lastSeen]);

  //
  // Handle Launcher UI
  //
  const [isLauncherMode, setIsLauncherMode] = useState(!hasAccount);
  useEffect(() => {
    // If we go from no Account them account in launch mode, we delay the loading
    if (hasAccount == true && isLauncherMode == true) {
      setTimeout(() => {
        setIsLauncherMode(false);
      }, DURATION_ANIMATION + 100);
      // If we go from account to no account we go directly to launchMode
    } else if (hasAccount == false && isLauncherMode == false) {
      setIsLauncherMode(true);
    }
  }, [hasAccount]);

  const [showAppModal, setShowAppModal] = useState(false);

  return (
    <div
      id="appContainer"
      className={
        isLauncherMode
          ? hasAccount
            ? "launcherMode"
            : "beforeAnimation launcherMode"
          : ""
      }
    >
      {!mustSignIn && <VaultGate />}
      <div id="safeAreaInsetTop"></div>

      <div id="container_header" className="showMobile">
        {!mustSignIn && <MobileTopBar />}
      </div>

      <div id="container">
        <Navigation />

        {isLauncherMode && <LauncherAnimation />}

        {isLauncherMode && !isStandAlone && (
          <>
            <Box
              className={showAppModal && "show"}
              sx={{
                position: "absolute",
                bottom: 20,
                left: 40,
                maxWidth: "calc(100% - 500px)",
                opacity: 0,
                display: "flex",
                alignItems: "flex-end",
                transform: "translateY(10px)",
                transition: "opacity 200ms, transform 200ms",
                "&.show": {
                  opacity: 1,
                  transform: "translateY(0px)",
                  transition: "opacity 200ms 200ms, transform 200ms 200ms",
                },
              }}
            >
              <InstallApp onClose={() => setShowAppModal(false)} />
            </Box>
          </>
        )}

        <Box id="content">
          <main style={{ position: "relative", flexGrow: 1 }}>
            {mustSignIn ? <SignedOutScreen /> : <Outlet />}
            <SnackbarsManager />
          </main>
        </Box>
      </div>

      <ModalComponent />
    </div>
  );
}
