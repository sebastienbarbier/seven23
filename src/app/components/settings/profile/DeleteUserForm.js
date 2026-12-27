import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Alert from "@mui/material/Alert";
import Container from "@mui/material/Container";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import UserActions from "../../../actions/UserActions";
import { requestShellLogin } from "../../../shell/session";
import { clearDeviceVault, deviceVaultId } from "../../../vault/device";
import ModalLayoutComponent from "../../layout/ModalLayoutComponent";

export default function DeleteUserForm({ onSubmit, onClose }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const profile = useSelector((state) => state.user.profile);
  const shellUser = useSelector((state) => state.user.shellUser);
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState({});
  const [loading, setLoading] = useState(false);

  const deleteUserAccount = (event) => {
    if (event) {
      event.preventDefault();
    }
    if (confirm !== "DELETE") {
      setError({ confirm: "Type DELETE to confirm." });
      return;
    }
    setError({});
    setLoading(true);
    dispatch(UserActions.delete())
      .then(() => {
        clearDeviceVault(deviceVaultId(shellUser));
        return dispatch(UserActions.logout(true));
      })
      .then(() => {
        setLoading(false);
        onSubmit();
        navigate("/");
      })
      .catch((exception) => {
        const failure = exception || { detail: "Deletion failed." };
        if (failure.dataDeleted) {
          clearDeviceVault(deviceVaultId(shellUser));
          dispatch(UserActions.logout(true));
        }
        setLoading(false);
        setError(failure);
      });
  };

  return (
    <ModalLayoutComponent
      title={"Delete my user account"}
      isLoading={loading}
      content={
        <Container>
          <form onSubmit={deleteUserAccount}>
            <div className="form">
              <p>
                This permanently deletes your Seven23 data on this server and
                your Shellui account
                {profile && profile.email ? (
                  <>
                    {" "}
                    for <strong>{profile.email}</strong>
                  </>
                ) : null}
                . This cannot be undone.
              </p>
              {error.owner && <Alert severity="error">{error.owner}</Alert>}
              {error.reauth && (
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
                  {error.reauth}
                </Alert>
              )}
              {error.detail && (
                <Alert severity="error">{String(error.detail)}</Alert>
              )}
              <TextField
                label="Type DELETE to confirm"
                onChange={(event) => setConfirm(event.target.value)}
                value={confirm}
                fullWidth
                error={Boolean(error.confirm)}
                helperText={error.confirm}
                margin="normal"
              />
            </div>
          </form>
        </Container>
      }
      footer={
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <Button color="inherit" onClick={onClose}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={deleteUserAccount}>
            Delete account
          </Button>
        </Box>
      }
    />
  );
}
