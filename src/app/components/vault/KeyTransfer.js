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
  openKeyTransfer,
  readKeyTransfer,
  sealKeyTransfer,
} from "../../vault/keyPayload";

const QR_VISIBLE_SECONDS = 60;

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
  const [seconds, setSeconds] = useState(QR_VISIBLE_SECONDS);
  const [image, setImage] = useState("");
  const [pairing, setPairing] = useState("");
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    let alive = true;
    sealKeyTransfer(cipher).then((sealed) => {
      if (!alive || !sealed) {
        return;
      }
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
      setSeconds((current) => {
        if (current <= 1) {
          clearInterval(timer);
          setImage("");
          setPairing("");
          onCloseRef.current();
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
      setImage("");
    };
  }, [cipher]);

  return (
    <Stack spacing={1} sx={{ alignItems: "center", py: 1 }} id="cy_key_qr">
      <Alert severity="warning">
        Do not share this screen or take a screenshot. The code hides in{" "}
        {seconds}s. The pairing code is not inside the QR image.
      </Alert>
      {pairing && (
        <Typography sx={{ fontFamily: "monospace", fontSize: "1.2rem" }}>
          Pairing code: {pairing}
        </Typography>
      )}
      {image && (
        <img
          src={image}
          alt="QR code that links another device"
          width={240}
          height={240}
        />
      )}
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
  }, []);

  return (
    <Stack spacing={1} id="cy_qr_scanner">
      <Typography>
        Point the camera at the code on your other device. The key stays in this
        browser.
      </Typography>
      {error ? (
        <Alert severity="error">{error}</Alert>
      ) : (
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{ width: "100%", borderRadius: 8, background: "#000" }}
        />
      )}
      {hint && <Alert severity="info">{hint}</Alert>}
      {pending && (
        <TextField
          label="Pairing code"
          value={pairing}
          onChange={(event) => setPairing(event.target.value)}
          fullWidth
        />
      )}
      {pending && (
        <Button
          variant="contained"
          onClick={() => {
            openKeyTransfer(pending, pairing).then((cipher) => {
              if (!cipher) {
                setHint(
                  "That pairing code does not open this QR, or it expired."
                );
                return;
              }
              onResultRef.current(cipher);
            });
          }}
        >
          Unlock with this code
        </Button>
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
          secondary="Show a QR code to unlock this vault on a signed-in phone. Nothing is uploaded."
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
