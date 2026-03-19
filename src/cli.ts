#!/usr/bin/env node

import { startMcpServer } from "./mcp-server.js";
import { checkSox, recordAudio } from "./audio.js";
import { checkEdgeTts, speak } from "./tts.js";
import { transcribe } from "./stt.js";
import { VOICES } from "./types.js";
import { whisperSetup, whisperStart } from "./whisper-setup.js";

const command = process.argv[2];

async function cmdCheck() {
  console.log("=== talk-to 시스템 의존성 확인 ===\n");

  // sox
  const sox = checkSox();
  console.log(`[${sox.available ? "✓" : "✗"}] sox: ${sox.available ? sox.version : sox.error}`);

  // edge-tts
  const edgeTts = checkEdgeTts();
  console.log(`[${edgeTts.available ? "✓" : "✗"}] edge-tts: ${edgeTts.available ? edgeTts.version : edgeTts.error}`);

  // Local Whisper (1순위 STT)
  const whisperUrl = process.env.WHISPER_URL ?? "http://localhost:2022";
  let whisperOk = false;
  try {
    const res = await fetch(whisperUrl, { signal: AbortSignal.timeout(2000) });
    whisperOk = res.ok;
    console.log(`[${whisperOk ? "✓" : "✗"}] 로컬 Whisper (${whisperUrl}): ${whisperOk ? "연결됨 (whisper.cpp)" : `HTTP ${res.status}`}`);
  } catch {
    console.log(`[✗] 로컬 Whisper (${whisperUrl}): 연결 불가`);
  }

  // Groq API key (폴백 STT)
  const hasGroq = !!process.env.GROQ_API_KEY;
  console.log(`[${hasGroq ? "✓" : "!"}] GROQ_API_KEY: ${hasGroq ? "설정됨 (폴백)" : "미설정 (로컬 Whisper 사용 시 불필요)"}`);
  if (!whisperOk && !hasGroq) {
    console.log("  ⚠ STT를 사용하려면 로컬 Whisper 서버 또는 GROQ_API_KEY가 필요합니다.");
  }

  console.log("\n사용 가능한 음성:");
  console.log(`  여성: ${VOICES.female}`);
  console.log(`  남성: ${VOICES.male}`);

  const allOk = sox.available && edgeTts.available && (whisperOk || hasGroq);
  if (!allOk) {
    console.log("\n⚠ 일부 의존성이 없습니다. 위 안내를 참고하세요.");
    process.exit(1);
  }
  console.log("\n✓ 모든 의존성이 준비되었습니다.");
}

async function cmdSetup() {
  const config = {
    mcpServers: {
      "talk-to": {
        type: "stdio",
        command: "npx",
        args: ["talk-to", "mcp"],
        env: {
          GROQ_API_KEY: process.env.GROQ_API_KEY ?? "gsk_YOUR_KEY_HERE",
        },
      },
    },
  };
  console.log("아래 내용을 .mcp.json에 추가하세요:\n");
  console.log(JSON.stringify(config, null, 2));
}

async function cmdTest() {
  console.log("=== 음성 입출력 테스트 ===\n");

  console.log("1. TTS 테스트: '안녕하세요' 재생...");
  try {
    await speak("안녕하세요, 음성 테스트입니다.");
    console.log("   ✓ TTS 성공\n");
  } catch (err) {
    console.error(`   ✗ TTS 실패: ${err}`);
    return;
  }

  console.log("2. STT 테스트: 마이크에 말씀하세요 (최대 10초)...");
  try {
    const audio = await recordAudio(10);
    console.log(`   녹음 완료: ${audio.length} bytes`);
    const text = await transcribe(audio);
    console.log(`   ✓ 인식 결과: "${text}"\n`);
  } catch (err) {
    console.error(`   ✗ STT 실패: ${err}`);
    return;
  }

  console.log("✓ 테스트 완료!");
}

function printHelp() {
  console.log(`talk-to - Korean voice MCP server for Claude Code

Usage:
  talk-to mcp            Start MCP server (for Claude Code)
  talk-to whisper-setup   Install whisper.cpp + model (~1.5GB)
  talk-to whisper-start   Start whisper.cpp server (port 2022)
  talk-to check           Check system dependencies
  talk-to setup           Print .mcp.json configuration
  talk-to test            Quick mic → STT → TTS test
  talk-to help            Show this help

Quick start:
  npx @redlasha/talk-to whisper-setup   # one-time install
  npx @redlasha/talk-to whisper-start   # start STT server
  pip install edge-tts                  # TTS engine`);
}

switch (command) {
  case "mcp":
    startMcpServer().catch((err) => {
      console.error(`MCP server error: ${err}`);
      process.exit(1);
    });
    break;
  case "whisper-setup":
    whisperSetup().catch((err) => {
      console.error(`Whisper setup failed: ${err}`);
      process.exit(1);
    });
    break;
  case "whisper-start":
    whisperStart().catch((err) => {
      console.error(`Whisper start failed: ${err}`);
      process.exit(1);
    });
    break;
  case "check":
    cmdCheck();
    break;
  case "setup":
    cmdSetup();
    break;
  case "test":
    cmdTest();
    break;
  default:
    printHelp();
    break;
}
