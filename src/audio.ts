import { spawn, execSync } from "node:child_process";
import { Readable } from "node:stream";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeFileSync, unlinkSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { DEFAULT_MAX_SECONDS } from "./types.js";
import { getInstallHint, getPlayCommand, getPlayArgs, getKillSignal, isWindows } from "./platform.js";

export function checkSox(): { available: boolean; version?: string; error?: string } {
  if (isWindows) {
    // Windows uses PowerShell for audio — sox not required
    return { available: true, version: "powershell" };
  }
  try {
    const output = execSync("sox --version", { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] });
    const match = output.match(/SoX\s+v?([\d.]+)/i);
    return { available: true, version: match?.[1] ?? "unknown" };
  } catch {
    return { available: false, error: `sox not found. ${getInstallHint("sox")}` };
  }
}

function tmpFile(ext: string): string {
  return join(tmpdir(), `talk-to-${randomBytes(6).toString("hex")}.${ext}`);
}

// PowerShell script to record audio as WAV using Windows AudioRecord
const PS_RECORD_SCRIPT = `
Add-Type -AssemblyName System.Speech
Add-Type @'
using System;
using System.IO;
using System.Runtime.InteropServices;
public class WinAudio {
    [DllImport("winmm.dll")]
    public static extern int mciSendString(string cmd, System.Text.StringBuilder ret, int retLen, IntPtr hwnd);
}
'@
$outFile = $args[0]
$maxMs = $args[1]
$sb = New-Object System.Text.StringBuilder 256
[WinAudio]::mciSendString("open new Type waveaudio Alias mic", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("set mic time format milliseconds", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("set mic bitspersample 16", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("set mic samplespersec 16000", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("set mic channels 1", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("record mic", $sb, 256, [IntPtr]::Zero) | Out-Null
Write-Host "RECORDING"
Start-Sleep -Milliseconds $maxMs
[WinAudio]::mciSendString("stop mic", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("save mic $outFile", $sb, 256, [IntPtr]::Zero) | Out-Null
[WinAudio]::mciSendString("close mic", $sb, 256, [IntPtr]::Zero) | Out-Null
Write-Host "DONE"
`;

function recordAudioWindows(maxSeconds: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const wavPath = tmpFile("wav");
    const maxMs = maxSeconds * 1000;

    const proc = spawn("powershell", [
      "-NoProfile", "-NonInteractive", "-Command", PS_RECORD_SCRIPT, wavPath, String(maxMs),
    ], { stdio: ["ignore", "pipe", "pipe"] });

    let stderr = "";
    proc.stderr.on("data", (c: Buffer) => { stderr += c.toString(); });

    proc.on("close", (code) => {
      try {
        const buf = readFileSync(wavPath);
        unlinkSync(wavPath);
        if (buf.length < 44) {
          reject(new Error("No audio recorded"));
          return;
        }
        resolve(buf);
      } catch {
        reject(new Error(`Recording failed: ${stderr || "no output file"}`));
      }
    });

    proc.on("error", (err) => reject(new Error(`PowerShell recording failed: ${err.message}`)));
  });
}

function recordAudioSox(maxSeconds: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    const proc = spawn("sox", [
      "-d", "-t", "wav", "-r", "16000", "-c", "1", "-b", "16", "-",
      "silence", "1", "0.1", "3%", "1", "2.0", "5%",
    ], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    const timeout = setTimeout(() => {
      proc.kill(getKillSignal());
    }, maxSeconds * 1000);

    proc.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));

    proc.on("close", () => {
      clearTimeout(timeout);
      if (chunks.length === 0) {
        reject(new Error("No audio recorded"));
        return;
      }
      resolve(Buffer.concat(chunks));
    });

    proc.on("error", (err) => {
      clearTimeout(timeout);
      reject(new Error(`sox recording failed: ${err.message}`));
    });
  });
}

export function recordAudio(maxSeconds: number = DEFAULT_MAX_SECONDS): Promise<Buffer> {
  return isWindows ? recordAudioWindows(maxSeconds) : recordAudioSox(maxSeconds);
}

function playAudioWindows(buffer: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const wavPath = tmpFile("wav");
    writeFileSync(wavPath, buffer);

    const proc = spawn("powershell", [
      "-NoProfile", "-NonInteractive", "-Command",
      `(New-Object System.Media.SoundPlayer '${wavPath}').PlaySync(); Remove-Item '${wavPath}'`,
    ], { stdio: ["ignore", "ignore", "pipe"] });

    proc.on("close", () => resolve());
    proc.on("error", (err) => reject(new Error(`Playback failed: ${err.message}`)));
  });
}

export function playAudio(buffer: Buffer): Promise<void> {
  if (isWindows) return playAudioWindows(buffer);

  return new Promise((resolve, reject) => {
    const cmd = getPlayCommand();
    const args = getPlayArgs("wav", true);
    const proc = spawn(cmd, args, { stdio: ["pipe", "ignore", "pipe"] });

    proc.stdin.write(buffer);
    proc.stdin.end();

    proc.on("close", () => resolve());
    proc.on("error", (err) => reject(new Error(`audio playback failed: ${err.message}`)));
  });
}

function playStreamWindows(stream: Readable): Promise<void> {
  return new Promise((resolve, reject) => {
    const mp3Path = tmpFile("mp3");
    const chunks: Buffer[] = [];

    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => {
      writeFileSync(mp3Path, Buffer.concat(chunks));

      // Use Windows Media Player COM object to play mp3
      const proc = spawn("powershell", [
        "-NoProfile", "-NonInteractive", "-Command",
        `Add-Type -AssemblyName presentationCore; $p = New-Object System.Windows.Media.MediaPlayer; $p.Open('${mp3Path}'); $p.Play(); Start-Sleep -Milliseconds 500; while($p.Position -lt $p.NaturalDuration.TimeSpan) { Start-Sleep -Milliseconds 100 }; $p.Close(); Remove-Item '${mp3Path}'`,
      ], { stdio: ["ignore", "ignore", "pipe"] });

      proc.on("close", () => resolve());
      proc.on("error", (err) => reject(new Error(`Playback failed: ${err.message}`)));
    });
    stream.on("error", (err) => reject(err));
  });
}

export function playStream(stream: Readable): Promise<void> {
  if (isWindows) return playStreamWindows(stream);

  return new Promise((resolve, reject) => {
    const cmd = getPlayCommand();
    const args = getPlayArgs("mp3", true);
    const proc = spawn(cmd, args, { stdio: ["pipe", "ignore", "pipe"] });

    stream.pipe(proc.stdin);

    proc.on("close", () => resolve());
    proc.on("error", (err) => reject(new Error(`audio playback failed: ${err.message}`)));
    proc.stdin.on("error", () => {}); // ignore EPIPE if play exits early
  });
}
