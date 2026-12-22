import { hostServerUrl } from "../shell/hostServer";

/**
 * Save text as a file. The shell shows the app in a sandboxed frame where
 * browsers block downloads, so the host page saves the file instead.
 */
export function saveTextFile(name, text, type) {
  if (hostServerUrl()) {
    window.parent.postMessage(
      { source: "seven23", type: "download", name, text, mime: type },
      window.location.origin
    );
    return;
  }
  downloadText(name, text, type);
}

export function downloadText(name, text, type = "text/plain") {
  const url = URL.createObjectURL(
    new Blob([text], { type: type + ";charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
