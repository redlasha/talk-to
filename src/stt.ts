import Groq from "groq-sdk";

const WHISPER_URL = process.env.WHISPER_URL ?? "http://localhost:2022";

async function transcribeLocal(audioBuffer: Buffer): Promise<string> {
  const formData = new FormData();
  const blob = new Blob([new Uint8Array(audioBuffer)], { type: "audio/wav" }) as unknown as Blob;
  formData.append("file", blob, "audio.wav");
  formData.append("temperature", "0.0");
  formData.append("temperature_inc", "0.2");
  formData.append("language", "ko");
  formData.append("response_format", "json");

  // Try OpenAI-compatible endpoint first (/v1/audio/transcriptions),
  // then fall back to whisper.cpp native endpoint (/inference)
  const endpoints = [
    `${WHISPER_URL}/v1/audio/transcriptions`,
    `${WHISPER_URL}/inference`,
  ];

  let lastError: Error | null = null;
  for (const url of endpoints) {
    try {
      const response = await fetch(url, { method: "POST", body: formData });
      if (!response.ok) {
        lastError = new Error(`Whisper error: ${response.status} ${response.statusText}`);
        continue;
      }
      const data = await response.json() as { text?: string };
      return (data.text ?? "").trim();
    } catch (err) {
      lastError = err as Error;
    }
  }

  throw lastError ?? new Error("Local Whisper: all endpoints failed");
}

async function transcribeGroq(audioBuffer: Buffer): Promise<string> {
  const groq = new Groq();

  const file = new File(
    [new Uint8Array(audioBuffer)],
    "audio.wav",
    { type: "audio/wav" }
  );

  const response = await groq.audio.transcriptions.create({
    file,
    model: "whisper-large-v3",
    language: "ko",
    response_format: "text",
  });

  return (typeof response === "string" ? response : response.text).trim();
}

export async function transcribe(audioBuffer: Buffer): Promise<string> {
  // 1순위: 로컬 whisper.cpp 서버
  try {
    return await transcribeLocal(audioBuffer);
  } catch (err) {
    console.error(`Local Whisper failed: ${err}`);
  }

  // 2순위: Groq API (폴백)
  if (process.env.GROQ_API_KEY) {
    try {
      return await transcribeGroq(audioBuffer);
    } catch (err) {
      console.error(`Groq STT also failed: ${err}`);
    }
  }

  throw new Error(
    `STT failed. Local Whisper (${WHISPER_URL}): 연결 실패. ` +
    `Groq: ${process.env.GROQ_API_KEY ? "key set but failed" : "no GROQ_API_KEY"}`
  );
}
