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
import ListSubheader from "@mui/material/ListSubheader";

import ArticleIcon from "@mui/icons-material/Article";
import GavelIcon from "@mui/icons-material/Gavel";
import PolicyIcon from "@mui/icons-material/Policy";
import DeleteForeverIcon from "@mui/icons-material/DeleteForever";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
import LoopIcon from "@mui/icons-material/Loop";
import Divider from "@mui/material/Divider";

import Switch from "@mui/material/Switch";

import AppActions from "../../actions/AppActions";
import UserActions from "../../actions/UserActions";
import { LegalDocumentDialog } from "../login/LegalNotices";

export default function ServerSettings() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const server = useSelector((state) => state.server);
  const last_sync = useSelector((state) => state.server.last_sync);
  const last_edited = useSelector((state) => state.server.last_edited);
  const isDeveloper = useSelector((state) => state.app.isDeveloper);
  const isAutoSyncEnabled = useSelector(
    (state) => state.user.profile.profile.auto_sync
  );

  const [isLoading, setIsLoading] = useState(false);
  const [legalKind, setLegalKind] = useState(null);
  const published = moment(server.terms_and_conditions_date, "YYYY-MM-DD");

  const _toggleAutoSync = () => {
    if (!isLoading) {
      setIsLoading(true);
      dispatch(
        UserActions.update({ profile: { auto_sync: !isAutoSyncEnabled } })
      )
        .catch((error) => {
          console.error(error);
          dispatch(
            AppActions.snackbar(
              "Can't access server to updated sync preferences"
            )
          );
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  };

  const _revokePassword = () => {
    dispatch(UserActions.revokeToken())
      .then(() => {
        dispatch(UserActions.logout()).then(() => {
          navigate("/");
        });
      })
      .catch((error) => {
        console.error(error);
      });
  };

  return (
    <div>
      <List
        subheader={
          <ListSubheader disableSticky={true}>Server/Sync</ListSubheader>
        }
      >
        <ListItem>
          <ListItemText
            primary="Last sync"
            secondary={moment(last_sync).fromNow()}
          />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Last modification"
            secondary={moment(last_edited).fromNow()}
          />
        </ListItem>
        <ListItemButton onClick={_toggleAutoSync} disabled={isLoading}>
          <ListItemIcon>
            <LoopIcon />
          </ListItemIcon>
          <ListItemText
            primary="Auto sync"
            secondary="Push modifications on each edit"
          />
          <ListItemSecondaryAction>
            <Switch
              edge="end"
              checked={isAutoSyncEnabled}
              onClick={(event) => event.stopPropagation()}
              onChange={_toggleAutoSync}
              color="primary"
              disabled={isLoading}
              inputProps={{ "aria-label": "primary checkbox" }}
            />
          </ListItemSecondaryAction>
        </ListItemButton>
        <ListItemButton onClick={() => setLegalKind("privacy")}>
          <ListItemIcon>
            <PolicyIcon />
          </ListItemIcon>
          <ListItemText
            primary="Privacy Policy"
            secondary="How Seven23 and this server handle data"
          />
          <KeyboardArrowRight />
        </ListItemButton>
        <ListItemButton onClick={() => setLegalKind("terms")}>
          <ListItemIcon>
            <ArticleIcon />
          </ListItemIcon>
          <ListItemText
            primary="Terms and conditions"
            secondary={
              server.terms_and_conditions && published.isValid()
                ? "Published on " + published.format("MMMM D, YYYY")
                : "Terms for this server"
            }
          />
          <KeyboardArrowRight />
        </ListItemButton>
        <ListItemButton onClick={() => setLegalKind("legal")}>
          <ListItemIcon>
            <GavelIcon />
          </ListItemIcon>
          <ListItemText
            primary="Legal notice"
            secondary="Author, host, and licence"
          />
          <KeyboardArrowRight />
        </ListItemButton>
      </List>
      <Divider />
      <List
        subheader={
          <ListSubheader disableSticky={true}>Connected server</ListSubheader>
        }
      >
        <ListItem>
          <ListItemText primary="Name" secondary={server.name} />
        </ListItem>
        <ListItem>
          <ListItemText
            primary="Administrator email"
            secondary={server.contact || "Not defined"}
          />
        </ListItem>
        {isDeveloper && (
          <>
            <ListItem>
              <ListItemText primary="URL" secondary={server.url} />
            </ListItem>
            <ListItem>
              <ListItemText
                primary="API Version"
                secondary={server["api_version"].join(".")}
              />
            </ListItem>
            <ListItem>
              <ListItemText
                primary="Sign Up"
                secondary={server.allow_account_creation ? "Enable" : "Disable"}
              />
            </ListItem>
          </>
        )}
        <ListItemButton onClick={_revokePassword}>
          <ListItemIcon>
            <DeleteForeverIcon />
          </ListItemIcon>
          <ListItemText
            primary="Revoke Token"
            secondary="Delete the token and logout"
          />
        </ListItemButton>
      </List>
      <LegalDocumentDialog
        kind={legalKind}
        onClose={() => setLegalKind(null)}
      />
    </div>
  );
}
