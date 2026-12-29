import axios from "axios";

import {
  API_DEFAULT_URL,
  SERVER_ADD,
  SERVER_CONNECT,
  SERVER_CONNECTING,
  SERVER_CONNECT_FAIL,
  SERVER_ERROR,
  SERVER_INIT,
  SERVER_REMOVE,
  SERVER_SELECT,
  SERVER_SYNC,
  SERVER_SYNCED,
  SERVER_UNDER_MAINTENANCE,
  SNACKBAR,
  USER_LOGOUT,
} from "../constants";

import AccountsActions from "./AccountsActions";
import CategoriesActions from "./CategoryActions";
import ChangesActions from "./ChangeActions";
import CurrenciesActions from "./CurrenciesActions";
import TransactionsActions from "./TransactionActions";
import UserActions from "./UserActions";
import { resolveShellui } from "../shell/config";
import { hostServerUrl, publishServerUrl } from "../shell/hostServer";
import { confirmServerLink, requestServerSwitch } from "../shell/serverSwitch";
import { createSingleRun } from "../utils/singleRun";
import { normalizeServerUrl } from "../utils/url";

// Shared server process between init and connect.
const processData = (server, url = API_DEFAULT_URL) => {
  server.url = normalizeServerUrl(url);
  server.name = server.url
    .replace("http://", "")
    .replace("https://", "")
    .split(/[/?#]/)[0];

  if (server.name === "api.seven23.io") {
    server.isOfficial = true;
    server.name = "Seven23.io";
  } else {
    server.isOfficial = false;
  }
  server.shellui = resolveShellui(server.shellui);
  publishServerUrl(server.url);
  return server;
};

let timer;
const singleSync = createSingleRun();
const ServerActions = {
  connect: (url = API_DEFAULT_URL) => {
    return (dispatch, getState) => {
      url = normalizeServerUrl(url);

      const hostUrl = hostServerUrl();
      if (hostUrl && url !== hostUrl) {
        return requestServerSwitch(url).catch((exception) => {
          dispatch({
            type: SNACKBAR,
            snackbar: { message: exception.message },
          });
          throw exception;
        });
      }

      // Default default url in axios
      axios.defaults.baseURL = url;

      dispatch({
        type: SERVER_CONNECTING,
        url,
      });

      return axios({
        url: "/api/init",
        method: "get",
        headers: getState().user?.token
          ? {
              Authorization: "Bearer " + getState().user.token,
            }
          : {},
      })
        .then((response) => {
          const server = processData(response.data, url);
          dispatch({
            type: SERVER_CONNECT,
            server,
          });
          return Promise.resolve(server);
        })
        .catch(function (ex) {
          dispatch({
            type: SERVER_CONNECT_FAIL,
            server: getState().server,
          });
          throw new Error(ex);
        });
    };
  },

  /** The host page decides the server. Follow it before anything connects. */
  followHost: () => {
    return (dispatch, getState) => {
      const url = hostServerUrl();
      if (url && url !== normalizeServerUrl(getState().server.url)) {
        dispatch({ type: SERVER_SELECT, url });
      }
    };
  },

  /** Connect to a server named in a link, once the user agrees. */
  connectFromLink: (link) => {
    return (dispatch, getState) => {
      const url = normalizeServerUrl(link);
      if (!confirmServerLink(url, getState().server.url)) {
        return Promise.resolve();
      }
      return dispatch(ServerActions.connect(url)).catch(() => {});
    };
  },

  init: () => {
    return (dispatch, getState) => {
      const url = normalizeServerUrl(getState().server.url);

      // Default default url in axios
      axios.defaults.baseURL = url;

      dispatch({
        type: SERVER_CONNECTING,
        url,
      });
      return axios({
        url: "/api/init",
        method: "get",
        headers: getState().user?.token
          ? {
              Authorization: "Bearer " + getState().user.token,
            }
          : {},
      })
        .then((response) => {
          const server = processData(response.data, url);
          dispatch({
            type: SERVER_INIT,
            server,
          });
          return Promise.resolve(server);
        })
        .catch(function (ex) {
          // throw new Error(ex);
          dispatch({
            type: SERVER_CONNECT_FAIL,
            server: getState().server,
          });
        });
    };
  },

  sync: (force = false) => {
    return (dispatch, getState) => {
      // Without a token, as when offline, changes wait on the device.
      const canSync = getState().server.isLogged && getState().user.token;
      if (!force && !canSync) {
        return dispatch(AccountsActions.refreshAccount());
      }
      return singleSync({
        task: () => dispatch(ServerActions.runSync(force)),
        isRunning: () => getState().state.isSyncing,
        insist: force,
      });
    };
  },

  /** Use `sync`, which never runs two at once. Resolves with `false` on failure. */
  runSync: (force) => {
    return (dispatch, getState) => {
      dispatch({
        type: SERVER_SYNC,
      });
      return dispatch(AccountsActions.sync())
        .then(() => {
          return Promise.all([
            dispatch(ServerActions.init()),
            dispatch(UserActions.fetchProfile()),
            dispatch(CurrenciesActions.sync()),
            dispatch(CategoriesActions.sync()),
          ]);
        })
        .then(() => {
          return dispatch(ChangesActions.sync());
        })
        .then(() => {
          return dispatch(TransactionsActions.sync());
        })
        .then(() => {
          const result = dispatch({
            type: SERVER_SYNCED,
          });
          // Nomads is another service: never wait for it, nor fail with it.
          dispatch(UserActions.refreshNomadlist()).catch(() => {});
          return result;
        })
        .catch((exception) => {
          if (getState().state.isLogging) {
            dispatch({
              type: USER_LOGOUT,
            });
          } else {
            console.error(exception);
            dispatch({
              type: SERVER_ERROR,
            });
            // The first load is forced, and its caller shows the failure.
            if (!force) {
              dispatch({
                type: SNACKBAR,
                snackbar: {
                  message: "Server sync just failed. Please try again later.",
                },
              });
            }
          }
          return false;
        });
    };
  },

  maintenance: () => {
    return (dispatch, getState) => {
      if (!timer) {
        timer = setTimeout(() => {
          clearTimeout(timer);
        }, 4000);
        dispatch({
          type: SERVER_UNDER_MAINTENANCE,
        });
        dispatch({
          type: SNACKBAR,
          snackbar: {
            message:
              "Sorry, server is currently under maintenance. Please try again later.",
          },
        });
      }
      return Promise.resolve();
    };
  },
  add: (url) => {
    return {
      type: SERVER_ADD,
      url: normalizeServerUrl(url),
    };
  },
  remove: (url) => {
    return (dispatch, getState) => {
      dispatch({
        type: SERVER_REMOVE,
        url,
      });
      dispatch(ServerActions.connect(getState().server.url)).catch(() => {});
    };
  },
  error: (exception) => {
    return (dispatch, getState) => {
      if (!timer) {
        timer = setTimeout(() => {
          clearTimeout(timer);
        }, 4000);

        dispatch({
          type: SERVER_ERROR,
          status: exception ? exception.status : "",
          message: exception ? exception.statusText : "",
        });

        if (!exception) {
          dispatch({
            type: SNACKBAR,
            snackbar: {
              message: "Server is not responding, please try again later.",
            },
          });
        } else {
          dispatch({
            type: SNACKBAR,
            snackbar: {
              message: "An unexpected error occured, please try again later.",
            },
          });
        }
      }
      return Promise.resolve();
    };
  },
};

export default ServerActions;
