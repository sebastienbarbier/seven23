import "./LoginForm.scss";

import StorageIcon from "@mui/icons-material/Storage";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Stack from "@mui/material/Stack";
import { useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";

import { requestShellLogin } from "../../shell/session";
import useRouteTitle from "../../hooks/useRouteTitle";
import ModalLayoutComponent from "../layout/ModalLayoutComponent";

export default function LoginForm(props) {
  const navigate = useNavigate();
  const titleObject = useRouteTitle();
  const server = useSelector((state) => state.server);
  const embedded = typeof window !== "undefined" && window.parent !== window;

  const signIn = () => {
    if (!requestShellLogin()) {
      return;
    }
  };

  const handleCancel = () => {
    if (props.onClose) {
      props.onClose();
    } else {
      navigate("/");
    }
  };

  return (
    <ModalLayoutComponent
      title={titleObject.title}
      content={
        <>
          <ListSubheader disableSticky={true} sx={{ pt: 0.5 }}>
            Connect to {server.name}
          </ListSubheader>
          <Container className="loginForm" sx={{ pb: 4 }}>
            <Stack spacing={2} sx={{ marginTop: 2 }}>
              <p>
                Sign in with your email. Shellui sends a magic link, and you can
                use GitHub. Apple, Microsoft, and Google appear here as soon as
                they are enabled for this server.
              </p>
              {!embedded && (
                <Alert severity="info">
                  Open Seven23 from the app host to sign in. A local account
                  still works without an account.
                </Alert>
              )}
              <Button
                variant="contained"
                disableElevation
                color="primary"
                fullWidth
                disabled={!embedded}
                onClick={signIn}
              >
                Sign in
              </Button>
            </Stack>
          </Container>
          {!props.onClose && (
            <>
              <List
                subheader={
                  <ListSubheader disableSticky={true}>Server</ListSubheader>
                }
              >
                <ListItemButton component={Link} to="/server">
                  <ListItemIcon>
                    <StorageIcon />
                  </ListItemIcon>
                  <ListItemText
                    primary="Change server"
                    secondary="Use your own instance"
                  />
                  <KeyboardArrowRight />
                </ListItemButton>
              </List>
              <List
                subheader={
                  <ListSubheader disableSticky={true}>
                    On device only
                  </ListSubheader>
                }
              >
                <ListItemButton component={Link} to="/import-account">
                  <ListItemIcon>
                    <UploadFileIcon />
                  </ListItemIcon>
                  <ListItemText
                    primary="Import .json file"
                    secondary="Use a backup generated previously by the application"
                  />
                  <KeyboardArrowRight />
                </ListItemButton>
              </List>
            </>
          )}
        </>
      }
      footer={
        <Stack direction="row" sx={{ width: "100%" }}>
          <Button onClick={handleCancel} color="inherit">
            Cancel
          </Button>
        </Stack>
      }
    />
  );
}
