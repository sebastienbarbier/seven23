import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import List from "@mui/material/List";
import ListSubheader from "@mui/material/ListSubheader";
import Stack from "@mui/material/Stack";

import AppActions from "../../actions/AppActions";
import ServerActions from "../../actions/ServerActions";
import LegalNotices from "../login/LegalNotices";
import ServerForm from "../login/ServerForm";
import ShellSignIn from "../login/ShellSignIn";
import ServerSelector from "./servers/ServerSelector";

export default function SignInSignUp() {
  const dispatch = useDispatch();
  const server = useSelector((state) => state.server);
  const isLoading = useSelector((state) => state.state.isConnecting);
  const isConnected = useSelector((state) => state.server.isConnected);
  const isLogged = useSelector((state) => state.server.isLogged);

  useEffect(() => {
    dispatch(ServerActions.connect(server.url)).catch(() => {});
  }, []);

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
        <Container sx={{ pt: 1, pb: 3 }}>
          <Stack spacing={2} sx={{ maxWidth: 480 }}>
            {isLogged ? (
              <>
                <Alert severity="success">
                  You are signed in. An encrypted backup can sync with this
                  server.
                </Alert>
                <LegalNotices intro="Privacy and legal documents:" />
              </>
            ) : (
              <ShellSignIn />
            )}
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
          </Stack>
        </Container>
      )}
    </>
  );
}
