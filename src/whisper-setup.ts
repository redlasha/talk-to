import { execSync, spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { isWindows } from "./platform.js";

const TALK_TO_DIR = join(homedir(), ".talk-to");
const WHISPER_DIR = join(TALK_TO_DIR, "whisper.cpp");
const MODELS_DIR = join(WHISPER_DIR, "models");
const DEFAULT_MODEL = "medium";

function getEnvWithCuda(): NodeJS.ProcessEnv {
  const cudaPath = findCudaPath();
  if (cudaPath) {
    const sep = isWindows ? ";" : ":";
    return { ...process.env, PATH: `${cudaPath}${sep}${process.env.PATH}` };
  }
  return process.env;
}

function run(cmd: string, cwd?: string, env?: NodeJS.ProcessEnv) {
  console.log(`  $ ${cmd}`);
  execSync(cmd, { cwd, stdio: "inherit", env: env ?? process.env });
}

function checkPrereqs(): boolean {
  const missing: string[] = [];

  try {
    execSync("cmake --version", { stdio: "pipe" });
  } catch {
    missing.push("cmake");
  }

  try {
    execSync("git --version", { stdio: "pipe" });
  } catch {
    missing.push("git");
  }

  if (missing.length > 0) {
    console.error(`\n✗ 필수 도구가 없습니다: ${missing.join(", ")}`);
    if (isWindows) {
      console.error("  설치: choco install cmake git  또는  scoop install cmake git");
    } else {
      console.error("  설치: sudo apt install cmake git  (Linux)");
      console.error("        brew install cmake git  (macOS)");
    }
    return false;
  }
  return true;
}

function findCudaPath(): string | null {
  // Check PATH first
  try {
    execSync("nvcc --version", { stdio: "pipe" });
    return "";  // already in PATH
  } catch {}

  // Check common CUDA install locations
  const candidates: string[] = [];

  if (isWindows) {
    // Windows: scan Program Files for any installed CUDA version
    const cudaBase = "C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA";
    try {
      const { readdirSync } = require("node:fs");
      const versions = readdirSync(cudaBase) as string[];
      // Sort descending to prefer newest version
      versions.sort().reverse();
      for (const ver of versions) {
        candidates.push(join(cudaBase, ver, "bin"));
      }
    } catch {}
  } else {
    candidates.push(
      "/usr/local/cuda/bin",
      "/usr/local/cuda-12/bin",
      "/usr/local/cuda-12.6/bin",
      "/usr/local/cuda-11/bin",
    );
  }

  const nvccName = isWindows ? "nvcc.exe" : "nvcc";
  for (const dir of candidates) {
    if (existsSync(join(dir, nvccName))) {
      return dir;
    }
  }

  return null;
}

function hasCuda(): boolean {
  return findCudaPath() !== null;
}

function getServerBin(): string {
  if (isWindows) {
    return join(WHISPER_DIR, "build", "bin", "Release", "whisper-server.exe");
  }
  return join(WHISPER_DIR, "build", "bin", "whisper-server");
}

function getModelPath(model: string): string {
  return join(MODELS_DIR, `ggml-${model}.bin`);
}

export async function whisperSetup(model: string = DEFAULT_MODEL): Promise<void> {
  console.log("=== whisper.cpp 설치 ===\n");

  if (!checkPrereqs()) {
    process.exit(1);
  }

  // Clone
  if (!existsSync(WHISPER_DIR)) {
    console.log("1. whisper.cpp 다운로드...");
    mkdirSync(TALK_TO_DIR, { recursive: true });
    run(`git clone https://github.com/ggerganov/whisper.cpp`, TALK_TO_DIR);
  } else {
    console.log("1. whisper.cpp 이미 존재 — 업데이트...");
    run("git pull", WHISPER_DIR);
  }

  // Build
  console.log("\n2. 빌드...");
  const cuda = hasCuda();
  const cmakeFlags = cuda ? "-DGGML_CUDA=ON" : "";
  if (cuda) {
    console.log("  NVIDIA GPU 감지 — CUDA 빌드");
  } else {
    console.log("  GPU 없음 — CPU 빌드 (속도가 느릴 수 있습니다)");
    if (isWindows) {
      console.log("  💡 NVIDIA GPU가 있다면 CUDA Toolkit을 설치하세요:");
      console.log("     winget install NVIDIA.CUDA");
      console.log("     설치 후 새 터미널에서 다시 실행하세요.");
    } else {
      console.log("  💡 NVIDIA GPU가 있다면 CUDA Toolkit을 설치하세요:");
      console.log("     https://developer.nvidia.com/cuda-downloads");
    }
  }
  const env = cuda ? getEnvWithCuda() : process.env;
  run(`cmake -B build ${cmakeFlags}`.trim(), WHISPER_DIR, env);
  run("cmake --build build --config Release -j", WHISPER_DIR, env);

  const serverBin = getServerBin();
  if (!existsSync(serverBin)) {
    console.error(`\n✗ 빌드 실패: ${serverBin} 없음`);
    process.exit(1);
  }
  console.log(`  ✓ 빌드 완료: ${serverBin}`);

  // Download model
  const modelPath = getModelPath(model);
  if (!existsSync(modelPath)) {
    console.log(`\n3. 모델 다운로드 (ggml-${model}.bin)...`);
    if (isWindows) {
      // Windows: download directly with PowerShell
      const url = `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${model}.bin`;
      run(`powershell -Command "Invoke-WebRequest -Uri '${url}' -OutFile '${modelPath}'"`, WHISPER_DIR);
    } else {
      run(`./models/download-ggml-model.sh ${model}`, WHISPER_DIR);
    }
  } else {
    console.log(`\n3. 모델 이미 존재: ${modelPath}`);
  }

  console.log(`
✓ 설치 완료!

서버 실행:
  npx @redlasha/talk-to whisper-start

수동 실행:
  ${serverBin} -m ${modelPath} -l ko --port 2022
`);
}

export async function whisperStart(model: string = DEFAULT_MODEL): Promise<void> {
  const serverBin = getServerBin();
  const modelPath = getModelPath(model);

  if (!existsSync(serverBin)) {
    console.error("✗ whisper.cpp가 설치되지 않았습니다. 먼저 실행하세요:");
    console.error("  npx @redlasha/talk-to whisper-setup");
    process.exit(1);
  }

  if (!existsSync(modelPath)) {
    console.error(`✗ 모델 파일이 없습니다: ${modelPath}`);
    console.error("  npx @redlasha/talk-to whisper-setup");
    process.exit(1);
  }

  console.log(`whisper.cpp 서버 시작 (port 2022, model: ${model})...\n`);

  const proc = spawn(serverBin, [
    "-m", modelPath,
    "-l", "ko",
    "--port", "2022",
  ], {
    stdio: "inherit",
  });

  proc.on("error", (err) => {
    console.error(`서버 실행 실패: ${err.message}`);
    process.exit(1);
  });

  proc.on("close", (code) => {
    process.exit(code ?? 0);
  });
}
