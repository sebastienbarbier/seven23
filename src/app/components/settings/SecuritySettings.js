import AddIcon from "@mui/icons-material/Add";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import FingerprintIcon from "@mui/icons-material/Fingerprint";
import KeyIcon from "@mui/icons-material/Key";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
import LockIcon from "@mui/icons-material/Lock";
import LockOpenIcon from "@mui/icons-material/LockOpen";
import PasswordIcon from "@mui/icons-material/Password";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Divider from "@mui/material/Divider";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import moment from "moment";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";
import VaultActions from "../../actions/VaultActions";
import { slotDeleteFailure } from "../../shell/errors";
import { requestShellLogin } from "../../shell/session";
import { clearDeviceKey, deviceVaultId } from "../../vault/device";
import { generateRecoveryKey } from "../../vault/crypto";
import { passkeyPrfAvailable } from "../../vault/passkey";
import { replaceSlots } from "../../vault/replaceSlots";
import { LinkDevice } from "../vault/KeyTransfer";
import RecoveryKeyText from "../vault/RecoveryKeyText";
import PassphraseForm from "./security/PassphraseForm";

const SLOT_KINDS = {
  recovery_key: {
    name: "Recovery key",
    description: "The backup you keep somewhere safe",
    icon: <KeyIcon />,
  },
  passkey_prf: {
    name: "Passkey",
    description: "Touch ID, Face ID, or Windows Hello",
    icon: <FingerprintIcon />,
  },
  passphrase: {
    name: "Vault passphrase",
    description: "Works in every browser",
    icon: <PasswordIcon />,
  },
};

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

  const editPassphrase = () => {
    setError("");
    setReauth("");
    dispatch(
      AppActions.openModal(
        <PassphraseForm
          onSubmit={() => {
            dispatch(AppActions.closeModal());
            setMessage("Vault passphrase saved.");
          }}
          onClose={() => dispatch(AppActions.closeModal())}
        />
      )
    );
  };

  // The key has to leave memory as well, so the page restarts on the unlock panel.
  const lockDevice = () => {
    setBusy(true);
    clearDeviceKey(userId)
      .then(() => AppActions.reload())
      .catch(() => {
        setBusy(false);
        setError("This device could not be locked.");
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
        <Typography>
          Accounts kept only on this device are not sent to a server. Sign in
          when you want an encrypted backup.
        </Typography>
      </Container>
    );
  }

  const hasRecoveryKey = slots.some((slot) => slot.kind === "recovery_key");
  const hasPassphrase = slots.some((slot) => slot.kind === "passphrase");
  const locked = busy || !cipher;

  return (
    <div>
      <Stack spacing={2} sx={{ px: 2, pt: 2 }}>
        <Typography sx={{ opacity: 0.8 }}>
          Your data is encrypted before it leaves this device, and the server
          never sees your key. Keep at least one way to open your vault
          somewhere else, in case you lose this device.
        </Typography>
        {!cipher && (
          <Alert
            severity="info"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => dispatch(VaultActions.requestUnlock())}
                id="cy_unlock_vault"
              >
                Unlock
              </Button>
            }
          >
            Unlock your vault to change these settings.
          </Alert>
        )}
        {showSaveKeyAlert && !recoveryKey && (
          <Alert
            severity="warning"
            action={
              <Button color="inherit" size="small" onClick={confirmSaved}>
                I saved it
              </Button>
            }
          >
            Your recovery key is not confirmed as saved. If you do not have it,
            create a new one.
          </Alert>
        )}
        {reauth && (
          <Alert
            severity="warning"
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
        {message && <Alert severity="success">{message}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>

      <List
        subheader={<ListSubheader disableSticky={true}>Recovery</ListSubheader>}
      >
        <ListItemButton disabled={locked} onClick={issueRecovery}>
          <ListItemIcon>
            <KeyIcon />
          </ListItemIcon>
          <ListItemText
            primary={
              hasRecoveryKey
                ? "Replace the recovery key"
                : "Create a recovery key"
            }
            secondary={
              hasRecoveryKey
                ? "The current key stops working. The new one is shown once."
                : "Opens your vault if you lose every device. Shown once."
            }
          />
          <KeyboardArrowRight />
        </ListItemButton>
        {recoveryKey && (
          <Stack spacing={2} sx={{ px: 2, py: 1, maxWidth: 480 }}>
            <RecoveryKeyText value={recoveryKey} />
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
              <Button startIcon={<ContentCopyIcon />} onClick={copyKey}>
                Copy
              </Button>
              <Button startIcon={<DownloadIcon />} onClick={downloadAsFile}>
                Download
              </Button>
              <Button
                variant="contained"
                disableElevation
                onClick={confirmSaved}
              >
                I saved it
              </Button>
            </Stack>
          </Stack>
        )}
      </List>
      <Divider />

      <List
        subheader={
          <ListSubheader disableSticky={true}>Ways to unlock</ListSubheader>
        }
      >
        {slots.map((slot) => {
          const kind = SLOT_KINDS[slot.kind] || {};
          return (
            <ListItem
              key={slot.id}
              secondaryAction={
                <Button
                  color="inherit"
                  size="small"
                  aria-label={"Remove " + (slot.label || kind.name)}
                  onClick={() => remove(slot)}
                >
                  Remove
                </Button>
              }
            >
              <ListItemIcon>{kind.icon || <LockOpenIcon />}</ListItemIcon>
              <ListItemText
                primary={slot.label || kind.name || slot.kind}
                secondary={kind.description}
                sx={{ pr: 5 }}
              />
            </ListItem>
          );
        })}
        <ListItemButton disabled={locked} onClick={editPassphrase}>
          <ListItemIcon>
            {hasPassphrase ? <EditIcon /> : <AddIcon />}
          </ListItemIcon>
          <ListItemText
            primary={
              hasPassphrase ? "Change the passphrase" : "Set a passphrase"
            }
          />
          <KeyboardArrowRight />
        </ListItemButton>
        {prf && (
          <ListItemButton disabled={locked} onClick={addPasskey}>
            <ListItemIcon>
              <AddIcon />
            </ListItemIcon>
            <ListItemText primary="Add a passkey" />
            <KeyboardArrowRight />
          </ListItemButton>
        )}
      </List>
      <Divider />

      <List
        subheader={<ListSubheader disableSticky={true}>Devices</ListSubheader>}
      >
        <LinkDevice cipher={cipher} />
        <ListItemButton disabled={busy} onClick={lockDevice}>
          <ListItemIcon>
            <LockIcon />
          </ListItemIcon>
          <ListItemText
            primary="Lock this device"
            secondary="Removes the key from this device. You need a way to unlock to come back."
          />
        </ListItemButton>
      </List>
      <a id="downloadAnchorElem"></a>
    </div>
  );
}
