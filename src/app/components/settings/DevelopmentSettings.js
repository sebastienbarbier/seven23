import moment from "moment";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemSecondaryAction from "@mui/material/ListItemSecondaryAction";
import ListItemText from "@mui/material/ListItemText";
import Switch from "@mui/material/Switch";

import BugReportIcon from "@mui/icons-material/BugReport";
import CachedIcon from "@mui/icons-material/Cached";
import ReportIcon from "@mui/icons-material/Report";
import TuneIcon from "@mui/icons-material/Tune";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";

import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";
import { isEmbeddedFrame } from "../../shell/loginBridge";
import { openShellSettings } from "../../shell/session";
import { checkForUpdate } from "../../utils/checkForUpdate";

const UPDATE_STATUS = {
  idle: "Ask the server for a newer version",
  checking: "Checking...",
  current: "You have the latest version",
  ready: "A new version is installed",
  unavailable: "This browser or build does not support updates",
  error: "The update could not be checked. Try again.",
};

export default function DevelopmentSettings() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const isLogged = useSelector((state) => state.server.isLogged);
  const update_available = useSelector((state) => state.state.cacheDidUpdate);
  const isBackedUpKey = useSelector(
    (state) => state?.user?.profile?.profile?.key_verified == true
  );

  const testSnackbar = () => {
    dispatch(AppActions.snackbar("TEST"));
  };

  const setBackupKeyToFalse = () => {
    dispatch(UserActions.setBackupKey(false));
  };

  const setUpdateMessage = () => {
    dispatch(AppActions.setUpdateMessage(!update_available));
  };

  const [updateStatus, setUpdateStatus] = useState("idle");

  const checkForUpdates = () => {
    if (updateStatus === "ready") {
      AppActions.reload();
      return;
    }
    setUpdateStatus("checking");
    checkForUpdate(navigator.serviceWorker).then(setUpdateStatus);
  };

  return (
    <div className="layout_content wrapperMobile">
      <List>
        <ListItem>
          <ListItemText
            primary="Build date"
            secondary={
              process.env.BUILD_DATE
                ? moment(process.env.BUILD_DATE).toString()
                : "NC"
            }
          />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Commit number"
            secondary={
              process.env.GIT_COMMIT
                ? JSON.stringify(`${process.env.GIT_COMMIT}`)
                : "NC"
            }
          />
        </ListItem>

        <Divider />
        <ListItemButton
          disabled={updateStatus === "checking"}
          onClick={() => checkForUpdates()}
          id="cy_check_update"
        >
          <ListItemIcon>
            {updateStatus === "checking" ? (
              <CircularProgress size={24} />
            ) : (
              <CachedIcon />
            )}
          </ListItemIcon>
          <ListItemText
            primary={
              updateStatus === "ready"
                ? "Restart to update"
                : "Check for update"
            }
            secondary={UPDATE_STATUS[updateStatus]}
          />
        </ListItemButton>
        <ListItemButton
          disabled={!isEmbeddedFrame()}
          onClick={() => openShellSettings()}
          id="cy_shellui_settings"
        >
          <ListItemIcon>
            <TuneIcon />
          </ListItemIcon>
          <ListItemText
            primary="Open Shellui settings"
            secondary="Settings of the shell that hosts Seven23"
          />
        </ListItemButton>
        <Divider />
        <ListItemButton onClick={() => window.method.does.not.exist()}>
          <ListItemIcon>
            <BugReportIcon />
          </ListItemIcon>
          <ListItemText
            primary="Generate fake exception"
            secondary="Useful to test error handling and reporting"
          />
        </ListItemButton>
        <ListItemButton onClick={() => navigate("/crash")}>
          <ListItemIcon>
            <ReportIcon />
          </ListItemIcon>
          <ListItemText
            primary="Show report bug screen"
            secondary="Display the Bug report"
          />
        </ListItemButton>
        <Divider />
        <ListItemButton onClick={() => testSnackbar()}>
          <ListItemText primary="Show snackbar" secondary="Open a snackbar" />
        </ListItemButton>
        <ListItemButton
          disabled={!isLogged}
          onClick={() => setBackupKeyToFalse()}
        >
          <ListItemText
            primary="Set backed up key to false"
            secondary={`Current value is ${
              isLogged ? isBackedUpKey : "not logged in"
            }`}
          />
        </ListItemButton>
        <ListItemButton disabled={!isLogged} onClick={() => setUpdateMessage()}>
          <ListItemText
            primary="Toggle update message"
            secondary={"Allow to test UI on dashboard with alert message"}
          />
          <ListItemSecondaryAction>
            <Switch
              edge="end"
              onClick={(event) => event.stopPropagation()}
              onChange={() => setUpdateMessage()}
              checked={update_available}
            />
          </ListItemSecondaryAction>
        </ListItemButton>
      </List>
    </div>
  );
}
