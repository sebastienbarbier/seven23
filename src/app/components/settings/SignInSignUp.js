import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListSubheader from "@mui/material/ListSubheader";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import AppActions from "../../actions/AppActions";
import ServerActions from "../../actions/ServerActions";
import { requestShellLogin } from "../../shell/session";
import ServerForm from "../login/ServerForm";
import TermsAndConditions from "../login/TermsAndConditions";
import ServerSelector from "./servers/ServerSelector";

export default function SignInSignUp() {
  const dispatch = useDispatch();
  const server = useSelector((state) => state.server);
  const isLoading = useSelector((state) => state.state.isConnecting);
  const isConnected = useSelector((state) => state.server.isConnected);
  const embedded = typeof window !== "undefined" && window.parent !== window;

  useEffect(() => {
    dispatch(ServerActions.connect(server.url)).catch(() => {});
  }, []);

  const signIn = () => {
    requestShellLogin();
  };

  return (
    <>
      <List>
        <ListSubheader disableSticky={true}>Servers</ListSubheader>
      </List>
      <ServerSelector />
      <List>
        <ListSubheader disableSticky={true}>
          Connected to {server.name}
        </ListSubheader>
      </List>
      {!isConnected && isLoading && (
        <Container>
          <LinearProgress />
        </Container>
      )}
      {!isConnected && !isLoading && (
        <Container>
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={() => dispatch(ServerActions.connect(server.url))}
              >
                Try again
              </Button>
            }
          >
            Connection to {server.url} failed
          </Alert>
        </Container>
      )}
      {isConnected && (
        <Container sx={{ pt: 1 }}>
          <Stack spacing={2} sx={{ maxWidth: 420 }}>
            <Typography>
              Sign in to sync an encrypted backup between devices. Shellui uses
              your email. GitHub is available too, and Apple, Microsoft, and
              Google show up when this server enables them.
            </Typography>
            {!embedded && (
              <Alert severity="info">
                Sign-in opens in the Shellui host. Use a local account if you
                are viewing the app on its own.
              </Alert>
            )}
            <Button
              variant="contained"
              disableElevation
              disabled={!embedded}
              onClick={signIn}
            >
              Sign in
            </Button>
            <Button
              onClick={() =>
                dispatch(
                  AppActions.openModal(
                    <ServerForm
                      onSubmit={() => dispatch(AppActions.closeModal())}
                      onClose={() => dispatch(AppActions.closeModal())}
                    />
                  )
                )
              }
            >
              Use another server
            </Button>
            <Typography sx={{ fontSize: "0.8em", opacity: 0.8 }}>
              By signing in, you agree to {server.name}&apos;s{" "}
              <a
                href="#"
                onClick={(event) => {
                  event.preventDefault();
                  dispatch(
                    AppActions.openModal(
                      <TermsAndConditions
                        onClose={() => dispatch(AppActions.closeModal())}
                      />
                    )
                  );
                }}
              >
                <strong>Terms and Conditions</strong> and{" "}
                <strong>Privacy Statement</strong>
              </a>
              .
            </Typography>
          </Stack>
        </Container>
      )}
    </>
  );
}
