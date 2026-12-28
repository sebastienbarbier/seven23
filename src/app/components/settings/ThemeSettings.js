import { useDispatch, useSelector } from "react-redux";

import List from "@mui/material/List";
import ListItemSecondaryAction from "@mui/material/ListItemSecondaryAction";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Switch from "@mui/material/Switch";

import AppActions from "../../actions/AppActions";
import { useThemeSwitch } from "../../hooks/useThemeSwitch";

export default function ThemeSettings() {
  const dispatch = useDispatch();
  const { theme, switchTheme } = useThemeSwitch();
  const isConfidential = useSelector((state) => state.app.isConfidential);

  const _switchVisibility = () => {
    dispatch(AppActions.setConfidential(!isConfidential));
  };

  return (
    <div className="layout_content wrapperMobile">
      <List className="wrapperMobile">
        <ListSubheader disableSticky={true}>Theme</ListSubheader>
        <ListItemButton onClick={switchTheme}>
          <ListItemText primary="Dark mode" />
          <ListItemSecondaryAction>
            <Switch
              edge="end"
              onClick={(event) => event.stopPropagation()}
              onChange={switchTheme}
              checked={theme === "dark"}
            />
          </ListItemSecondaryAction>
        </ListItemButton>
        <ListSubheader disableSticky={true}>Confidentiality</ListSubheader>
        <ListItemButton onClick={() => _switchVisibility()}>
          <ListItemText
            primary="Hide amounts"
            secondary="Blur numbers to show the app without informations"
          />
          <ListItemSecondaryAction>
            <Switch
              edge="end"
              onClick={(event) => event.stopPropagation()}
              onChange={_switchVisibility}
              checked={isConfidential}
            />
          </ListItemSecondaryAction>
        </ListItemButton>
      </List>
    </div>
  );
}
