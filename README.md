# talk-to

Korean voice MCP server for Claude Code. Speak and listen in Korean.

## Features

- **voice_listen** - Microphone → Korean text (STT)
- **voice_speak** - Text → Korean speech (TTS)
- **voice_converse** - Speak then listen (bidirectional)

## Quick Start

### 1. Install system dependencies

**Linux:**
```bash
sudo apt install sox libsox-fmt-all
pip install edge-tts
```

**macOS:**
```bash
brew install sox
pip install edge-tts
```

**Windows:**
```powershell
choco install sox
pip install edge-tts
```

### 2. Add to Claude Code

```bash
claude mcp add talk-to -- npx -y talk-to mcp
```

With Groq API key (optional cloud STT fallback):
```bash
claude mcp add --env GROQ_API_KEY=gsk_xxx talk-to -- npx -y talk-to mcp
```

Done. Start a new Claude Code session and the tools are available.

### 3. STT Backend (choose one)

**Option A: Local Whisper (recommended, free)**
```bash
# whisper.cpp server on port 2022
./whisper-server -m models/ggml-medium.bin -l ko --port 2022
```

**Option B: Groq API (cloud fallback)**
```bash
# Set via claude mcp add --env, or export directly
export GROQ_API_KEY=gsk_your_key_here
```

## CLI Commands

```bash
npx talk-to check   # Verify dependencies (auto-detects OS)
npx talk-to test    # Quick voice roundtrip test
npx talk-to setup   # Print .mcp.json config
npx talk-to help    # Show help
```

## Korean Voices

| Voice | ID |
|-------|----|
| Female (default) | `ko-KR-SunHiNeural` |
| Male | `ko-KR-InJoonNeural` |

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GROQ_API_KEY` | Groq API key for cloud STT | No (if local Whisper) |
| `WHISPER_URL` | Local Whisper server URL | No (default: `http://localhost:2022`) |

## Platform Support

| Platform | sox | edge-tts | Whisper | Status |
|----------|-----|----------|---------|--------|
| Linux (Ubuntu/Debian) | apt | pip | whisper.cpp | Tested |
| macOS | brew | pip | whisper.cpp | Supported |
| Windows | choco/scoop | pip | whisper.cpp | Supported |

## License

MIT
