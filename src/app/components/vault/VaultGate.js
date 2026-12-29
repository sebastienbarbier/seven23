import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ExpandMore from "@mui/icons-material/ExpandMore";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import CircularProgress from "@mui/material/CircularProgress";
import Collapse from "@mui/material/Collapse";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import md5 from "blueimp-md5";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";
import VaultActions from "../../actions/VaultActions";
import { QrScanner } from "./KeyTransfer";
import RecoveryKeyText from "./RecoveryKeyText";
import VaultPanel from "./VaultPanel";
import { UPDATE_ENCRYPTION } from "../../constants";
import { generateMasterCipher, generateRecoveryKey } from "../../vault/crypto";
import {
  cipherUnlocksData,
  convertRemoteData,
  readRemoteData,
  UnreadableDataError,
} from "../../vault/migration";
import { readLegacyKey } from "../../vault/legacyKey";
import { passkeyPrfAvailable } from "../../vault/passkey";

function LogoutButton({ disabled }) {
  const dispatch = useDispatch();
  return (
    <Button
      color="inherit"
      disabled={disabled}
      onClick={() => dispatch(UserActions.logout())}
      id="cy_vault_logout"
    >
      Logout
    </Button>
  );
}

function PanelFooter({ children }) {
  return (
    <Stack
      direction="row"
      spacing={2}
      sx={{ width: "100%", justifyContent: "space-between" }}
    >
      {children}
    </Stack>
  );
}

function PanelContent({ children }) {
  return (
    <Container sx={{ pt: 2, pb: 3 }}>
      <Stack spacing={2}>{children}</Stack>
    </Container>
  );
}

function RecoveryPanel({ recoveryKey, error, busy, onConfirm }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(recoveryKey).then(() => {
        setCopied(true);
      });
    }
  };

  return (
    <VaultPanel
      title="Back up your vault"
      isLoading={busy}
      content={
        <PanelContent>
          {error && <Alert severity="error">{error}</Alert>}
          <Typography>
            Save this recovery key somewhere safe. It is the backup for your
            encryption key. Seven23 cannot show it again, and the server never
            sees it.
          </Typography>
          <RecoveryKeyText value={recoveryKey} />
          <Button
            variant="outlined"
            startIcon={<ContentCopyIcon />}
            onClick={copy}
          >
            {copied ? "Copied" : "Copy recovery key"}
          </Button>
          <FormControlLabel
            control={
              <Checkbox checked={saved} onChange={() => setSaved(!saved)} />
            }
            label="I have saved this recovery key"
          />
        </PanelContent>
      }
      footer={
        <PanelFooter>
          <LogoutButton disabled={busy} />
          <Button
            variant="contained"
            disableElevation
            disabled={!saved || busy}
            onClick={onConfirm}
          >
            Continue
          </Button>
        </PanelFooter>
      }
    />
  );
}

function ProtectPanel({ cipher, recoveryKey, onDone }) {
  const dispatch = useDispatch();
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [prf, setPrf] = useState(false);

  useEffect(() => {
    passkeyPrfAvailable().then(setPrf);
  }, []);

  const finish = () => {
    // The unlock method is saved by now: a list that fails to refresh must not
    // keep the user on this screen.
    return dispatch(VaultActions.refreshSlots())
      .catch(console.error)
      .then(() => {
        dispatch({ type: UPDATE_ENCRYPTION, cipher });
        return dispatch(VaultActions.cacheCipher(cipher, recoveryKey));
      })
      .then(() => {
        dispatch(UserActions.update({ key_verified: true })).catch(() => {});
        onDone();
      });
  };

  const addPasskey = () => {
    setBusy(true);
    setError("");
    dispatch(VaultActions.enrollPasskeySlot(cipher, "Passkey"))
      .then(() => finish())
      .catch((exception) => {
        setBusy(false);
        setError(
          (exception && exception.message) ||
            "Passkey setup did not finish. You can use a passphrase instead."
        );
      });
  };

  const addPassphrase = (event) => {
    if (event) {
      event.preventDefault();
    }
    if (passphrase.length < 12) {
      setError("Use at least 12 characters.");
      return;
    }
    setBusy(true);
    setError("");
    dispatch(
      VaultActions.enrollSecretSlot(
        cipher,
        passphrase,
        "passphrase",
        "Vault passphrase"
      )
    )
      .then(() => finish())
      .catch(() => {
        setBusy(false);
        setError("The passphrase could not be saved.");
      });
  };

  return (
    <VaultPanel
      title="Protect your vault"
      isLoading={busy}
      content={
        <PanelContent>
          <Typography>
            Add a way to unlock your vault on another device. A passkey uses
            Touch ID, Face ID, or Windows Hello when the browser supports it. A
            vault passphrase works everywhere, including Firefox.
          </Typography>
          {error && <Alert severity="warning">{error}</Alert>}
          {prf && (
            <>
              <Button
                variant="outlined"
                startIcon={<FingerprintIcon />}
                disabled={busy}
                onClick={addPasskey}
              >
                Add a passkey
              </Button>
              <Divider>or</Divider>
            </>
          )}
          <form onSubmit={addPassphrase}>
            <TextField
              type="password"
              label="Vault passphrase"
              autoComplete="new-password"
              value={passphrase}
              disabled={busy}
              onChange={(event) => setPassphrase(event.target.value)}
              helperText="At least 12 characters."
              fullWidth
            />
          </form>
        </PanelContent>
      }
      footer={
        <PanelFooter>
          <LogoutButton disabled={busy} />
          <Button
            variant="contained"
            disableElevation
            disabled={busy || !passphrase}
            onClick={addPassphrase}
          >
            Save passphrase
          </Button>
        </PanelFooter>
      }
    />
  );
}

function SetupScreen({ onDone }) {
  const dispatch = useDispatch();
  const [cipher] = useState(() => generateMasterCipher());
  const [recoveryKey] = useState(() => generateRecoveryKey());
  const [stage, setStage] = useState("show");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const saveRecovery = () => {
    setError("");
    setBusy(true);
    dispatch(
      VaultActions.enrollSecretSlot(
        cipher,
        recoveryKey,
        "recovery_key",
        "Recovery key"
      )
    )
      .then(() => setStage("protect"))
      .catch(() =>
        setError("The recovery key could not be saved on the server.")
      )
      .finally(() => setBusy(false));
  };

  if (stage === "show") {
    return (
      <RecoveryPanel
        recoveryKey={recoveryKey}
        error={error}
        busy={busy}
        onConfirm={saveRecovery}
      />
    );
  }

  return (
    <ProtectPanel cipher={cipher} recoveryKey={recoveryKey} onDone={onDone} />
  );
}

function migrationMessage(error) {
  if (error instanceof UnreadableDataError) {
    return error.wrongKey
      ? "That key does not open your existing data."
      : `This key does not open ${error.unreadable} of your ${error.total} saved items. Nothing was changed. Contact support before you continue.`;
  }
  const status = error && error.response ? error.response.status : 0;
  if (status === 404) {
    return "This server has to be updated before it can convert your data. Nothing was changed.";
  }
  return "Your data could not be converted. Nothing was changed. Try again.";
}

function MigrateScreen({ onDone }) {
  const dispatch = useDispatch();
  const [password, setPassword] = useState("");
  const [pasted, setPasted] = useState("");
  const [oldCipher, setOldCipher] = useState("");
  const [cipher] = useState(() => generateMasterCipher());
  const [recoveryKey] = useState(() => generateRecoveryKey());
  const [stage, setStage] = useState("ask");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Key of a 2.x session that was still open in this browser.
  const legacyKey = useRef(readLegacyKey(localStorage));

  const check = (event) => {
    event.preventDefault();
    const candidate =
      pasted.trim() || (password && md5(password)) || legacyKey.current;
    if (!candidate) {
      setError("Enter your old password or paste your saved encryption key.");
      return;
    }
    tryKey(candidate);
  };

  const tryKey = (candidate) => {
    setError("");
    setBusy(true);
    // A full conversion in memory proves that every item can be read.
    readRemoteData()
      .then((data) => convertRemoteData(data, candidate, cipher))
      .then(() => {
        setOldCipher(candidate);
        setStage("show");
      })
      .catch((exception) => {
        if (candidate === legacyKey.current && exception.wrongKey) {
          // It belongs to another account. Ask, as without a saved key.
          legacyKey.current = "";
          return;
        }
        setError(migrationMessage(exception));
      })
      .finally(() => setBusy(false));
  };

  useEffect(() => {
    if (legacyKey.current) {
      tryKey(legacyKey.current);
    }
  }, []);

  const convert = () => {
    setError("");
    setBusy(true);
    dispatch(VaultActions.migrate(oldCipher, cipher, recoveryKey))
      .then(() => setStage("protect"))
      .catch((exception) => {
        if (exception?.response?.data?.code === "vault_exists") {
          // Another device converted the data. Unlock with its key.
          dispatch(VaultActions.inspect());
          return;
        }
        setError(migrationMessage(exception));
      })
      .finally(() => setBusy(false));
  };

  if (stage === "show") {
    return (
      <RecoveryPanel
        recoveryKey={recoveryKey}
        error={error}
        busy={busy}
        onConfirm={convert}
      />
    );
  }

  if (stage === "protect") {
    return (
      <ProtectPanel cipher={cipher} recoveryKey={recoveryKey} onDone={onDone} />
    );
  }

  return (
    <VaultPanel
      title="Unlock your data"
      isLoading={busy}
      content={
        <PanelContent>
          <Typography>
            Seven23 checks that this key opens your data, then re-encrypts it
            with a new random key. The old password stays on this device.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {busy && <Typography>Checking your data...</Typography>}
          {!busy && (
            <form onSubmit={check} id="vault-migrate-form">
              <Stack spacing={2}>
                <TextField
                  type="password"
                  label="Old Seven23 password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  fullWidth
                />
                <TextField
                  label="Or paste your saved encryption key"
                  value={pasted}
                  onChange={(event) => setPasted(event.target.value)}
                  fullWidth
                />
              </Stack>
            </form>
          )}
        </PanelContent>
      }
      footer={
        <PanelFooter>
          <LogoutButton disabled={busy} />
          <Button
            type="submit"
            form="vault-migrate-form"
            variant="contained"
            disableElevation
            disabled={busy}
          >
            Continue
          </Button>
        </PanelFooter>
      }
    />
  );
}

function UnlockScreen({ slots, onDone }) {
  const dispatch = useDispatch();
  const [passphrase, setPassphrase] = useState("");
  const [recovery, setRecovery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const resumable = useSelector((state) => state.vault.resumable);
  const passkeys = slots.filter((slot) => slot.kind === "passkey_prf");
  const passphrases = slots.filter((slot) => slot.kind === "passphrase");
  const recoveries = slots.filter((slot) => slot.kind === "recovery_key");
  // Folded away, unless it is the only saved way in.
  const [showRecovery, setShowRecovery] = useState(
    passkeys.length + passphrases.length === 0
  );

  const succeed = (cipher, recoveryKey) => {
    dispatch({ type: UPDATE_ENCRYPTION, cipher });
    dispatch(VaultActions.cacheCipher(cipher, recoveryKey))
      .then(onDone)
      .catch((exception) => {
        console.error(exception);
        setBusy(false);
        setScanning(false);
        setError(
          "The vault was opened, but this browser could not save its key."
        );
      });
  };

  const tryPasskey = (slot) => {
    setBusy(true);
    setError("");
    dispatch(VaultActions.unlockWithPasskey(slot))
      .then((cipher) => succeed(cipher, undefined))
      .catch(() => {
        setBusy(false);
        setError("That passkey could not open the vault.");
      });
  };

  const trySecret = (list, value, isRecovery) => {
    const secret = (value || "").trim();
    if (!secret) {
      setError("Enter a passphrase or recovery key.");
      return;
    }
    setBusy(true);
    setError("");
    const attempts = list.map((slot) =>
      dispatch(VaultActions.unlockWithSecret(slot, secret))
    );
    Promise.any(attempts)
      .then((cipher) => succeed(cipher, isRecovery ? secret : undefined))
      .catch(() => {
        setBusy(false);
        setError("That secret does not match a saved key.");
      });
  };

  const acceptQr = (cipher) => {
    setBusy(true);
    setError("");
    cipherUnlocksData(cipher)
      .then((result) => {
        if (!result.checked || !result.ok) {
          setBusy(false);
          setScanning(false);
          setError(
            result.checked
              ? "That key does not open your vault."
              : "No encrypted data was found to check this key."
          );
          return;
        }
        succeed(cipher, undefined);
      })
      .catch(() => {
        setBusy(false);
        setScanning(false);
        setError("The key could not be checked.");
      });
  };

  return (
    <VaultPanel
      title={resumable ? "Unlock your vault" : "Unlock this device"}
      isLoading={busy}
      content={
        <PanelContent>
          <Typography>
            {resumable
              ? "Changing recovery or unlock methods needs your vault key. Unlock the vault once more to continue."
              : "Your encryption key is not on this device yet. Unlock it once. It then stays on the device, including across token refreshes."}
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {passkeys.map((slot) => (
            <Button
              key={slot.id}
              variant="contained"
              disableElevation
              startIcon={<FingerprintIcon />}
              disabled={busy}
              onClick={() => tryPasskey(slot)}
            >
              Unlock with {slot.label || "passkey"}
            </Button>
          ))}
          {passphrases.length > 0 && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                trySecret(passphrases, passphrase, false);
              }}
            >
              <Stack spacing={1}>
                <TextField
                  type="password"
                  label="Vault passphrase"
                  autoComplete="current-password"
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                  fullWidth
                />
                <Button
                  type="submit"
                  variant={passkeys.length ? "outlined" : "contained"}
                  disableElevation
                  loading={busy}
                  loadingPosition="start"
                  startIcon={<LockOpenIcon />}
                >
                  Unlock with passphrase
                </Button>
              </Stack>
            </form>
          )}
          {(passkeys.length > 0 || passphrases.length > 0) && (
            <Divider>or</Divider>
          )}
          {scanning ? (
            <QrScanner
              onResult={acceptQr}
              onCancel={() => setScanning(false)}
            />
          ) : (
            <Button
              variant="outlined"
              startIcon={<QrCodeScannerIcon />}
              disabled={busy}
              onClick={() => {
                setError("");
                setScanning(true);
              }}
              id="cy_scan_key_qr"
            >
              Scan QR code
            </Button>
          )}
          {recoveries.length > 0 && (
            <Box>
              <Button
                fullWidth
                color="inherit"
                size="small"
                aria-expanded={showRecovery}
                aria-controls="vault-recovery"
                endIcon={showRecovery ? <ExpandLess /> : <ExpandMore />}
                onClick={() => setShowRecovery(!showRecovery)}
                id="cy_show_recovery"
              >
                Use my recovery key
              </Button>
              <Collapse in={showRecovery} id="vault-recovery">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    trySecret(recoveries, recovery, true);
                  }}
                >
                  <Stack spacing={1}>
                    <TextField
                      label="Recovery key"
                      autoComplete="off"
                      value={recovery}
                      onChange={(event) => setRecovery(event.target.value)}
                      fullWidth
                      helperText="Use this if you do not have the passphrase or passkey."
                    />
                    <Button type="submit" variant="outlined" disabled={busy}>
                      Unlock with recovery key
                    </Button>
                  </Stack>
                </form>
              </Collapse>
            </Box>
          )}
        </PanelContent>
      }
      footer={
        <PanelFooter>
          {resumable ? (
            <Button
              color="inherit"
              disabled={busy}
              onClick={() => dispatch(VaultActions.cancelUnlock())}
            >
              Cancel
            </Button>
          ) : (
            <LogoutButton disabled={busy} />
          )}
        </PanelFooter>
      }
    />
  );
}

function OpeningScreen({ failed, onRetry }) {
  return (
    <VaultPanel
      title={failed ? "Your data could not be loaded" : "Opening your budget"}
      content={
        failed ? (
          <PanelContent>
            <Alert severity="error" id="cy_opening_error">
              Your vault is unlocked, but your data could not be loaded. Nothing
              was lost. Check your connection and try again.
            </Alert>
          </PanelContent>
        ) : (
          <Stack
            role="status"
            spacing={3}
            sx={{
              minHeight: "100%",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              p: 4,
            }}
            id="cy_opening"
          >
            <Box sx={{ position: "relative", display: "inline-flex" }}>
              <CircularProgress size={96} thickness={2.5} />
              <LockOpenIcon
                color="primary"
                sx={{ position: "absolute", inset: 0, m: "auto", fontSize: 36 }}
              />
            </Box>
            <Typography variant="h6">Vault unlocked</Typography>
            <Typography color="text.secondary">
              Downloading and decrypting your data. This can take a moment on a
              new device.
            </Typography>
          </Stack>
        )
      }
      footer={
        <PanelFooter>
          <LogoutButton />
          {failed && (
            <Button variant="contained" disableElevation onClick={onRetry}>
              Try again
            </Button>
          )}
        </PanelFooter>
      }
    />
  );
}

const RETRY_DELAY = 4000;

export default function VaultGate() {
  const dispatch = useDispatch();
  const phase = useSelector((state) => state.vault.phase);
  const slots = useSelector((state) => state.vault.slots);
  const error = useSelector((state) => state.vault.error);
  const shellAuthenticated = useSelector(
    (state) => state.user.shellAuthenticated
  );
  const hasAccount = useSelector(
    (state) => state.accounts.remote.length + state.accounts.local.length >= 1
  );
  const synced = useRef(false);
  const prompted = useRef(false);
  const retryTimer = useRef(null);
  // First load after an unlock: "loading", "error", or null when not shown.
  const [opening, setOpening] = useState(null);

  useEffect(() => {
    if (shellAuthenticated && phase === "idle") {
      dispatch(VaultActions.inspect());
    }
  }, [shellAuthenticated, phase]);

  // The first check fails when the app opens without a network. Try again once
  // the session is back.
  useEffect(() => {
    if (shellAuthenticated && phase === "error") {
      dispatch(VaultActions.inspect());
    }
  }, [shellAuthenticated]);

  // `retry` tries once more before it says anything: right after opening the app,
  // the network may not be back yet.
  const load = (inFront, retry = false) => {
    if (inFront) {
      setOpening("loading");
    }
    dispatch(UserActions.login())
      .then(() => setOpening(null))
      .catch((exception) => {
        console.error(exception);
        if (inFront) {
          setOpening("error");
          return;
        }
        if (retry) {
          retryTimer.current = setTimeout(() => load(false), RETRY_DELAY);
          return;
        }
        dispatch(
          AppActions.snackbar(
            "You are signed in, but your data could not be loaded.",
            "Try again",
            () => load(false)
          )
        );
      });
  };

  // Before the browser paints: the welcome screen must not show in between.
  useLayoutEffect(() => {
    if (!shellAuthenticated) {
      clearTimeout(retryTimer.current);
      prompted.current = false;
      setOpening(null);
      return;
    }
    if (["setup", "migrate", "unlock"].includes(phase)) {
      prompted.current = true;
    }
    if (phase !== "ready" || synced.current) {
      return;
    }
    synced.current = true;
    // With accounts already on screen, a reload refreshes them quietly.
    load(prompted.current || !hasAccount, true);
  }, [shellAuthenticated, phase]);

  const done = () => {};

  if (shellAuthenticated && phase === "ready" && opening) {
    return (
      <OpeningScreen failed={opening === "error"} onRetry={() => load(true)} />
    );
  }

  if (!shellAuthenticated || phase === "ready" || phase === "idle") {
    return null;
  }

  if (phase === "setup") {
    return <SetupScreen onDone={done} />;
  }
  if (phase === "migrate") {
    return <MigrateScreen onDone={done} />;
  }
  if (phase === "unlock") {
    return <UnlockScreen slots={slots} onDone={done} />;
  }
  if (phase === "error") {
    return (
      <VaultPanel
        title="Your vault"
        content={
          <PanelContent>
            <Alert severity="error">{error}</Alert>
          </PanelContent>
        }
        footer={
          <PanelFooter>
            <LogoutButton />
            <Button
              variant="contained"
              disableElevation
              onClick={() => dispatch(VaultActions.inspect())}
            >
              Try again
            </Button>
          </PanelFooter>
        }
      />
    );
  }

  return (
    <VaultPanel
      title="Your vault"
      isLoading
      content={
        <PanelContent>
          <Typography>Preparing your vault...</Typography>
        </PanelContent>
      }
    />
  );
}
