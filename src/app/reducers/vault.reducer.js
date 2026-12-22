import { RESET, USER_LOGOUT, VAULT_STATE } from "../constants";

const initialState = {
  phase: "idle",
  slots: [],
  hasVault: false,
  error: "",
  knownCipher: "",
  // True when the unlock panel was opened from an already unlocked device.
  resumable: false,
};

function vault(state = initialState, action) {
  switch (action.type) {
    case VAULT_STATE:
      return Object.assign({}, state, action.patch);
    case USER_LOGOUT:
    case RESET:
      return Object.assign({}, initialState);
    default:
      return state;
  }
}

export default vault;
