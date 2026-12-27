import QrCode2Icon from "@mui/icons-material/QrCode2";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

import {
  isTransferExpired,
  openKeyTransfer,
  readKeyTransfer,
  sealKeyTransfer,
  TRANSFER_LIFETIME_MS,
} from "../../vault/keyPayload";

function formatSeconds(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function cameraErrorMessage(error) {
  const name = error && error.name;
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "Camera access was blocked. Allow the camera to scan a key code from your other device.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No camera was found on this device.";
  }
  return "The camera could not be started.";
}

export function KeyQrCode({ cipher, onClose }) {
  const [seconds, setSeconds] = useState(TRANSFER_LIFETIME_MS / 1000);
  const [image, setImage] = useState("");
  const [pairing, setPairing] = useState("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let alive = true;
    let expires = Date.now() + TRANSFER_LIFETIME_MS;
    sealKeyTransfer(cipher).then((sealed) => {
      if (!alive || !sealed) {
        return;
      }
      expires = sealed.expires;
      setPairing(sealed.code);
      QRCode.toDataURL(sealed.payload, { margin: 1, width: 240 }).then(
        (url) => {
          if (alive) {
            setImage(url);
          }
        }
      );
    });
    const timer = setInterval(() => {
      // Read the clock: browsers slow timers down in background tabs.
      const left = Math.max(0, Math.ceil((expires - Date.now()) / 1000));
      setSeconds(left);
      if (!left) {
        clearInterval(timer);
        onCloseRef.current();
      }
    }, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
      setImage("");
    };
  }, [cipher]);

  return (
    <Stack spacing={2} sx={{ py: 1, maxWidth: 480 }} id="cy_key_qr">
      <Box component="ol" sx={{ m: 0, pl: 3 }}>
        <li>
          On the other device, open Seven23 and sign in with the same account.
        </li>
        <li>
          On its unlock screen, choose Scan QR code. The camera app of a phone
          cannot read this code.
        </li>
        <li>Scan the code below, then type the pairing code.</li>
      </Box>
      {image && (
        <img
          src={image}
          alt="QR code that links another device"
          width={240}
          height={240}
          style={{ alignSelf: "center" }}
        />
      )}
      {pairing && (
        <Typography align="center">
          Pairing code
          <Box
            component="span"
            sx={{
              display: "block",
              fontFamily: "monospace",
              fontSize: "1.4rem",
            }}
          >
            {pairing}
          </Box>
        </Typography>
      )}
      <Alert severity="warning">
        Do not share this screen or take a screenshot. The code expires in{" "}
        {formatSeconds(seconds)}.
      </Alert>
      <Button onClick={onClose}>Hide code</Button>
    </Stack>
  );
}

export function QrScanner({ onResult, onCancel }) {
  const videoRef = useRef(null);
  const onResultRef = useRef(onResult);
  onResultRef.current = onResult;
  const [error, setError] = useState("");
  const [hint, setHint] = useState("");
  const [pending, setPending] = useState("");
  const [pairing, setPairing] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const video = videoRef.current;
    let stream = null;
    let frame = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { willReadFrequently: true });

    const stop = () => {
      stopped = true;
      if (frame) {
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
        stream = null;
      }
      if (video) {
        video.srcObject = null;
      }
    };

    const scan = () => {
      if (stopped || !video) {
        return;
      }
      if (video.readyState >= video.HAVE_ENOUGH_DATA && context) {
        const width = video.videoWidth;
        const height = video.videoHeight;
        if (width && height) {
          canvas.width = width;
          canvas.height = height;
          context.drawImage(video, 0, 0, width, height);
          const image = context.getImageData(0, 0, width, height);
          const code = jsQR(image.data, image.width, image.height, {
            inversionAttempts: "dontInvert",
          });
          if (code && code.data) {
            const transfer = readKeyTransfer(code.data);
            if (transfer) {
              context.clearRect(0, 0, width, height);
              stop();
              setHint("");
              setPending(code.data);
              return;
            }
            setHint("That code is not a Seven23 vault key.");
          }
        }
      }
      frame = requestAnimationFrame(scan);
    };

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError("This browser cannot open the camera.");
    } else {
      navigator.mediaDevices
        .getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        })
        .then((next) => {
          if (stopped) {
            next.getTracks().forEach((track) => track.stop());
            return;
          }
          stream = next;
          video.srcObject = next;
          return video.play();
        })
        .then(() => {
          if (!stopped) {
            frame = requestAnimationFrame(scan);
          }
        })
        .catch((exception) => {
          if (!stopped) {
            setError(cameraErrorMessage(exception));
          }
        });
    }

    return stop;
  }, [attempt]);

  const unlock = (event) => {
    event.preventDefault();
    openKeyTransfer(pending, pairing).then((cipher) => {
      if (cipher) {
        onResultRef.current(cipher);
        return;
      }
      if (isTransferExpired(pending)) {
        setPending("");
        setPairing("");
        setHint("That code expired. Show a new one, then scan it.");
        setAttempt((current) => current + 1);
        return;
      }
      setHint("That pairing code does not match. Check it and try again.");
    });
  };

  return (
    <Stack spacing={1} id="cy_qr_scanner">
      <Typography>
        {pending
          ? "Code scanned. Type the pairing code shown next to it on your other device."
          : "On a device that is already unlocked, open Settings, then Encryption and recovery, then Link another device. Point the camera at the code it shows."}
      </Typography>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : (
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{
            display: pending ? "none" : "block",
            width: "100%",
            borderRadius: 8,
            background: "#000",
          }}
        />
      )}
      {hint && <Alert severity="info">{hint}</Alert>}
      {pending && (
        <form onSubmit={unlock}>
          <Stack spacing={1}>
            <TextField
              label="Pairing code"
              value={pairing}
              onChange={(event) => setPairing(event.target.value)}
              autoComplete="off"
              autoFocus
              fullWidth
              slotProps={{
                htmlInput: { autoCapitalize: "characters", spellCheck: false },
              }}
            />
            <Button type="submit" variant="contained" disabled={!pairing}>
              Unlock with this code
            </Button>
          </Stack>
        </form>
      )}
      <Button
        onClick={() => {
          onCancel();
        }}
      >
        Cancel
      </Button>
    </Stack>
  );
}

export function LinkDevice({ cipher }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ListItemButton
        disabled={!cipher}
        onClick={() => setOpen(!open)}
        id="cy_show_key_qr"
      >
        <ListItemIcon>
          <QrCode2Icon />
        </ListItemIcon>
        <ListItemText
          primary="Link another device"
          secondary={
            cipher
              ? "Show a QR code that unlocks your vault on a phone or computer signed in to the same account."
              : "Unlock your vault first, then show a QR code for your other device."
          }
        />
      </ListItemButton>
      {open && cipher && (
        <Box sx={{ px: 2 }}>
          <KeyQrCode cipher={cipher} onClose={() => setOpen(false)} />
        </Box>
      )}
    </>
  );
}
