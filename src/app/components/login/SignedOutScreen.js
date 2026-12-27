import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useDispatch, useSelector } from "react-redux";

import AccountsActions from "../../actions/AccountsActions";
import UserActions from "../../actions/UserActions";
import { requestShellLogout } from "../../shell/session";
import ModalLayoutComponent from "../layout/ModalLayoutComponent";
import ShellSignIn from "./ShellSignIn";

function pendingChanges(count) {
  return count === 1 ? "1 change" : `${count} changes`;
}

function OtherUser({ email }) {
  const dispatch = useDispatch();
  const pending = useSelector((state) => state.sync.counter || 0);

  return (
    <ModalLayoutComponent
      showHeader
      title="Another user's data"
      content={
        <Container sx={{ pt: 2, pb: 3 }}>
          <Stack spacing={2} id="cy_other_user">
            <Typography>
              You signed in{email ? ` as ${email}` : ""}, but the accounts on
              this device belong to another user. Remove them to continue, or
              log out and sign in with the other email address.
            </Typography>
            {pending > 0 && (
              <Alert severity="warning">
                {pendingChanges(pending)} made on this device never synced.
                Removing the data deletes them for good.
              </Alert>
            )}
          </Stack>
        </Container>
      }
      footer={
        <Stack
          direction="row"
          spacing={2}
          sx={{ width: "100%", justifyContent: "space-between" }}
        >
          <Button color="inherit" onClick={requestShellLogout}>
            Log out
          </Button>
          <Button
            variant="contained"
            disableElevation
            color={pending > 0 ? "error" : "primary"}
            onClick={() => dispatch(UserActions.replaceUser())}
          >
            Remove and continue
          </Button>
        </Stack>
      }
    />
  );
}

/** Takes the place of the app while its synced accounts have no session. */
export default function SignedOutScreen() {
  const dispatch = useDispatch();
  const otherUser = useSelector((state) => state.user.otherUser);
  const pending = useSelector((state) => state.sync.counter || 0);
  const local = useSelector((state) => state.accounts.local[0]);
  const email = useSelector(
    (state) => state.user.profile && state.user.profile.email
  );

  if (otherUser) {
    return <OtherUser email={otherUser === true ? "" : otherUser} />;
  }

  return (
    <ModalLayoutComponent
      showHeader
      title="Sign in again"
      content={
        <Container sx={{ pt: 2, pb: 3 }}>
          <Stack spacing={2} id="cy_signed_out">
            <Typography>
              You are signed out. Sign in{email ? ` with ${email}` : ""} to see
              your accounts and sync your transactions.
            </Typography>
            {pending > 0 && (
              <Alert severity="info">
                {pendingChanges(pending)} saved on this device will sync after
                you sign in.
              </Alert>
            )}
            <ShellSignIn hideIntro />
          </Stack>
        </Container>
      }
      footer={
        <Stack
          direction="row"
          spacing={2}
          sx={{ width: "100%", justifyContent: "space-between" }}
        >
          <Button
            color="inherit"
            onClick={() => dispatch(UserActions.logout())}
            id="cy_remove_data"
          >
            Remove data from this device
          </Button>
          {local && (
            <Button
              onClick={() => dispatch(AccountsActions.switchAccount(local))}
            >
              Open {local.name}
            </Button>
          )}
        </Stack>
      }
    />
  );
}
