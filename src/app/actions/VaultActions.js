import axios from "axios";

import { UPDATE_ENCRYPTION, VAULT_STATE } from "../constants";
import encryption from "../encryption";
import {
  deviceVaultId,
  readDeviceVault,
  writeDeviceVault,
} from "../vault/device";
import {
  prfSaltFromSlot,
  randomBytes,
  unwrapWithPrf,
  unwrapWithSecret,
  wrapWithPrf,
  wrapWithSecret,
} from "../vault/crypto";
import { enrollPasskey, unlockPasskey } from "../vault/passkey";

function authHeaders(getState) {
  const token = getState().user.token;
  return token ? { Authorization: "Bearer " + token } : {};
}

export function fetchVault() {
  return (dispatch, getState) => {
    return axios({
      url: "/api/v1/vault/",
      method: "GET",
      headers: authHeaders(getState),
    }).then((response) => response.data);
  };
}

export function createSlot(slot) {
  return (dispatch, getState) => {
    return axios({
      url: "/api/v1/vault/slots/",
      method: "POST",
      headers: authHeaders(getState),
      data: {
        kind: slot.kind,
        label: slot.label,
        credential_id: slot.credential_id || "",
        salt: slot.salt,
        iv: slot.iv,
        wrapped_key: slot.wrapped_key,
        kdf_params: slot.kdf_params,
      },
    }).then((response) => response.data);
  };
}

export function deleteSlot(id) {
  return (dispatch, getState) => {
    return axios({
      url: "/api/v1/vault/slots/" + id + "/",
      method: "DELETE",
      headers: authHeaders(getState),
    });
  };
}

async function sampleAccounts() {
  const response = await axios({ url: "/api/v1/accounts", method: "GET" });
  return Array.isArray(response.data) ? response.data : [];
}

export async function cipherUnlocksData(cipher) {
  await encryption.key(cipher);
  const accounts = await sampleAccounts();
  const sample = accounts.find((account) => account && account.preferences);
  if (!sample) {
    return { ok: true, hasAccounts: accounts.length > 0, checked: false };
  }
  try {
    await encryption.decrypt(sample.preferences);
    return { ok: true, hasAccounts: true, checked: true };
  } catch {
    return { ok: false, hasAccounts: true, checked: true };
  }
}

function remember(getState, cipher, recoveryKey) {
  const userId = deviceVaultId(getState().user.shellUser);
  const previous = readDeviceVault(userId) || {};
  writeDeviceVault(userId, {
    cipher,
    recoveryKey:
      recoveryKey !== undefined ? recoveryKey : previous.recoveryKey || "",
  });
}

const VaultActions = {
  setState: (patch) => {
    return { type: VAULT_STATE, patch };
  },

  inspect: () => {
    return (dispatch, getState) => {
      dispatch({ type: VAULT_STATE, patch: { phase: "loading", error: "" } });
      const userId = deviceVaultId(getState().user.shellUser);
      const cached = readDeviceVault(userId);
      const cipher = getState().user.cipher || (cached && cached.cipher) || "";
      if (cipher && cipher !== getState().user.cipher) {
        dispatch({ type: UPDATE_ENCRYPTION, cipher });
      }
      return dispatch(fetchVault())
        .then((vault) => {
          const hasVault = Boolean(vault && vault.has_vault);
          const slots = (vault && vault.key_slots) || [];
          if (hasVault && cipher) {
            return encryption.key(cipher).then(() => {
              dispatch({
                type: VAULT_STATE,
                patch: { phase: "ready", hasVault, slots, error: "" },
              });
            });
          }
          if (hasVault) {
            dispatch({
              type: VAULT_STATE,
              patch: { phase: "unlock", hasVault, slots, error: "" },
            });
            return null;
          }
          return sampleAccounts().then((accounts) => {
            dispatch({
              type: VAULT_STATE,
              patch: {
                phase: accounts.length ? "migrate" : "setup",
                hasVault: false,
                slots,
                knownCipher: cipher,
                error: "",
              },
            });
          });
        })
        .catch((exception) => {
          console.error(exception);
          dispatch({
            type: VAULT_STATE,
            patch: {
              phase: "error",
              error: "The vault on this server could not be loaded.",
            },
          });
        });
    };
  },

  cacheCipher: (cipher, recoveryKey) => {
    return (dispatch, getState) => {
      remember(getState, cipher, recoveryKey);
      return encryption.key(cipher).then(() => {
        dispatch({
          type: VAULT_STATE,
          patch: { phase: "ready" },
        });
        return cipher;
      });
    };
  },

  saveSlot: (slot) => {
    return (dispatch) => {
      return dispatch(createSlot(slot)).then(() =>
        dispatch(VaultActions.refreshSlots())
      );
    };
  },

  refreshSlots: () => {
    return (dispatch) => {
      return dispatch(fetchVault()).then((vault) => {
        dispatch({
          type: VAULT_STATE,
          patch: {
            hasVault: Boolean(vault && vault.has_vault),
            slots: (vault && vault.key_slots) || [],
          },
        });
        return vault;
      });
    };
  },

  removeSlot: (id) => {
    return (dispatch) => {
      return dispatch(deleteSlot(id)).then(() =>
        dispatch(VaultActions.refreshSlots())
      );
    };
  },

  unlockWithSecret: (slot, secret) => {
    return () => unwrapWithSecret(slot, secret);
  },

  unlockWithPasskey: (slot) => {
    return () => {
      return unlockPasskey(slot.credential_id, prfSaltFromSlot(slot)).then(
        (prf) => unwrapWithPrf(slot, prf)
      );
    };
  },

  enrollPasskeySlot: (cipher, label) => {
    return (dispatch, getState) => {
      const salt = randomBytes(32);
      const user = getState().user.shellUser || {};
      return enrollPasskey({
        userId: user.id || user.email || "seven23",
        userName: user.email || user.name || "Seven23",
        prfSalt: salt,
      }).then((enrolled) => {
        return wrapWithPrf(cipher, enrolled.prf, salt).then((wrapped) => {
          return dispatch(
            createSlot({
              ...wrapped,
              label: label || "Passkey",
              credential_id: enrolled.credentialId,
            })
          );
        });
      });
    };
  },

  enrollSecretSlot: (cipher, secret, kind, label) => {
    return (dispatch) => {
      return wrapWithSecret(cipher, secret, kind).then((wrapped) => {
        return dispatch(
          createSlot({
            ...wrapped,
            label,
            credential_id: "",
          })
        );
      });
    };
  },
};

export default VaultActions;
