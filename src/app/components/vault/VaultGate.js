import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import md5 from "blueimp-md5";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";
import VaultActions, { cipherUnlocksData } from "../../actions/VaultActions";
import { QrScanner } from "./KeyTransfer";
import RecoveryKeyText from "./RecoveryKeyText";
import VaultPanel from "./VaultPanel";
import { UPDATE_ENCRYPTION } from "../../constants";
import { generateMasterCipher, generateRecoveryKey } from "../../vault/crypto";
import { rekeyRemoteData } from "../../vault/rekey";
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

function RecoveryPanel({ recoveryKey, error, busy, canLogout, onConfirm }) {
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
          {canLogout ? <LogoutButton disabled={busy} /> : <span />}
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
    dispatch(VaultActions.refreshSlots()).then(() => {
      dispatch({ type: UPDATE_ENCRYPTION, cipher });
      dispatch(VaultActions.cacheCipher(cipher, recoveryKey)).then(() => {
        dispatch(UserActions.update({ key_verified: true })).catch(() => {});
        onDone();
      });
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
        canLogout
        onConfirm={saveRecovery}
      />
    );
  }

  return (
    <ProtectPanel cipher={cipher} recoveryKey={recoveryKey} onDone={onDone} />
  );
}

function MigrateScreen({ knownCipher, onDone }) {
  const dispatch = useDispatch();
  const [password, setPassword] = useState("");
  const [pasted, setPasted] = useState("");
  const [cipher, setCipher] = useState(knownCipher || "");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [stage, setStage] = useState(knownCipher ? "checking" : "ask");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const adopt = (candidate) => {
    const next = generateMasterCipher();
    setError("");
    setStage("rekey");
    rekeyRemoteData(candidate, next)
      .then(() => {
        setCipher(next);
        setRecoveryKey(generateRecoveryKey());
        setStage("show");
      })
      .catch(() => {
        setStage("ask");
        setError(
          "The old key was checked, but the data could not be re-encrypted yet."
        );
      });
  };

  useEffect(() => {
    if (!knownCipher) {
      return;
    }
    cipherUnlocksData(knownCipher).then((result) => {
      if (result.ok && result.checked) {
        adopt(knownCipher);
      } else if (!result.checked) {
        setStage("ask");
        setError(
          "No encrypted data was found to check. Create a new vault instead."
        );
      } else {
        setStage("ask");
        setError("The key stored on this device does not open your data.");
      }
    });
  }, [knownCipher]);

  const check = (event) => {
    if (event) {
      event.preventDefault();
    }
    const candidate = pasted.trim() || md5(password);
    if (!candidate) {
      setError("Enter your old password or paste your saved encryption key.");
      return;
    }
    setError("");
    cipherUnlocksData(candidate).then((result) => {
      if (!result.checked) {
        setError(
          "No encrypted data was found. Create a new vault instead of reusing an unchecked key."
        );
        return;
      }
      if (!result.ok) {
        setError("That key does not decrypt your existing data.");
        return;
      }
      adopt(candidate);
    });
  };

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
    // The data already uses the new key, and nothing has stored it yet.
    // Leaving now would lose it, so this step has no logout.
    return (
      <RecoveryPanel
        recoveryKey={recoveryKey}
        error={error}
        busy={busy}
        onConfirm={saveRecovery}
      />
    );
  }

  if (stage === "protect") {
    return (
      <ProtectPanel cipher={cipher} recoveryKey={recoveryKey} onDone={onDone} />
    );
  }

  const working = stage !== "ask";
  return (
    <VaultPanel
      title="Unlock your data"
      isLoading={working}
      content={
        <PanelContent>
          <Typography>
            Seven23 checks that this key opens your data, then re-encrypts it
            with a new random key. The old password stays on this device.
          </Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {stage === "checking" && (
            <Typography>Checking this device...</Typography>
          )}
          {stage === "rekey" && (
            <Typography>
              Re-encrypting your data. Keep this page open.
            </Typography>
          )}
          {stage === "ask" && (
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
          <LogoutButton disabled={working} />
          <Button
            type="submit"
            form="vault-migrate-form"
            variant="contained"
            disableElevation
            disabled={working}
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

  const succeed = (cipher, recoveryKey) => {
    dispatch({ type: UPDATE_ENCRYPTION, cipher });
    dispatch(VaultActions.cacheCipher(cipher, recoveryKey)).then(onDone);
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
                  disabled={busy}
                >
                  Unlock with passphrase
                </Button>
              </Stack>
            </form>
          )}
          {recoveries.length > 0 && (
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
          )}
          <Divider>or</Divider>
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

export default function VaultGate() {
  const dispatch = useDispatch();
  const phase = useSelector((state) => state.vault.phase);
  const slots = useSelector((state) => state.vault.slots);
  const error = useSelector((state) => state.vault.error);
  const knownCipher = useSelector((state) => state.vault.knownCipher);
  const shellAuthenticated = useSelector(
    (state) => state.user.shellAuthenticated
  );
  const synced = useRef(false);

  useEffect(() => {
    if (shellAuthenticated && phase === "idle") {
      dispatch(VaultActions.inspect());
    }
  }, [shellAuthenticated, phase]);

  useEffect(() => {
    if (!shellAuthenticated || phase !== "ready" || synced.current) {
      return;
    }
    synced.current = true;
    const load = () => {
      dispatch(UserActions.login()).catch((exception) => {
        console.error(exception);
        dispatch(
          AppActions.snackbar(
            "You are signed in, but your data could not be loaded.",
            "Try again",
            load
          )
        );
      });
    };
    load();
  }, [shellAuthenticated, phase]);

  const done = () => {};

  if (!shellAuthenticated || phase === "ready" || phase === "idle") {
    return null;
  }

  if (phase === "setup") {
    return <SetupScreen onDone={done} />;
  }
  if (phase === "migrate") {
    return <MigrateScreen knownCipher={knownCipher} onDone={done} />;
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
