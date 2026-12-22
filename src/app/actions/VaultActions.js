import axios from "axios";

import { UPDATE_ENCRYPTION, VAULT_STATE } from "../constants";
import encryption from "../encryption";
import {
  deviceVaultId,
  loadDeviceKey,
  rememberSessionCipher,
  saveDeviceKey,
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
  const previous = encryption.snapshot();
  try {
    await encryption.key(cipher);
    const accounts = await sampleAccounts();
    const sample = accounts.find((account) => account && account.preferences);
    if (!sample) {
      encryption.restore(previous);
      return { ok: false, hasAccounts: accounts.length > 0, checked: false };
    }
    await encryption.decrypt(sample.preferences);
    return { ok: true, hasAccounts: true, checked: true };
  } catch {
    encryption.restore(previous);
    return { ok: false, hasAccounts: true, checked: true };
  }
}

async function remember(getState, cipher) {
  const userId = deviceVaultId(getState().user.shellUser) || "device";
  rememberSessionCipher(userId, cipher);
  await encryption.key(cipher);
  if (encryption._key) {
    await saveDeviceKey(userId, encryption._key);
  }
}

const VaultActions = {
  setState: (patch) => {
    return { type: VAULT_STATE, patch };
  },

  inspect: () => {
    return (dispatch, getState) => {
      dispatch({ type: VAULT_STATE, patch: { phase: "loading", error: "" } });
      const userId = deviceVaultId(getState().user.shellUser) || "device";
      return loadDeviceKey(userId)
        .catch(() => null)
        .then((deviceKey) => {
          const cipher = getState().user.cipher || "";
          if (deviceKey) {
            encryption.restore(deviceKey);
          }
          if (cipher && cipher !== getState().user.cipher) {
            dispatch({ type: UPDATE_ENCRYPTION, cipher });
          }
          return dispatch(fetchVault())
            .then((vault) => {
              const hasVault = Boolean(vault && vault.has_vault);
              const slots = (vault && vault.key_slots) || [];
              if (hasVault && (cipher || deviceKey)) {
                const ready = cipher
                  ? encryption.key(cipher)
                  : Promise.resolve();
                return ready.then(() => {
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
        });
    };
  },

  /**
   * After a reload only the non-extractable device key is left. It reads and
   * writes data, but it cannot be wrapped again. Ask for an unlock method to
   * get the vault key back in memory, and let the user step out of it.
   */
  requestUnlock: () => {
    return { type: VAULT_STATE, patch: { phase: "unlock", resumable: true } };
  },

  cancelUnlock: () => {
    return { type: VAULT_STATE, patch: { phase: "ready", resumable: false } };
  },

  cacheCipher: (cipher) => {
    return (dispatch, getState) => {
      return remember(getState, cipher).then(() => {
        dispatch({
          type: VAULT_STATE,
          patch: { phase: "ready", resumable: false },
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
    return (dispatch, getState) => {
      const userId = deviceVaultId(getState().user.shellUser);
      return unwrapWithSecret(slot, secret, userId);
    };
  },

  unlockWithPasskey: (slot) => {
    return (dispatch, getState) => {
      const userId = deviceVaultId(getState().user.shellUser);
      return unlockPasskey(slot.credential_id, prfSaltFromSlot(slot)).then(
        (prf) => unwrapWithPrf(slot, prf, userId)
      );
    };
  },

  enrollPasskeySlot: (cipher, label) => {
    return (dispatch, getState) => {
      const salt = randomBytes(32);
      const user = getState().user.shellUser || {};
      const userId = deviceVaultId(user) || "device";
      return enrollPasskey({
        userName: user.email || user.name || "Seven23",
        prfSalt: salt,
      }).then((enrolled) => {
        return wrapWithPrf(cipher, enrolled.prf, salt, userId).then(
          (wrapped) => {
            return dispatch(
              createSlot({
                ...wrapped,
                label: label || "Passkey",
                credential_id: enrolled.credentialId,
              })
            );
          }
        );
      });
    };
  },

  enrollSecretSlot: (cipher, secret, kind, label) => {
    return (dispatch, getState) => {
      const userId = deviceVaultId(getState().user.shellUser);
      return wrapWithSecret(cipher, secret, kind, undefined, userId).then(
        (wrapped) => {
          return dispatch(
            createSlot({
              ...wrapped,
              label,
              credential_id: "",
            })
          );
        }
      );
    };
  },
};

export default VaultActions;
