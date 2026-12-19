import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";

import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme } from "@mui/material/styles";
import moment from "moment";

import ServerActions from "../../actions/ServerActions";
import {
  SEVEN23_LEGAL_URL,
  SEVEN23_PRIVACY_URL,
  SEVEN23_TERMS_URL,
  isLegalKind,
  legalLinks,
} from "../../shell/legalDocuments";
import { sanitizeLegalHtml } from "./legalHtml";

const TITLES = {
  privacy: "Privacy Policy",
  terms: "Terms and conditions",
  legal: "Legal notice",
};

function ExternalLink({ href, children }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </Link>
  );
}

export function LegalDocumentBody({ kind }) {
  const server = useSelector((state) => state.server);
  const terms = sanitizeLegalHtml(server.terms_and_conditions || "");
  const published = moment(server.terms_and_conditions_date, "YYYY-MM-DD");
  const serverName = server.name || "this server";

  if (kind === "privacy") {
    return (
      <Stack spacing={2}>
        <Typography>
          Seven23 encrypts your budget on this device before it is sent to the
          server. Sign-in is handled by Shellui Identity: an email link, or a
          provider this server has turned on. Seven23 does not keep a password
          for you.
        </Typography>
        <Typography>
          The hosted service publishes its privacy policy on the Seven23
          website. A server you run yourself is responsible for its own privacy
          notice.
        </Typography>
        <Typography>
          <ExternalLink href={SEVEN23_PRIVACY_URL}>
            Privacy Policy on seven23.io
          </ExternalLink>
        </Typography>
      </Stack>
    );
  }

  if (kind === "legal") {
    return (
      <Stack spacing={2}>
        <Typography>
          The legal notice for the Seven23 project (author, host, and licence)
          is published on the website. The administrator of {serverName} is
          responsible for the legal notice of their own installation.
        </Typography>
        <Typography>
          <ExternalLink href={SEVEN23_LEGAL_URL}>
            Legal notice on seven23.io
          </ExternalLink>
        </Typography>
      </Stack>
    );
  }

  return (
    <Stack spacing={2}>
      {terms ? (
        <>
          {published.isValid() && (
            <Typography variant="body2" sx={{ opacity: 0.75 }}>
              Published by {serverName} on {published.format("MMMM D, YYYY")}.
            </Typography>
          )}
          <div
            className="legal-document"
            dangerouslySetInnerHTML={{ __html: terms }}
          />
        </>
      ) : (
        <Typography>
          {serverName} has not published its own terms in the app.
        </Typography>
      )}
      <Typography>
        The Seven23 project terms are published on the website.{" "}
        <ExternalLink href={SEVEN23_TERMS_URL}>
          Terms on seven23.io
        </ExternalLink>
      </Typography>
    </Stack>
  );
}

export function LegalDocumentDialog({ kind, onClose }) {
  const dispatch = useDispatch();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const server = useSelector((state) => state.server);
  const open = isLegalKind(kind);

  useEffect(() => {
    if (!open || server.isConnected) {
      return;
    }
    dispatch(ServerActions.connect(server.url)).catch(() => {});
  }, [dispatch, open, server.isConnected, server.url]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullScreen={fullScreen}
      fullWidth
      maxWidth="sm"
      disableRestoreFocus
      aria-labelledby="legal-document-title"
    >
      <DialogTitle id="legal-document-title">
        {open ? TITLES[kind] : ""}
      </DialogTitle>
      <DialogContent dividers>
        {open ? <LegalDocumentBody kind={kind} /> : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function LegalNotices({ intro }) {
  const [kind, setKind] = useState(null);
  const links = legalLinks();

  return (
    <>
      <Typography variant="body2" sx={{ opacity: 0.8 }}>
        {intro || "By continuing you agree to the"}{" "}
        {links.map((link, index) => (
          <span key={link.id}>
            {index > 0 ? (index === links.length - 1 ? " and " : ", ") : null}
            <Button
              type="button"
              variant="text"
              size="small"
              onClick={() => setKind(link.id)}
              data-cy={"cy_legal_" + link.id}
              sx={{
                minWidth: 0,
                padding: "0 2px",
                verticalAlign: "baseline",
                textTransform: "none",
                fontSize: "inherit",
                color: (theme) =>
                  theme.palette.mode === "dark" ? "#90caf9" : undefined,
              }}
            >
              {link.label}
            </Button>
          </span>
        ))}
        .
      </Typography>
      <LegalDocumentDialog kind={kind} onClose={() => setKind(null)} />
    </>
  );
}
