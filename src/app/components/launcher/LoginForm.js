import "./LoginForm.scss";

import StorageIcon from "@mui/icons-material/Storage";
import UploadFileIcon from "@mui/icons-material/UploadFile";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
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

import useRouteTitle from "../../hooks/useRouteTitle";
import ModalLayoutComponent from "../layout/ModalLayoutComponent";
import LegalNotices from "../login/LegalNotices";
import ShellSignIn from "../login/ShellSignIn";

export default function LoginForm(props) {
  const navigate = useNavigate();
  const titleObject = useRouteTitle();
  const server = useSelector((state) => state.server);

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
          <Container className="loginForm" sx={{ pb: 2 }}>
            <ShellSignIn showLegal={false} />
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
        <Stack spacing={1} sx={{ width: "100%", py: 0.5 }}>
          <LegalNotices />
          <Stack direction="row">
            <Button onClick={handleCancel} color="inherit">
              Cancel
            </Button>
          </Stack>
        </Stack>
      }
    />
  );
}
