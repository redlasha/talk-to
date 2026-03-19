import { platform } from "node:os";

export const isWindows = platform() === "win32";
export const isMac = platform() === "darwin";

export function getInstallHint(pkg: string): string {
  switch (pkg) {
    case "sox":
      if (isWindows) return "No install needed — Windows uses PowerShell for audio";
      if (isMac) return "Install: brew install sox";
      return "Install: sudo apt install sox libsox-fmt-all";
    case "edge-tts":
      return "Install: pip install edge-tts";
    default:
      return `Install ${pkg}`;
  }
}

/**
 * On Linux/macOS, sox ships a `play` symlink.
 * On Windows, use `sox` with output device directly.
 */
export function getPlayCommand(): string {
  return isWindows ? "sox" : "play";
}

export function getPlayArgs(format: string, stdin: boolean): string[] {
  if (isWindows) {
    // sox -t <format> - -d  (read from stdin, output to default device)
    return ["-t", format, "-", "-d"];
  }
  // play -t <format> -  (read from stdin, play to speakers)
  return ["-t", format, "-"];
}

export function getKillSignal(): NodeJS.Signals | number {
  return isWindows ? "SIGKILL" : "SIGTERM";
}
