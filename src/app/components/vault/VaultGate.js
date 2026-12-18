import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import Container from "@mui/material/Container";
import FormControlLabel from "@mui/material/FormControlLabel";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import md5 from "blueimp-md5";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import UserActions from "../../actions/UserActions";
import VaultActions, { cipherUnlocksData } from "../../actions/VaultActions";
import { QrScanner } from "./KeyTransfer";
import { UPDATE_ENCRYPTION } from "../../constants";
import { generateMasterCipher, generateRecoveryKey } from "../../vault/crypto";
import { rekeyRemoteData } from "../../vault/rekey";
import { passkeyPrfAvailable } from "../../vault/passkey";

function RecoveryPanel({ recoveryKey, onConfirm }) {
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
    <Stack spacing={2}>
      <Typography>
        Save this recovery key somewhere safe. It is the backup for your
        encryption key. Seven23 cannot show it again, and the server never sees
        it.
      </Typography>
      <Typography
        sx={{
          fontFamily: "monospace",
          fontSize: "1.2rem",
          letterSpacing: "0.04em",
          wordBreak: "break-all",
        }}
      >
        {recoveryKey}
      </Typography>
      <Button startIcon={<ContentCopyIcon />} onClick={copy}>
        {copied ? "Copied" : "Copy recovery key"}
      </Button>
      <FormControlLabel
        control={<Checkbox checked={saved} onChange={() => setSaved(!saved)} />}
        label="I have saved this recovery key"
      />
      <Button
        variant="contained"
        disableElevation
        disabled={!saved}
        onClick={onConfirm}
      >
        Continue
      </Button>
    </Stack>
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

  const addPassphrase = () => {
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
    <Stack spacing={2}>
      <Typography>
        Add a way to unlock this device later. A passkey uses Touch ID, Face ID,
        or Windows Hello when the browser supports it. A vault passphrase works
        everywhere, including Firefox.
      </Typography>
      {error && <Alert severity="warning">{error}</Alert>}
      {prf && (
        <Button
          variant="contained"
          disableElevation
          disabled={busy}
          onClick={addPasskey}
        >
          Add a passkey
        </Button>
      )}
      <TextField
        type="password"
        label="Vault passphrase"
        value={passphrase}
        onChange={(event) => setPassphrase(event.target.value)}
        fullWidth
      />
      <Button
        variant={prf ? "text" : "contained"}
        disabled={busy}
        onClick={addPassphrase}
      >
        Save passphrase
      </Button>
    </Stack>
  );
}

function SetupScreen({ onDone }) {
  const dispatch = useDispatch();
  const [cipher] = useState(() => generateMasterCipher());
  const [recoveryKey] = useState(() => generateRecoveryKey());
  const [stage, setStage] = useState("show");
  const [error, setError] = useState("");

  const saveRecovery = () => {
    setError("");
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
      );
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Create your vault</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {stage === "show" ? (
        <RecoveryPanel recoveryKey={recoveryKey} onConfirm={saveRecovery} />
      ) : (
        <ProtectPanel
          cipher={cipher}
          recoveryKey={recoveryKey}
          onDone={onDone}
        />
      )}
    </Stack>
  );
}

function MigrateScreen({ knownCipher, onDone }) {
  const dispatch = useDispatch();
  const [password, setPassword] = useState("");
  const [pasted, setPasted] = useState("");
  const [cipher, setCipher] = useState(knownCipher || "");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [stage, setStage] = useState(knownCipher ? "checking" : "ask");
  const [error, setError] = useState("");

  const adopt = (candidate) => {
    const next = generateMasterCipher();
    setError("");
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

  const check = () => {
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
      );
  };

  return (
    <Stack spacing={2}>
      <Typography variant="h5">Unlock your existing data</Typography>
      <Typography>
        Seven23 checks that this key opens your data, then re-encrypts it with a
        new random key. The old password stays on this device.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {stage === "checking" && <Typography>Checking this device...</Typography>}
      {stage === "ask" && (
        <>
          <TextField
            type="password"
            label="Old Seven23 password"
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
          <Button variant="contained" disableElevation onClick={check}>
            Continue
          </Button>
        </>
      )}
      {stage === "show" && (
        <RecoveryPanel recoveryKey={recoveryKey} onConfirm={saveRecovery} />
      )}
      {stage === "protect" && (
        <ProtectPanel
          cipher={cipher}
          recoveryKey={recoveryKey}
          onDone={onDone}
        />
      )}
    </Stack>
  );
}

function UnlockScreen({ slots, onDone }) {
  const dispatch = useDispatch();
  const [passphrase, setPassphrase] = useState("");
  const [recovery, setRecovery] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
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
    <Stack spacing={2}>
      <Typography variant="h5">Unlock this device</Typography>
      <Typography>
        Your encryption key is not on this device yet. Unlock it once. It then
        stays on the device, including across token refreshes.
      </Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {scanning ? (
        <QrScanner onResult={acceptQr} onCancel={() => setScanning(false)} />
      ) : (
        <Button
          variant="outlined"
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
      {passkeys.map((slot) => (
        <Button
          key={slot.id}
          variant="contained"
          disableElevation
          disabled={busy}
          onClick={() => tryPasskey(slot)}
        >
          Unlock with {slot.label || "passkey"}
        </Button>
      ))}
      {passphrases.length > 0 && (
        <>
          <TextField
            type="password"
            label="Vault passphrase"
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
            fullWidth
          />
          <Button
            disabled={busy}
            onClick={() => trySecret(passphrases, passphrase, false)}
          >
            Unlock with passphrase
          </Button>
        </>
      )}
      {recoveries.length > 0 && (
        <>
          <TextField
            label="Recovery key"
            value={recovery}
            onChange={(event) => setRecovery(event.target.value)}
            fullWidth
            helperText="Use this if you do not have the passphrase or passkey."
          />
          <Button
            disabled={busy}
            onClick={() => trySecret(recoveries, recovery, true)}
          >
            Unlock with recovery key
          </Button>
        </>
      )}
    </Stack>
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
    dispatch(UserActions.login()).catch((exception) => {
      console.error(exception);
    });
  }, [shellAuthenticated, phase]);

  const done = () => {};

  if (!shellAuthenticated || phase === "ready" || phase === "idle") {
    return null;
  }

  let body = null;
  if (phase === "loading" || phase === "checking") {
    body = <Typography>Preparing your vault...</Typography>;
  } else if (phase === "setup") {
    body = <SetupScreen onDone={done} />;
  } else if (phase === "migrate") {
    body = <MigrateScreen knownCipher={knownCipher} onDone={done} />;
  } else if (phase === "unlock") {
    body = <UnlockScreen slots={slots} onDone={done} />;
  } else if (phase === "error") {
    body = (
      <Stack spacing={2}>
        <Alert severity="error">{error}</Alert>
        <Button onClick={() => dispatch(VaultActions.inspect())}>
          Try again
        </Button>
      </Stack>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        background: "var(--html-background-color, #fff)",
        overflow: "auto",
      }}
    >
      <Container sx={{ py: 4, maxWidth: 560 }}>{body}</Container>
    </div>
  );
}
