import {
  ACCOUNTS_CURRENCY_REQUEST,
  ACCOUNTS_SWITCH_REQUEST,
  CHANGES_READ_REQUEST,
  RESET,
  USER_LOGOUT,
} from "../constants";

const initialState = null;

function changes(state = initialState, action) {
  switch (action.type) {
    case CHANGES_READ_REQUEST:
      return Object.assign({}, state, {
        list: action.list.sort((a, b) => (a.date < b.date ? 1 : -1)),
        chain: action.chain,
      });
    case USER_LOGOUT:
    case ACCOUNTS_SWITCH_REQUEST:
    case ACCOUNTS_CURRENCY_REQUEST:
      return null;
    case RESET:
      return Object.assign({}, initialState);
    default:
      return state;
  }
}

export default changes;
