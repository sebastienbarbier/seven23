/**
 * In this file, we create a React component
 * which incorporates components provided by Material-UI.
 */
import { useDispatch, useSelector } from "react-redux";

import AppActions from "../../actions/AppActions";

import List from "@mui/material/List";
import ListItem from "@mui/material/ListItem";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";

import Divider from "@mui/material/Divider";

import DeleteForever from "@mui/icons-material/DeleteForever";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";

import AvatarForm from "../settings/profile/AvatarForm";
import DeleteUserForm from "../settings/profile/DeleteUserForm";
import FirstNameForm from "../settings/profile/FirstNameForm";

export default function ProfileSettings(props) {
  const profile = useSelector((state) => state.user.profile);
  const dispatch = useDispatch();

  const _editFirstName = () => {
    dispatch(
      AppActions.openModal(
        <FirstNameForm
          onSubmit={() => dispatch(AppActions.closeModal())}
          onClose={() => dispatch(AppActions.closeModal())}
        />
      )
    );
  };

  const _editAvatar = () => {
    dispatch(
      AppActions.openModal(
        <AvatarForm
          avatar={profile.profile.avatar}
          onSubmit={() => dispatch(AppActions.closeModal())}
          onClose={() => dispatch(AppActions.closeModal())}
        />
      )
    );
  };

  const _deleteUser = () => {
    dispatch(
      AppActions.openModal(
        <DeleteUserForm
          onSubmit={() => dispatch(AppActions.closeModal())}
          onClose={() => dispatch(AppActions.closeModal())}
        />
      )
    );
  };

  const avatars = {
    NONE: "None",
    GRAVATAR: "Gravatar",
    NOMADLIST: "Nomads",
  };

  return (
    <>
      {profile && (
        <List className="wrapperMobile">
          <ListItemButton onClick={_editFirstName}>
            <ListItemText primary="First name" secondary={profile.first_name} />
            <KeyboardArrowRight />
          </ListItemButton>
          <ListItem>
            <ListItemText primary="Email" secondary={profile.email} />
          </ListItem>
          <ListItemButton onClick={_editAvatar}>
            <ListItemText
              primary="Avatar"
              secondary={
                profile.profile && profile.profile.avatar
                  ? avatars[profile.profile.avatar]
                  : "None"
              }
            />
            <KeyboardArrowRight />
          </ListItemButton>
          <Divider />
          <ListItemButton onClick={_deleteUser}>
            <ListItemText
              primary="Delete my user account"
              secondary="Permanently delete all data from this server"
              primaryTypographyProps={{ color: "error" }}
            />
            <DeleteForever color="error" />
          </ListItemButton>
        </List>
      )}
    </>
  );
}
