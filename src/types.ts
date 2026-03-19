export interface TranscribeOptions {
  language?: string;
  maxSeconds?: number;
}

export interface SpeakOptions {
  voice?: string;
  rate?: string;
}

export interface ConverseOptions {
  message: string;
  voice?: string;
  maxSeconds?: number;
}

export interface DependencyStatus {
  name: string;
  available: boolean;
  version?: string;
  error?: string;
}

export const VOICES = {
  female: "ko-KR-SunHiNeural",
  male: "ko-KR-InJoonNeural",
} as const;

export const DEFAULT_VOICE = VOICES.female;
export const DEFAULT_MAX_SECONDS = 30;
