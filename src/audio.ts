import { spawn, execSync } from "node:child_process";
import { Readable } from "node:stream";
import { DEFAULT_MAX_SECONDS } from "./types.js";

export function checkSox(): { available: boolean; version?: string; error?: string } {
  try {
    const output = execSync("sox --version 2>&1", { encoding: "utf-8" });
    const match = output.match(/SoX\s+v?([\d.]+)/i);
    return { available: true, version: match?.[1] ?? "unknown" };
  } catch {
    return { available: false, error: "sox not found. Install: sudo apt install sox libsox-fmt-all" };
  }
}

export function recordAudio(maxSeconds: number = DEFAULT_MAX_SECONDS): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    // sox rec: record WAV to stdout with silence detection
    // silence 1 0.1 3%  → start recording after 0.1s of sound above 3%
    // 1 2.0 5%          → stop after 2s of silence below 5%
    const proc = spawn("sox", [
      "-d",                    // default audio device
      "-t", "wav",             // output format
      "-r", "16000",           // 16kHz sample rate
      "-c", "1",               // mono
      "-b", "16",              // 16-bit
      "-",                     // stdout
      "silence", "1", "0.1", "3%", "1", "2.0", "5%",
    ], {
      stdio: ["ignore", "pipe", "pipe"],
    });

    const timeout = setTimeout(() => {
      proc.kill("SIGTERM");
    }, maxSeconds * 1000);

    proc.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));

    proc.on("close", (code) => {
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

export function playAudio(buffer: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("play", ["-t", "wav", "-"], {
      stdio: ["pipe", "ignore", "pipe"],
    });

    proc.stdin.write(buffer);
    proc.stdin.end();

    proc.on("close", () => resolve());
    proc.on("error", (err) => reject(new Error(`sox play failed: ${err.message}`)));
  });
}

export function playStream(stream: Readable): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("play", ["-t", "mp3", "-"], {
      stdio: ["pipe", "ignore", "pipe"],
    });

    stream.pipe(proc.stdin);

    proc.on("close", () => resolve());
    proc.on("error", (err) => reject(new Error(`sox play stream failed: ${err.message}`)));
    proc.stdin.on("error", () => {}); // ignore EPIPE if play exits early
  });
}
