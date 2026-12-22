import MailOutlinedIcon from "@mui/icons-material/MailOutlined";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import ServerActions from "../../actions/ServerActions";
import { resolveShellui } from "../../shell/config";
import { isValidEmail, loginErrorMessage } from "../../shell/identityAuth";
import {
  isEmbeddedFrame,
  requestAuthSettings,
  requestMagicLink,
  startOAuth,
} from "../../shell/loginBridge";
import { peekLoginNotice, takeLoginNotice } from "../../shell/loginNotice";
import LegalNotices from "./LegalNotices";
import ProviderIcon from "./ProviderIcon";

const RESEND_SECONDS = 60;
const EMPTY_SETTINGS = {
  magicLink: false,
  oauth: false,
  providers: [],
};

export default function ShellSignIn({ stepUp, showLegal = true }) {
  const dispatch = useDispatch();
  const server = useSelector((state) => state.server);
  const identity = resolveShellui(server.shellui);
  const embedded = isEmbeddedFrame();
  const [settings, setSettings] = useState(EMPTY_SETTINGS);
  const [phase, setPhase] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [formError, setFormError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);
  const [oauthProvider, setOauthProvider] = useState("");

  useEffect(() => {
    dispatch(ServerActions.connect(server.url)).catch(() => {});
  }, [server.url]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return undefined;
    }
    const notice = peekLoginNotice(window.sessionStorage);
    if (!notice) {
      return undefined;
    }
    setFormError(loginErrorMessage(notice.code, notice.error));
    const timer = setTimeout(() => {
      takeLoginNotice(window.sessionStorage);
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const loadSettings = () => {
    let cancel = false;
    setPhase("loading");
    setLoadError("");
    requestAuthSettings(server.shellui)
      .then((next) => {
        if (cancel) {
          return;
        }
        setSettings(next || EMPTY_SETTINGS);
        setPhase("ready");
      })
      .catch((error) => {
        if (cancel) {
          return;
        }
        setSettings(EMPTY_SETTINGS);
        setPhase("error");
        setLoadError(
          loginErrorMessage(error && error.code, error && error.message)
        );
      });
    return () => {
      cancel = true;
    };
  };

  useEffect(() => {
    return loadSettings();
  }, [identity.identity_url, identity.company_id]);

  const sendLink = (event) => {
    if (event) {
      event.preventDefault();
    }
    setFormError("");
    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address.");
      return;
    }
    setEmailError("");
    if (!embedded) {
      setFormError("Open Seven23 from the app host to sign in.");
      return;
    }
    setSending(true);
    requestMagicLink(email.trim())
      .then(() => {
        setSentTo(email.trim());
        setCooldown(RESEND_SECONDS);
        setSending(false);
      })
      .catch((error) => {
        setSending(false);
        setFormError(
          loginErrorMessage(error && error.code, error && error.message)
        );
      });
  };

  const signInWith = (provider) => {
    setFormError("");
    if (!embedded) {
      setFormError("Open Seven23 from the app host to sign in.");
      return;
    }
    setOauthProvider(provider.id);
    startOAuth(provider.id).then((started) => {
      if (!started) {
        setOauthProvider("");
        setFormError("Open Seven23 from the app host to sign in.");
      }
    });
  };

  const showMagicLink = phase !== "ready" || settings.magicLink;
  const providers = phase === "ready" ? settings.providers : [];
  const noMethods =
    phase === "ready" && !settings.magicLink && providers.length === 0;

  if (sentTo) {
    return (
      <Stack spacing={2} sx={{ mt: 1 }}>
        <Stack
          spacing={1}
          sx={{ alignItems: "center", textAlign: "center", py: 1 }}
        >
          <MailOutlinedIcon color="primary" />
          <Typography variant="h6">Check your email</Typography>
          <Typography>
            If this server can reach {sentTo}, a sign-in link is on its way. It
            expires in 15 minutes. Open it in this browser.
          </Typography>
        </Stack>
        {formError && <Alert severity="error">{formError}</Alert>}
        <Button
          variant="contained"
          disableElevation
          disabled={sending || cooldown > 0}
          onClick={sendLink}
        >
          {cooldown > 0 ? "Resend in " + cooldown + "s" : "Resend email"}
        </Button>
        <Button
          color="inherit"
          onClick={() => {
            setSentTo("");
            setFormError("");
          }}
        >
          Use a different email
        </Button>
        {showLegal ? (
          <LegalNotices intro="Privacy and legal documents:" />
        ) : null}
      </Stack>
    );
  }

  return (
    <Stack spacing={2} sx={{ mt: 1 }}>
      <Typography>
        {stepUp
          ? "Sign in again to confirm it is you. Seven23 only allows this action for a few minutes after sign-in. Then repeat the action."
          : "Sign in with your email. Shellui sends a magic link. GitHub, Apple, Microsoft, and Google appear when this server has them turned on."}
      </Typography>
      {!embedded && (
        <Alert severity="info">
          Open Seven23 from the app host to sign in. A local account still works
          without an account.
        </Alert>
      )}
      {phase === "loading" && (
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          <CircularProgress size={16} />
          <Typography variant="body2">Checking sign-in methods.</Typography>
        </Stack>
      )}
      {phase === "error" && (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={loadSettings}>
              Try again
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}
      {noMethods && (
        <Alert severity="warning">
          This server has no sign-in method enabled.
        </Alert>
      )}
      {formError && <Alert severity="error">{formError}</Alert>}
      {showMagicLink && (
        <form onSubmit={sendLink} noValidate>
          <Stack spacing={1.5}>
            <TextField
              id="cy_login_email"
              label="Email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setEmailError("");
              }}
              error={Boolean(emailError)}
              helperText={emailError || undefined}
              fullWidth
              disabled={sending || (phase === "ready" && !settings.magicLink)}
              slotProps={{ htmlInput: { maxLength: 254 } }}
            />
            <Button
              type="submit"
              variant="contained"
              disableElevation
              fullWidth
              disabled={
                sending || !embedded || phase !== "ready" || !settings.magicLink
              }
              data-cy="cy_login_submit"
            >
              {sending ? "Sending" : "Email me a sign-in link"}
            </Button>
          </Stack>
        </form>
      )}
      {providers.length > 0 && showMagicLink && <Divider>or</Divider>}
      {providers.map((provider) => (
        <Button
          key={provider.id}
          variant="outlined"
          fullWidth
          startIcon={<ProviderIcon name={provider.icon} />}
          disabled={!embedded || Boolean(oauthProvider)}
          onClick={() => signInWith(provider)}
          data-cy={"cy_login_" + provider.id}
        >
          {oauthProvider === provider.id
            ? "Opening " + provider.label
            : "Continue with " + provider.label}
        </Button>
      ))}
      {showLegal ? <LegalNotices /> : null}
    </Stack>
  );
}
