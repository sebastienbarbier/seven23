import { RESET, VAULT_STATE } from "../constants";

const initialState = {
  phase: "idle",
  slots: [],
  hasVault: false,
  error: "",
  knownCipher: "",
};

function vault(state = initialState, action) {
  switch (action.type) {
    case VAULT_STATE:
      return Object.assign({}, state, action.patch);
    case RESET:
      return Object.assign({}, initialState);
    default:
      return state;
  }
}

export default vault;
