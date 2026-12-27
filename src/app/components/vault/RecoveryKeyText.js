import Box from "@mui/material/Box";

export default function RecoveryKeyText({ value }) {
  return (
    <Box
      sx={{
        fontFamily: "monospace",
        fontSize: "1.15rem",
        lineHeight: 1.6,
        letterSpacing: "0.04em",
        wordBreak: "break-word",
        textAlign: "center",
        userSelect: "all",
        color: "text.primary",
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "action.hover",
        px: 2,
        py: 1.5,
      }}
    >
      {value}
    </Box>
  );
}
