import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import Box from "@mui/material/Box";
import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemSecondaryAction from "@mui/material/ListItemSecondaryAction";
import ListItemText from "@mui/material/ListItemText";

import DeleteForever from "@mui/icons-material/DeleteForever";
import ExitToApp from "@mui/icons-material/ExitToApp";
import RefreshIcon from "@mui/icons-material/Refresh";
import Divider from "@mui/material/Divider";
import Switch from "@mui/material/Switch";

import DeveloperModeIcon from "@mui/icons-material/DeveloperMode";
import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";

import package_json from "../../../../package.json";
import LegalNotices from "../login/LegalNotices";

export default function AppSettings() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const isDeveloper = useSelector((state) => state.app.isDeveloper);

  const toggle_developer_mode = () => {
    dispatch(AppActions.toggleDeveloperMode());
  };

  return (
    <div className="layout_content wrapperMobile">
      <List>
        <ListItem>
          <ListItemText primary="Version" secondary={package_json.version} />
        </ListItem>
        <Divider />
        <ListItemButton onClick={() => toggle_developer_mode()}>
          <ListItemIcon>
            <DeveloperModeIcon />
          </ListItemIcon>
          <ListItemText
            primary="Enable Developer mode"
            secondary="Only use if you know what you are doing"
          />
          <ListItemSecondaryAction>
            <Switch
              edge="end"
              onClick={(event) => event.stopPropagation()}
              onChange={toggle_developer_mode}
              checked={isDeveloper}
            />
          </ListItemSecondaryAction>
        </ListItemButton>
        <Divider />
        <ListItemButton onClick={() => AppActions.reload()}>
          <ListItemIcon>
            <RefreshIcon />
          </ListItemIcon>
          <ListItemText
            primary="Force reload"
            secondary="Reload current page"
          />
        </ListItemButton>
        <ListItemButton onClick={() => dispatch(UserActions.logout(true))}>
          <ListItemIcon>
            <ExitToApp />
          </ListItemIcon>
          <ListItemText
            primary="Force logout"
            secondary="Will ignore sync status"
          />
        </ListItemButton>
        <ListItemButton
          onClick={() =>
            dispatch(AppActions.reset()).then(() => {
              navigate("/");
            })
          }
        >
          <ListItemIcon>
            <DeleteForever />
          </ListItemIcon>
          <ListItemText
            primary="Reset the app"
            secondary="Full reset of the app on your device"
          />
        </ListItemButton>
      </List>
      <Box sx={{ px: 2, pb: 3 }}>
        <LegalNotices intro="Privacy and legal documents:" />
      </Box>
    </div>
  );
}
