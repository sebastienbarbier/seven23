import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";

import ModalLayoutComponent from "../layout/ModalLayoutComponent";
import ShellSignIn from "./ShellSignIn";

export default function SignInDialog({ onClose }) {
  return (
    <ModalLayoutComponent
      title="Sign in again"
      content={
        <Container sx={{ pb: 2 }}>
          <ShellSignIn stepUp />
        </Container>
      }
      footer={
        <Stack direction="row" sx={{ width: "100%" }}>
          <Button onClick={onClose} color="inherit">
            Cancel
          </Button>
        </Stack>
      }
    />
  );
}
