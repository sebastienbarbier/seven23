/**
 * In this file, we create a React component
 * which incorporates components provided by Material-UI.
 */
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";

import Typography from "@mui/material/Typography";

import AccountBoxIcon from "@mui/icons-material/AccountBox";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import MoneyIcon from "@mui/icons-material/AttachMoney";
import CloudQueueIcon from "@mui/icons-material/CloudQueue";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import DeveloperModeIcon from "@mui/icons-material/DeveloperMode";
import ImportExport from "@mui/icons-material/ImportExport";
import KeyboardArrowRight from "@mui/icons-material/KeyboardArrowRight";
import AvLibraryBooks from "@mui/icons-material/LibraryBooks";
import Lock from "@mui/icons-material/Lock";
import PowerSettingsNewIcon from "@mui/icons-material/PowerSettingsNew";
import SettingsApplications from "@mui/icons-material/SettingsApplications";
import StorageIcon from "@mui/icons-material/Storage";
import StyleIcon from "@mui/icons-material/Style";

import { isAllowedServerUrl } from "../../shell/urlPolicy";
import UserActions from "../../actions/UserActions";
import { isEmbeddedFrame } from "../../shell/loginBridge";
import { openShellAdmin } from "../../shell/session";

import package_json from "../../../../package.json";
import LegalNotices from "../login/LegalNotices";

export default function SettingsNavigation(props) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const isDeveloper = useSelector((state) => state.app.isDeveloper);

  const SETTINGS = {
    PROFILE: {
      title: "Profile",
      url: "/settings/profile/",
      subtitle: "Name, email, and avatar",
      icon: <AccountBoxIcon />,
    },
    ACCOUNTS: {
      title: "Accounts",
      url: "/settings/accounts/",
      subtitle: "Manage your accounts",
      icon: <AvLibraryBooks />,
    },
    CURRENCIES: {
      title: "Currencies",
      url: "/settings/currencies/",
      subtitle: "Select currencies to show",
      icon: <MoneyIcon />,
    },
    LOGIN: {
      title: "Sign In / Sign Up",
      url: "/settings/login/",
      subtitle: "Sync your data to the cloud",
      icon: <CloudQueueIcon />,
    },
    SERVER: {
      title: "Server and sync",
      url: "/settings/server/",
      subtitle: "Sync status and server details",
      icon: <StorageIcon />,
    },
    SECURITY: {
      title: "Encryption and recovery",
      url: "/settings/security/",
      subtitle: "Recovery key, passkeys, devices",
      icon: <Lock />,
    },
    IMPORT_EXPORT: {
      title: "Import / Export",
      url: "/settings/import/export/",
      subtitle: "Backup and restore your data",
      icon: <ImportExport />,
    },
    SOCIAL_NETWORKS: {
      title: "Social networks",
      url: "/settings/social/",
      subtitle: "Connect your accounts",
      icon: <AccountTreeIcon />,
    },
    THEME: {
      title: "Theme",
      url: "/settings/theme/",
      subtitle: "Light or dark mode",
      icon: <StyleIcon />,
    },
    APP: {
      title: "About the app",
      url: "/settings/application/",
      subtitle: "Version, force refresh",
      icon: <SettingsApplications />,
    },
    DEVELOPER: {
      title: "Dev tools",
      url: "/settings/development/",
      subtitle: "For testing and debugging",
      icon: <DeveloperModeIcon />,
    },
  };

  const server = useSelector((state) => state.server);
  const isStaff = useSelector((state) => state.user.isStaff);
  const isCompanyOwner = useSelector((state) => state.user.isCompanyOwner);
  const adminUrl =
    (server.shellui && server.shellui.admin_url) || "https://admin.shellui.com";

  const [page, setPage] = useState(
    SETTINGS[
      Object.keys(SETTINGS).find((key) =>
        location.pathname.startsWith(SETTINGS[key].url)
      )
    ]
  );

  useEffect(() => {
    setPage(
      SETTINGS[
        Object.keys(SETTINGS).find((key) =>
          location.pathname.startsWith(SETTINGS[key].url)
        )
      ]
    );
  }, [location.pathname]);

  const drawListItem = (_page) => {
    return (
      <ListItemButton
        onClick={(event, index) => {
          navigate(_page.url);
        }}
        selected={page && _page && page.url.startsWith(_page.url)}
      >
        <ListItemIcon>{_page.icon}</ListItemIcon>
        <ListItemText
          primary={_page ? _page.title : ""}
          secondary={_page ? _page.subtitle : ""}
        />
        <KeyboardArrowRight />
      </ListItemButton>
    );
  };

  const handleLogout = () => {
    navigate("/settings");
    dispatch(UserActions.logout()).then(() => {
      navigate("/");
    });
  };

  return (
    <div
      className={
        "wrapperMobile" +
        (props.hideMobile ? " hideMobile" : "") +
        (props.showMobile ? " showMobile" : "")
      }
    >
      <List
        subheader={
          <ListSubheader disableSticky={true}>Your account</ListSubheader>
        }
      >
        {drawListItem(SETTINGS.ACCOUNTS)}
        {drawListItem(SETTINGS.IMPORT_EXPORT)}
        {drawListItem(SETTINGS.THEME)}
        {drawListItem(SETTINGS.SOCIAL_NETWORKS)}
      </List>

      <List
        subheader={
          <ListSubheader disableSticky={true}>Cloud and privacy</ListSubheader>
        }
      >
        {server.isLogged ? (
          <>
            {drawListItem(SETTINGS.PROFILE)}
            {drawListItem(SETTINGS.SERVER)}
            {drawListItem(SETTINGS.SECURITY)}
            {(isStaff || isCompanyOwner) && isAllowedServerUrl(adminUrl) && (
              <ListItemButton
                id="cy_shellui_admin"
                {...(isEmbeddedFrame()
                  ? { onClick: () => openShellAdmin() }
                  : {
                      component: "a",
                      href: adminUrl,
                      target: "_blank",
                      rel: "noreferrer",
                    })}
              >
                <ListItemIcon>
                  <AdminPanelSettingsIcon />
                </ListItemIcon>
                <ListItemText
                  primary="Shellui admin"
                  secondary="Organization, members, and sign-in"
                />
                <KeyboardArrowRight />
              </ListItemButton>
            )}
            <ListItemButton
              onClick={() => handleLogout()}
              id="cy_logout_button"
            >
              <ListItemIcon>
                <PowerSettingsNewIcon />
              </ListItemIcon>
              <ListItemText
                primary="Logout"
                secondary={`Disconnect from ${server.name}`}
              />
            </ListItemButton>
          </>
        ) : (
          <>{drawListItem(SETTINGS.LOGIN)}</>
        )}
      </List>
      <List
        subheader={
          <ListSubheader disableSticky={true}>More settings</ListSubheader>
        }
      >
        {drawListItem(SETTINGS.APP)}
      </List>

      {isDeveloper && (
        <List
          subheader={
            <ListSubheader disableSticky={true}>Developer</ListSubheader>
          }
        >
          {drawListItem(SETTINGS.DEVELOPER)}
        </List>
      )}

      <Typography
        sx={{ opacity: 0.4, textAlign: "center", mb: 1, fontSize: "0.8em" }}
      >
        v{package_json.version}
      </Typography>
      <Typography component="div" sx={{ px: 2, pb: 2 }}>
        <LegalNotices intro="Privacy and legal documents:" />
      </Typography>
    </div>
  );
}
