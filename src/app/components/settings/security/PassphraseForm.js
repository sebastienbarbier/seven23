import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import VaultActions from "../../../actions/VaultActions";
import { requestShellLogin } from "../../../shell/session";
import { replaceSlots } from "../../../vault/replaceSlots";
import ModalLayoutComponent from "../../layout/ModalLayoutComponent";

const SAVE_ERROR =
  "The passphrase could not be saved. The server keeps your last unlock method.";

export default function PassphraseForm({ onSubmit, onClose }) {
  const dispatch = useDispatch();
  const cipher = useSelector((state) => state.user.cipher);
  const slots = useSelector((state) => state.vault.slots);
  const previous = slots.filter((slot) => slot.kind === "passphrase");
  const [passphrase, setPassphrase] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [error, setError] = useState("");
  const [reauth, setReauth] = useState("");
  const [loading, setLoading] = useState(false);

  const save = (event) => {
    if (event) {
      event.preventDefault();
    }
    if (passphrase.length < 12) {
      setFieldError("Use at least 12 characters.");
      return;
    }
    setLoading(true);
    setFieldError("");
    setError("");
    setReauth("");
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
        setLoading(false);
        dispatch(VaultActions.refreshSlots()).catch(() => {});
        if (result.ok) {
          onSubmit();
          return;
        }
        if (result.failure && result.failure.stepUp) {
          setReauth(
            result.cleaned
              ? "Sign in again before replacing the vault passphrase. Nothing was changed."
              : "Sign in again to remove the previous passphrase. The new one is saved. The previous one still works until then."
          );
          return;
        }
        setError((result.failure && result.failure.detail) || SAVE_ERROR);
      })
      .catch(() => {
        setLoading(false);
        setError(SAVE_ERROR);
      });
  };

  return (
    <ModalLayoutComponent
      title="Vault passphrase"
      isLoading={loading}
      content={
        <Container sx={{ pt: 2, pb: 3 }}>
          <form onSubmit={save}>
            <Stack spacing={2}>
              <Typography>
                A passphrase opens your vault on a new device, in every browser.
                {previous.length > 0 && " Saving replaces the current one."}
              </Typography>
              {error && <Alert severity="error">{error}</Alert>}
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
              <TextField
                type="password"
                label="New passphrase"
                autoComplete="new-password"
                value={passphrase}
                disabled={loading}
                onChange={(event) => setPassphrase(event.target.value)}
                error={Boolean(fieldError)}
                helperText={fieldError || "At least 12 characters."}
                fullWidth
              />
            </Stack>
          </form>
        </Container>
      }
      footer={
        <Stack
          direction="row"
          sx={{ width: "100%", justifyContent: "space-between" }}
        >
          <Button color="inherit" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disableElevation
            disabled={loading}
            onClick={save}
          >
            Save passphrase
          </Button>
        </Stack>
      }
    />
  );
}
