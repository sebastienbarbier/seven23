import {
  API_DEFAULT_URL,
  RESET,
  SERVER_ADD,
  SERVER_CONNECT,
  SERVER_CONNECTING,
  SERVER_CONNECT_FAIL,
  SERVER_INIT,
  SERVER_LAST_EDITED,
  SHELL_OTHER_USER,
  SHELL_SESSION_ENDED,
  SHELL_SIGNED_OUT,
  SERVER_REMOVE,
  SERVER_SELECT,
  SERVER_SYNCED,
  USER_LOGIN,
  USER_LOGOUT,
} from "../constants";

const generateName = (url) => {
  return url
    .replace("http://", "")
    .replace("https://", "")
    .replace("api.seven23.io", "Seven23.io")
    .split(/[/?#]/)[0]
    .split(/[:?#]/)[0];
};

const url = API_DEFAULT_URL;
const name = generateName(url);

const initialState = {
  url,
  name,
  servers: [
    {
      name: generateName(url),
      url: API_DEFAULT_URL,
      isOfficial: true,
    },
  ],
  isLogged: false,
  userIsBack: false,
  isConnected: false,
};

function server(state = initialState, action) {
  switch (action.type) {
    case SERVER_CONNECT:
      return Object.assign({}, initialState, state, action.server, {
        userIsBack: state.userIsBack,
        isConnected: true,
      });
    case SERVER_CONNECTING:
      return Object.assign({}, initialState, state, {
        name: generateName(action.url ? action.url : state.url),
        url: action.url,
        terms_and_conditions: null,
        allow_account_creation: null,
        isOfficial: null,
      });
    case SERVER_CONNECT_FAIL:
      return Object.assign({}, initialState, state, action, {
        userIsBack: state.userIsBack,
        terms_and_conditions: null,
        allow_account_creation: null,
        isOfficial: null,
        isConnected: false,
      });
    case SERVER_INIT:
      return Object.assign({}, initialState, state, {
        terms_and_conditions: action.server.terms_and_conditions,
        allow_account_creation: action.server.allow_account_creation,
        isOfficial: action.server.isOfficial,
        isConnected: true,
      });
    case SERVER_SYNCED: {
      const last_sync = new Date().toISOString();
      return Object.assign({}, state, {
        last_sync: last_sync,
        last_edited: state.last_edited_tmp,
      });
    }
    case SERVER_ADD: {
      return Object.assign({}, state, {
        servers: [
          ...state.servers,
          {
            name: generateName(action.url),
            url: action.url,
          },
        ],
      });
    }
    case SERVER_SELECT:
      return Object.assign({}, state, {
        name: generateName(action.url),
        url: action.url,
        shellui: null,
        isOfficial: null,
        isConnected: false,
        servers: state.servers.some((s) => s.url == action.url)
          ? state.servers
          : [
              ...state.servers,
              { name: generateName(action.url), url: action.url },
            ],
      });
    case SERVER_REMOVE: {
      const needToSwitch = state.url == action.url;
      return Object.assign({}, state, {
        name: !needToSwitch
          ? state.name
          : state.servers.find((s) => s.isOfficial).name,
        url: !needToSwitch
          ? state.url
          : state.servers.find((s) => s.isOfficial).url,
        servers: state.servers.filter(
          (s) => s.url != action.url || s.isOfficial == true
        ),
      });
    }
    case USER_LOGIN:
      return Object.assign({}, state, {
        isLogged: true,
        userIsBack: true,
      });
    case SERVER_LAST_EDITED: {
      let last_edited_tmp;
      if (!state.last_edited_tmp) {
        last_edited_tmp = action.last_edited;
      } else {
        last_edited_tmp =
          state.last_edited_tmp < action.last_edited
            ? action.last_edited
            : state.last_edited_tmp;
      }
      return Object.assign({}, state, {
        last_edited_tmp,
      });
    }
    case SHELL_SIGNED_OUT:
    case SHELL_SESSION_ENDED:
    case SHELL_OTHER_USER:
      return Object.assign({}, state, {
        isLogged: false,
      });
    case USER_LOGOUT:
      return Object.assign({}, state, {
        isLogged: false,
        last_edited: null,
      });
    case RESET:
      return Object.assign({}, initialState);
    default:
      return state;
  }
}

export default server;
