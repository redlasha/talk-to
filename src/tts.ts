import { spawn, execSync } from "node:child_process";
import { DEFAULT_VOICE } from "./types.js";
import { playStream } from "./audio.js";
import { getInstallHint, isWindows } from "./platform.js";

export function checkEdgeTts(): { available: boolean; version?: string; error?: string } {
  try {
    const output = execSync("edge-tts --version", { encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] });
    return { available: true, version: output.trim() || "installed" };
  } catch {
    return { available: false, error: `edge-tts not found. ${getInstallHint("edge-tts")}` };
  }
}

export async function speak(text: string, voice: string = DEFAULT_VOICE): Promise<void> {
  return new Promise((resolve, reject) => {
    // edge-tts outputs mp3 to stdout, pipe directly to sox play
    const tts = spawn("edge-tts", [
      "--voice", voice,
      "--text", text,
      "--write-media", "-",
    ], {
      stdio: ["ignore", "pipe", "pipe"],
      shell: isWindows,
    });

    let stderr = "";
    tts.stderr.on("data", (chunk: Buffer) => { stderr += chunk.toString(); });

    tts.on("error", (err) => {
      reject(new Error(`edge-tts failed: ${err.message}`));
    });

    // Stream TTS output directly to sox play for low-latency playback
    playStream(tts.stdout).then(resolve).catch(reject);

    tts.on("close", (code) => {
      if (code !== 0 && code !== null) {
        reject(new Error(`edge-tts exited with code ${code}: ${stderr}`));
      }
    });
  });
}
