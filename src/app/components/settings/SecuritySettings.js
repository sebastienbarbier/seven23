import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import KeyIcon from "@mui/icons-material/Key";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import moment from "moment";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import UserActions from "../../actions/UserActions";
import VaultActions from "../../actions/VaultActions";
import { slotDeleteFailure } from "../../shell/errors";
import { requestShellLogin } from "../../shell/session";
import { clearDeviceKey, deviceVaultId } from "../../vault/device";
import { generateRecoveryKey } from "../../vault/crypto";
import { passkeyPrfAvailable } from "../../vault/passkey";
import { replaceSlots } from "../../vault/replaceSlots";
import { LinkDeviceButton } from "../vault/KeyTransfer";

export default function SecuritySettings() {
  const dispatch = useDispatch();
  const cipher = useSelector((state) => state.user?.cipher);
  const shellUser = useSelector((state) => state.user?.shellUser);
  const isLogged = useSelector((state) => state.server.isLogged);
  const slots = useSelector((state) => state.vault.slots);
  const showSaveKeyAlert = useSelector(
    (state) => state?.user?.profile?.profile?.key_verified == false
  );
  const userId = deviceVaultId(shellUser);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [reauth, setReauth] = useState("");
  const [prf, setPrf] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isLogged) {
      dispatch(VaultActions.refreshSlots()).catch(() => {});
    }
    passkeyPrfAvailable().then(setPrf);
  }, [isLogged]);

  const copyKey = () => {
    if (recoveryKey && navigator.clipboard) {
      navigator.clipboard.writeText(recoveryKey).then(() => {
        setMessage("Recovery key copied. The clipboard will be cleared.");
        setTimeout(() => {
          navigator.clipboard.writeText("").catch(() => {});
        }, 30000);
      });
    }
  };

  const downloadAsFile = () => {
    const dataStr =
      "data:text/plain;charset=utf-8," + encodeURIComponent(recoveryKey);
    const date = moment().format("YYYY_MM_DD");
    const dlElement = document.getElementById("downloadAnchorElem");
    dlElement.setAttribute("href", dataStr);
    dlElement.setAttribute("download", `seven23_recovery_key_${date}.txt`);
    dlElement.click();
  };

  const issueRecovery = () => {
    if (!cipher) {
      setError(
        "Unlock the vault on this device before creating a recovery key."
      );
      return;
    }
    setBusy(true);
    setError("");
    setReauth("");
    const next = generateRecoveryKey();
    const previous = slots.filter((slot) => slot.kind === "recovery_key");
    replaceSlots({
      previous,
      create: () =>
        dispatch(
          VaultActions.enrollSecretSlot(
            cipher,
            next,
            "recovery_key",
            "Recovery key"
          )
        ),
      remove: (id) => dispatch(VaultActions.removeSlot(id)),
    })
      .then((result) => {
        setBusy(false);
        dispatch(VaultActions.refreshSlots());
        if (result.ok) {
          setRecoveryKey(next);
          setMessage(
            "New recovery key created. Save it now. It will not be shown again. The previous one no longer works."
          );
          dispatch(UserActions.update({ key_verified: false })).catch(() => {});
          return;
        }
        if (result.failure && result.failure.stepUp && result.cleaned) {
          setReauth(
            "Sign in again before replacing the recovery key. Nothing was changed."
          );
          return;
        }
        if (result.failure && result.failure.stepUp && result.created) {
          setRecoveryKey(next);
          setReauth(
            "Sign in again to remove the previous recovery key. Save this new key now. The previous one still works until then."
          );
          dispatch(UserActions.update({ key_verified: false })).catch(() => {});
          return;
        }
        setError(
          (result.failure && result.failure.detail) ||
            "The recovery key could not be replaced."
        );
      })
      .catch(() => {
        setBusy(false);
        setError("The recovery key could not be replaced.");
      });
  };

  const confirmSaved = () => {
    dispatch(UserActions.update({ key_verified: true }))
      .then(() => {
        setRecoveryKey("");
        setMessage("Backup marked as saved. The key is no longer on screen.");
      })
      .catch(() => setError("Could not update your profile."));
  };

  const addPasskey = () => {
    setBusy(true);
    setError("");
    dispatch(VaultActions.enrollPasskeySlot(cipher, "Passkey"))
      .then(() => dispatch(VaultActions.refreshSlots()))
      .then(() => {
        setMessage("Passkey added.");
        setBusy(false);
      })
      .catch((exception) => {
        setBusy(false);
        setError(
          (exception && exception.message) || "Passkey setup did not finish."
        );
      });
  };

  const savePassphrase = () => {
    if (passphrase.length < 12) {
      setError("Use at least 12 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setReauth("");
    const previous = slots.filter((slot) => slot.kind === "passphrase");
    replaceSlots({
      previous,
      create: () =>
        dispatch(
          VaultActions.enrollSecretSlot(
            cipher,
            passphrase,
            "passphrase",
            "Vault passphrase"
          )
        ),
      remove: (id) => dispatch(VaultActions.removeSlot(id)),
    })
      .then((result) => {
        setBusy(false);
        dispatch(VaultActions.refreshSlots());
        if (result.ok) {
          setPassphrase("");
          setMessage("Vault passphrase saved.");
          return;
        }
        if (result.failure && result.failure.stepUp && result.cleaned) {
          setReauth(
            "Sign in again before replacing the vault passphrase. Nothing was changed."
          );
          return;
        }
        if (result.failure && result.failure.stepUp) {
          setReauth(
            "Sign in again to remove the previous passphrase. The new one is saved. The previous one still works until then."
          );
          return;
        }
        setError(
          (result.failure && result.failure.detail) ||
            "The passphrase could not be saved. The server keeps your last unlock method."
        );
      })
      .catch(() => {
        setBusy(false);
        setError(
          "The passphrase could not be saved. The server keeps your last unlock method."
        );
      });
  };

  const remove = (slot) => {
    setError("");
    setReauth("");
    dispatch(VaultActions.removeSlot(slot.id))
      .then(() => setMessage("Removed " + (slot.label || slot.kind) + "."))
      .catch((error) => {
        const failure = slotDeleteFailure(error);
        if (failure.stepUp) {
          setReauth(failure.reauth);
          return;
        }
        setError(failure.detail);
      });
  };

  if (!isLogged) {
    return (
      <Container sx={{ pt: 2 }}>
        <Typography variant="h5" sx={{ pb: 2 }}>
          Security
        </Typography>
        <Typography>
          Accounts kept only on this device are not sent to a server. Sign in
          when you want an encrypted backup.
        </Typography>
      </Container>
    );
  }

  return (
    <Container sx={{ pt: 2, pb: 4 }}>
      <Typography variant="h5" sx={{ pb: 2 }} className="hideMobile">
        Vault
      </Typography>
      <Typography sx={{ opacity: 0.8, pb: 2 }}>
        Your encryption key stays on this device. The server only stores wrapped
        copies. A recovery key, a passkey, or a vault passphrase can open it on
        a new device.
      </Typography>
      {showSaveKeyAlert && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Save your recovery key, then confirm the backup.
          <Box sx={{ pt: 1 }}>
            <Button color="inherit" size="small" onClick={confirmSaved}>
              I saved my recovery key
            </Button>
          </Box>
        </Alert>
      )}
      {recoveryKey && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Save this recovery key now. It leaves this screen when you confirm.
          <Box sx={{ pt: 1, fontFamily: "monospace" }}>{recoveryKey}</Box>
        </Alert>
      )}
      {reauth && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => requestShellLogin()}
            >
              Sign in again
            </Button>
          }
        >
          {reauth}
        </Alert>
      )}
      {message && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {message}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <Box className="securitySettings">
        <List>
          <ListItem>
            <ListItemIcon>
              <KeyIcon />
            </ListItemIcon>
            <ListItemText
              primary="Recovery key"
              secondary="Shown once when you create it. It is not kept on this device."
            />
          </ListItem>
        </List>
        <Stack direction="row" spacing={1} sx={{ pb: 2 }}>
          <Button
            size="small"
            startIcon={<ContentCopyIcon />}
            disabled={!recoveryKey}
            onClick={copyKey}
          >
            Copy
          </Button>
          <Button
            size="small"
            startIcon={<DownloadIcon />}
            disabled={!recoveryKey}
            onClick={downloadAsFile}
          >
            Download
          </Button>
          <Button
            size="small"
            disabled={busy}
            onClick={() =>
              clearDeviceKey(userId).then(() =>
                setMessage("This device is locked.")
              )
            }
          >
            Lock this device
          </Button>
          <Button
            size="small"
            disabled={busy || !cipher}
            onClick={issueRecovery}
          >
            {recoveryKey
              ? "Create a new recovery key"
              : "Create a recovery key"}
          </Button>
        </Stack>
      </Box>
      <Typography variant="h6" sx={{ pt: 2, pb: 1 }}>
        Unlock methods
      </Typography>
      <List>
        {slots.map((slot) => (
          <ListItem
            key={slot.id}
            secondaryAction={
              <Button color="inherit" onClick={() => remove(slot)}>
                Remove
              </Button>
            }
          >
            <ListItemText
              primary={slot.label || slot.kind}
              secondary={slot.kind}
            />
          </ListItem>
        ))}
      </List>
      <Stack spacing={2} sx={{ pt: 1, maxWidth: 420 }}>
        {prf && (
          <Button
            variant="contained"
            disableElevation
            disabled={busy || !cipher}
            onClick={addPasskey}
          >
            Add a passkey
          </Button>
        )}
        <TextField
          type="password"
          label="New vault passphrase"
          value={passphrase}
          onChange={(event) => setPassphrase(event.target.value)}
          helperText="Replaces the current passphrase. Works in every browser."
          fullWidth
        />
        <Button disabled={busy || !cipher} onClick={savePassphrase}>
          Save passphrase
        </Button>
      </Stack>
      <LinkDeviceButton cipher={cipher} />
      <a id="downloadAnchorElem"></a>
    </Container>
  );
}
