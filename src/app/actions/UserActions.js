import axios from "axios";
import encryption from "../encryption";

import AppActions from "./AppActions";
import CategoryActions from "./CategoryActions";
import ChangeActions from "./ChangeActions";
import TransactionActions from "./TransactionActions";

// Login stuff
import storage from "../storage";
import { persistor } from "../store";
import { accountDeleteFailure, classifyDeleteError } from "../shell/errors";
import { isOtherUser } from "../shell/signedOut";
import { signOutInOrder } from "../shell/signOut";
import { userProfilePatch } from "../shell/profilePatch";
import { isAllowedServerUrl } from "../shell/urlPolicy";
import {
  loadSession,
  publishColorScheme,
  requestShellLogout,
} from "../shell/session";
import { joinServerUrl } from "../utils/url";
import {
  clearDeviceKey,
  deviceVaultId,
  loadDeviceKey,
  readSessionCipher,
} from "../vault/device";
import AccountsActions from "./AccountsActions";
import ServerActions from "./ServerActions";

import {
  SHELL_OTHER_USER,
  SHELL_SESSION,
  SNACKBAR,
  UPDATE_ENCRYPTION,
  USER_CHANGE_THEME,
  USER_FETCH_PROFILE,
  USER_LOGIN,
  USER_LOGOUT,
  USER_LOGOUT_LOADING,
  USER_UPDATE_NETWORK,
  USER_UPDATE_REQUEST,
} from "../constants";

function normalizeUser(data) {
  const source = data || {};
  const nested =
    source.profile && typeof source.profile === "object" ? source.profile : {};
  const social = source.social_networks || nested.social_networks;
  return Object.assign({}, source, {
    username: source.username || source.email || "",
    first_name: source.first_name || source.name || "",
    email: source.email || "",
    profile: Object.assign({}, nested, {
      avatar: source.avatar || nested.avatar || "NONE",
      auto_sync: source.auto_sync != null ? source.auto_sync : nested.auto_sync,
      key_verified:
        source.key_verified != null ? source.key_verified : nested.key_verified,
      social_networks: social,
    }),
  });
}

function clearSyncedData({ user, accounts }) {
  const ids = (accounts.remote || []).map((account) => account.id);
  return Promise.all([
    clearDeviceKey(deviceVaultId(user.shellUser) || user.owner).catch(() => {}),
    CategoryActions.flush(ids),
    TransactionActions.flush(ids),
    ChangeActions.flush(ids),
  ]);
}

var UserActions = {
  restoreSession: () => {
    return (dispatch, getState) => {
      return loadSession().then((session) => {
        if (!session || !session.token) {
          // Not signed out: the shell also has no token offline, or while it renews
          // the session. `onSessionEnd` tells when the session is really over.
          dispatch({ type: SHELL_SESSION, token: null });
          return null;
        }
        const { owner } = getState().user;
        const newUser = deviceVaultId(session.user);
        if (isOtherUser(owner, newUser, getState().accounts.remote)) {
          dispatch({ type: SHELL_OTHER_USER, email: session.user.email });
          return session;
        }
        const userId = newUser || "device";
        const cipher = readSessionCipher(userId) || "";
        return loadDeviceKey(userId)
          .catch(() => null)
          .then((deviceKey) => {
            if (deviceKey) {
              encryption.restore(deviceKey);
            }
            dispatch({
              type: SHELL_SESSION,
              token: session.token,
              shellUser: session.user,
              isStaff: session.isStaff,
              isCompanyOwner: session.isCompanyOwner,
              cipher,
            });
            if (cipher) {
              dispatch({ type: UPDATE_ENCRYPTION, cipher });
            }
            return session;
          });
      });
    };
  },

  setTheme: (theme = "light", options = {}) => {
    if (theme !== "light" && theme !== "dark") {
      throw new Error("wrong args to UserActions.setTheme");
    }
    return (dispatch) => {
      dispatch({
        type: USER_CHANGE_THEME,
        theme: theme,
      });
      if (!options.fromShell) {
        publishColorScheme(theme);
      }
    };
  },

  fetchToken: () => {
    return () => Promise.reject(new Error("Password sign-in was removed."));
  },

  fetchProfile: (token) => {
    return (dispatch, getState) => {
      token = token || getState().user.token;

      if (getState().user.cipher) {
        encryption.key(getState().user.cipher);
      }
      return axios({
        url: "/api/v1/user/",
        method: "get",
        headers: {
          Authorization: "Bearer " + token,
        },
      })
        .then((response) => {
          const profile = normalizeUser(response.data);
          let promise = Promise.resolve();
          try {
            const encrypted =
              profile.profile && profile.profile.social_networks;
            if (typeof encrypted === "string" && encrypted) {
              promise = encryption.decrypt(encrypted);
            }
            return promise
              .then((social_networks) => {
                dispatch({
                  type: USER_FETCH_PROFILE,
                  profile,
                  social_networks,
                });
                return Promise.resolve(profile);
              })
              .catch((exception) => {
                return Promise.reject(exception);
              });
          } catch (exception) {
            return Promise.reject(exception);
          }
        })
        .catch((exception) => {
          return Promise.reject(exception);
        });
    };
  },

  logout: (force = false) => {
    return (dispatch, getState) => {
      return new Promise((resolve) => {
        if (!force && getState().sync.counter > 0) {
          dispatch(
            AppActions.snackbar(
              "You cannot logout because of unsynced modification.",
              "Force",
              () => {
                dispatch(UserActions.logout(true)).then(() => {
                  resolve();
                });
              }
            )
          );
        } else {
          dispatch({ type: USER_LOGOUT_LOADING });

          encryption.reset();
          const { account, accounts } = getState();
          const stayOn =
            account && account.isLocal ? account : (accounts.local || [])[0];
          signOutInOrder({
            clear: () => clearSyncedData(getState()),
            commit: () => {
              dispatch({ type: USER_LOGOUT });
              if (stayOn) {
                dispatch(AccountsActions.switchAccount(stayOn, force)).catch(
                  console.error
                );
              }
            },
            goHome: () => {
              dispatch(AppActions.navigate("/"));
              window.location.hash = "#/";
            },
            save: () => persistor.flush(),
            leave: requestShellLogout,
          }).then(resolve);
        }
      });
    };
  },

  /** Remove the previous user's synced data, then open the new session. */
  replaceUser: () => {
    return async (dispatch, getState) => {
      encryption.reset();
      const local = getState().accounts.local[0];
      await clearSyncedData(getState());
      dispatch({ type: USER_LOGOUT });
      if (local) {
        await dispatch(AccountsActions.switchAccount(local, true));
      }
      return dispatch(UserActions.restoreSession());
    };
  },

  create: (username, first_name, email, password1, password2, origin) => {
    return (dispatch, getState) => {
      return axios({
        url: "/api/v1/rest-auth/registration/",
        method: "POST",
        data: {
          username: username,
          email: email,
          password1: password1,
          password2: password2,
          origin: origin,
        },
      })
        .then((response) => {
          return axios({
            url: "/api/v1/user/",
            method: "PATCH",
            headers: {
              Authorization: "Bearer " + response.data.key,
            },
            data: {
              first_name: first_name,
            },
          });
        })
        .catch(function (exception) {
          return Promise.reject(exception);
        });
    };
  },

  update: (user) => {
    return (dispatch, getState) => {
      return new Promise((resolve, reject) => {
        axios({
          url: "/api/v1/user/",
          method: "PATCH",
          headers: {
            Authorization: "Bearer " + getState().user.token,
          },
          data: userProfilePatch(user),
        })
          .then((json) => {
            const profile = normalizeUser(
              Object.assign({}, getState().user.profile, json.data)
            );
            dispatch({
              type: USER_UPDATE_REQUEST,
              profile,
            });
            const identity =
              getState().server.shellui &&
              getState().server.shellui.identity_url;
            if (user.first_name && identity && getState().user.token) {
              return axios({
                url: joinServerUrl(identity, "/api/v1/user"),
                method: "PATCH",
                headers: {
                  Authorization: "Bearer " + getState().user.token,
                },
                data: { name: user.first_name },
              })
                .catch(() => {})
                .then(() => resolve());
            }
            resolve();
          })
          .catch((exception) => {
            console.error(exception);
            reject(exception.response ? exception.response.data : exception);
          });
      });
    };
  },

  delete: () => {
    return (dispatch, getState) => {
      const state = getState();
      if (!state.user.cipher && !encryption._key) {
        return Promise.reject({
          unlock: "Unlock this device before deleting the account.",
        });
      }
      const token = state.user.token;
      const headers = { Authorization: "Bearer " + token };
      return axios({
        url: "/api/v1/user/delete",
        method: "DELETE",
        headers,
      })
        .catch((error) => Promise.reject(accountDeleteFailure(error)))
        .then(() => {
          const identity =
            state.server.shellui && state.server.shellui.identity_url;
          if (!identity || !isAllowedServerUrl(identity)) {
            return {
              identityDeleted: false,
              dataDeleted: true,
            };
          }
          return axios({
            url: joinServerUrl(identity, "/api/v1/user"),
            method: "DELETE",
            headers,
            data: { confirm: true },
          })
            .then(() => ({ identityDeleted: true }))
            .catch((error) => {
              const kind = classifyDeleteError(error);
              if (kind === "owner") {
                return Promise.reject({
                  dataDeleted: true,
                  owner:
                    "Your Seven23 data was deleted. Shellui refused to delete the identity because you are the last owner of the company. Make another member an owner, then try again.",
                });
              }
              if (kind === "reauth") {
                return Promise.reject({
                  dataDeleted: true,
                  reauth:
                    "Your Seven23 data was deleted. Sign in again so Shellui can delete the identity account. It only allows that for a few minutes after sign-in.",
                });
              }
              return Promise.reject({
                dataDeleted: true,
                detail:
                  "Your Seven23 data was deleted. The Shellui account could not be deleted yet. Try again after signing in.",
              });
            });
        });
    };
  },

  changeEmail: (data) => {
    return (dispatch, getState) => {
      return axios({
        url: "/api/v1/users/email",
        method: "POST",
        headers: {
          Authorization: "Bearer " + getState().user.token,
        },
        data: {
          email: data.email,
        },
      })
        .then((json) => {
          dispatch({
            type: USER_UPDATE_REQUEST,
            profile: json.data,
          });
        })
        .catch((error) => {
          return Promise.reject(error.response.data);
        });
    };
  },

  changePassword: () => {
    return () =>
      Promise.reject(
        new Error("Password changes were removed. Use the vault passphrase.")
      );
  },

  revokeToken: () => {
    return (dispatch, getState) => {
      return new Promise((resolve, reject) => {
        if (getState().sync.counter > 0) {
          dispatch({
            type: SNACKBAR,
            snackbar: {
              message:
                "You cannot revoke token because of unsynced modification.",
            },
          });
          resolve();
        } else {
          axios({
            url: "/api/v1/users/token",
            method: "DELETE",
            headers: {
              Authorization: "Bearer " + getState().user.token,
            },
          })
            .then((response) => {
              dispatch(UserActions.logout(true));
              resolve();
            })
            .catch((exception) => {
              console.error(exception);
              reject(exception);
            });
        }
      });
    };
  },

  updateServerEncryption: (token, newCipher, oldCipher) => {
    return (dispatch, getState) => {
      const url = getState().server.url;
      return Promise.all([
        AccountsActions.updateServerEncryption(
          url,
          token,
          newCipher,
          oldCipher
        ),
        CategoryActions.updateServerEncryption(
          url,
          token,
          newCipher,
          oldCipher
        ),
        TransactionActions.updateServerEncryption(
          url,
          token,
          newCipher,
          oldCipher
        ),
        ChangeActions.updateServerEncryption(url, token, newCipher, oldCipher),
        new Promise((resolve, reject) => {
          axios({
            url: "/api/v1/user/",
            method: "get",
            headers: {
              Authorization: "Bearer " + token,
            },
          })
            .then(function (response) {
              if (
                response.data.profile &&
                !response.data.profile.social_networks
              ) {
                resolve();
              } else {
                encryption
                  .key(oldCipher)
                  .then(() => {
                    return encryption.decrypt(
                      response.data.profile.social_networks
                    );
                  })
                  .then((json) => {
                    return encryption.key(newCipher).then(() => {
                      return Promise.resolve(json);
                    });
                  })
                  .then((json) => {
                    return encryption.encrypt(json);
                  })
                  .then((encrypted_json) => {
                    return axios({
                      url: "/api/v1/user/",
                      method: "PATCH",
                      headers: {
                        Authorization: "Bearer " + getState().user.token,
                      },
                      data: { profile: { social_networks: encrypted_json } },
                    });
                  })
                  .then(() => {
                    resolve();
                  })
                  .catch((exception) => {
                    console.error(exception);
                    reject(exception);
                  });
              }
            })
            .catch((exception) => {
              console.error(exception);
              reject(exception);
            });
        }),
      ]);
    };
  },

  login: () => {
    return (dispatch, getState) => {
      const url = getState().server.url;

      return new Promise((resolve, reject) => {
        dispatch(ServerActions.connect(url))
          .then(() => {
            // connect storage to indexedDB
            return storage
              .connectIndexedDB()
              .then(() => {
                const user = getState().user;
                if (user.token && (user.cipher || encryption.snapshot())) {
                  dispatch(UserActions.fetchProfile())
                    .then((profile) => {
                      if (profile) {
                        dispatch(AccountsActions.sync())
                          .then((accounts) => {
                            // The session works and the accounts are known: signed in,
                            // whatever happens to the rest of the data.
                            dispatch({
                              type: USER_LOGIN,
                            });
                            dispatch(ServerActions.sync(true))
                              .then((result) => {
                                if (result === false) {
                                  reject(new Error("The first sync failed."));
                                  return;
                                }
                                resolve();
                              })
                              .catch((exception) => {
                                console.error(exception);
                                reject(exception);
                              });
                          })
                          .catch((exception) => {
                            console.error(exception);
                            reject(exception);
                          });
                      } else {
                        reject("No Profile returned by fetchProfile");
                      }
                    })
                    .catch((exception) => {
                      console.error(exception);
                      reject(exception);
                    });
                } else {
                  reject("no token and ni cipher or already profiled");
                }
              })
              .catch((exception) => {
                reject("no token and ni cipher or already profiled");
              });
          })
          .catch((exception) => {
            reject("no token and ni cipher or already profiled");
          });
      });
    };
  },

  refreshNomadlist: (force = false) => {
    return (dispatch, getState) => {
      if (
        getState().user.socialNetworks &&
        getState().user.socialNetworks.nomadlist &&
        getState().user.socialNetworks.nomadlist.username
      ) {
        return dispatch(
          UserActions.updateNomadlist(
            getState().user.socialNetworks.nomadlist.username,
            force
          )
        );
      } else {
        return Promise.resolve();
      }
    };
  },

  updateNomadlist: (username, force = false) => {
    return (dispatch, getState) => {
      return new Promise((resolve, reject) => {
        if (username) {
          let lastSynced = 0;
          if (
            getState().user.socialNetworks &&
            getState().user.socialNetworks.nomadlist
          ) {
            lastSynced = getState().user.socialNetworks.nomadlist.lastSynced;
          }
          if (!force && new Date() - new Date(lastSynced) < 1000 * 60 * 15) {
            resolve();
          } else {
            axios({
              url: `https://nomads.com/@${username}.json`,
              method: "GET",
            })
              .then((result) => {
                if (result.data.username !== `@${username}`) {
                  console.error(
                    `Nomads returned ${result.data.username} instead of @${username}`
                  );
                  reject(
                    new Error(
                      "Nomads returned a corrupted profil, please try again later."
                    )
                  );
                } else {
                  // Fix data with wrong country code for UK and GB
                  if (result.data && result.data.trips) {
                    result.data.trips.forEach((trip) => {
                      if (trip.country_code === "UK") {
                        trip.country_code = "GB";
                      }
                    });
                  }

                  // Store and save
                  dispatch({
                    type: USER_UPDATE_NETWORK,
                    socialNetworks: {
                      nomadlist: {
                        username: username,
                        lastSynced: new Date(),
                        data: result.data,
                      },
                    },
                  });

                  if (getState().server.isLogged) {
                    // Update profile on server to share between all instances
                    encryption
                      .encrypt(getState().user.socialNetworks)
                      .then((social_networks) => {
                        dispatch(
                          UserActions.update({ profile: { social_networks } })
                        )
                          .then(() => {
                            resolve();
                          })
                          .catch((exception) => {
                            console.error(exception);
                            reject();
                          });
                      })
                      .catch((exception) => {
                        console.error(exception);
                        reject();
                      });
                  } else {
                    resolve();
                  }
                }
              })
              .catch((exception) => {
                console.error(exception);
                reject();
              });
          }
        } else {
          dispatch({
            type: USER_UPDATE_NETWORK,
            socialNetworks: {
              nomadlist: null,
            },
          });
          if (getState().server.isLogged) {
            encryption
              .encrypt(getState().user.socialNetworks)
              .then((social_networks) => {
                dispatch(UserActions.update({ profile: { social_networks } }))
                  .then(() => {
                    resolve();
                  })
                  .catch((exception) => {
                    console.error(exception);
                    reject();
                  });
              })
              .catch((exception) => {
                console.error(exception);
                reject();
              });
          }
        }
      });
    };
  },

  setBackupKey: (isBackedUp = true) => {
    return (dispatch, getState) => {
      return new Promise((resolve, reject) => {
        axios({
          url: "/api/v1/user/",
          method: "PATCH",
          headers: {
            Authorization: "Bearer " + getState().user.token,
          },
          data: userProfilePatch({ key_verified: isBackedUp }),
        })
          .then((json) => {
            dispatch({
              type: USER_UPDATE_REQUEST,
              profile: normalizeUser(json.data),
            });
            resolve();
          })
          .catch((exception) => {
            console.error(exception);
            reject(exception.response.data);
          });
      });
    };
  },

  toggleAutoSync: () => {},
};

export default UserActions;
