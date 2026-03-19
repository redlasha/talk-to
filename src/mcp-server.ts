import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { recordAudio } from "./audio.js";
import { transcribe } from "./stt.js";
import { speak } from "./tts.js";
import { DEFAULT_VOICE, DEFAULT_MAX_SECONDS, VOICES } from "./types.js";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "talk-to",
    version: "0.1.0",
  });

  // voice_listen: 마이크로 듣고 텍스트 반환
  server.tool(
    "voice_listen",
    "마이크로 한국어 음성을 듣고 텍스트로 변환합니다. 사용자가 말할 때까지 대기하고, 말이 끝나면 자동으로 인식을 종료합니다.",
    {
      max_seconds: z.number().optional().describe("최대 녹음 시간(초). 기본값 30초"),
    },
    async ({ max_seconds }) => {
      try {
        const audio = await recordAudio(max_seconds ?? DEFAULT_MAX_SECONDS);
        const text = await transcribe(audio);
        return {
          content: [{ type: "text", text }],
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: `음성 인식 실패: ${err instanceof Error ? err.message : err}` }],
          isError: true,
        };
      }
    }
  );

  // voice_speak: 텍스트를 음성으로 읽기
  server.tool(
    "voice_speak",
    "텍스트를 한국어 음성으로 읽어줍니다. edge-tts를 사용하여 자연스러운 한국어 음성을 생성합니다.",
    {
      text: z.string().describe("읽을 텍스트"),
      voice: z.string().optional().describe(`음성 선택. 여성: ${VOICES.female}, 남성: ${VOICES.male}. 기본: 여성`),
    },
    async ({ text, voice }) => {
      try {
        await speak(text, voice ?? DEFAULT_VOICE);
        return {
          content: [{ type: "text", text: `"${text}" 음성 출력 완료` }],
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: `음성 출력 실패: ${err instanceof Error ? err.message : err}` }],
          isError: true,
        };
      }
    }
  );

  // voice_converse: 말하고 → 듣기 한번에
  server.tool(
    "voice_converse",
    "텍스트를 음성으로 말한 후, 마이크로 사용자의 응답을 듣고 텍스트로 반환합니다. 양방향 음성 대화에 사용합니다.",
    {
      message: z.string().describe("사용자에게 말할 메시지"),
      voice: z.string().optional().describe(`음성 선택. 여성: ${VOICES.female}, 남성: ${VOICES.male}`),
      max_seconds: z.number().optional().describe("응답 대기 최대 시간(초). 기본값 30초"),
    },
    async ({ message, voice, max_seconds }) => {
      try {
        // 1. 메시지 음성 출력
        await speak(message, voice ?? DEFAULT_VOICE);

        // 2. 사용자 응답 대기 및 인식
        const audio = await recordAudio(max_seconds ?? DEFAULT_MAX_SECONDS);
        const text = await transcribe(audio);

        return {
          content: [{ type: "text", text }],
        };
      } catch (err) {
        return {
          content: [{ type: "text", text: `음성 대화 실패: ${err instanceof Error ? err.message : err}` }],
          isError: true,
        };
      }
    }
  );

  return server;
}

export async function startMcpServer(): Promise<void> {
  const server = createServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
