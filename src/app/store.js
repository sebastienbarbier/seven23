import { applyMiddleware, createStore } from "redux";
import { createTransform, persistReducer, persistStore } from "redux-persist";
import storage from "redux-persist/lib/storage"; // defaults to localStorage for web and AsyncStorage for react-native

import { thunk } from "redux-thunk";

import rootReducer from "./reducers";
import { keepLegacyKey } from "./vault/legacyKey";

try {
  keepLegacyKey(window.localStorage);
} catch (exception) {
  // Without storage there is no 2.x state to upgrade either.
  console.error(exception);
}

const stripUserSecrets = createTransform(
  (inbound) => {
    if (!inbound || typeof inbound !== "object") {
      return inbound;
    }
    const copy = Object.assign({}, inbound);
    delete copy.cipher;
    delete copy.token;
    return copy;
  },
  (outbound) => {
    if (!outbound || typeof outbound !== "object") {
      return outbound;
    }
    const copy = Object.assign({}, outbound);
    delete copy.cipher;
    delete copy.token;
    return copy;
  },
  { whitelist: ["user"] }
);

const persistConfig = {
  key: "root",
  storage,
  blacklist: ["state", "transactions", "vault"],
  transforms: [stripUserSecrets],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

let store = createStore(persistedReducer, applyMiddleware(thunk));
let persistor = persistStore(store);

export { persistor, store };
