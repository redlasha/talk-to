# talk-to

Korean voice MCP server for Claude Code. Speak and listen in Korean.

## Features

- **voice_listen** - Microphone → Korean text (STT)
- **voice_speak** - Text → Korean speech (TTS)
- **voice_converse** - Speak then listen (bidirectional)

## Quick Start

### 1. Install system dependencies

```bash
sudo apt install sox libsox-fmt-all
pip install edge-tts
```

### 2. Install as Claude Code plugin

```bash
claude plugin install github:redlasha/talk-to
```

Or add to `.mcp.json` manually:

```json
{
  "mcpServers": {
    "talk-to": {
      "type": "stdio",
      "command": "npx",
      "args": ["talk-to", "mcp"],
      "env": {
        "GROQ_API_KEY": "gsk_YOUR_KEY_HERE"
      }
    }
  }
}
```

### 3. STT Backend (choose one)

**Option A: Local Whisper (recommended, free)**

```bash
# Install whisper.cpp and run server on port 2022
./whisper-server -m models/ggml-medium.bin -l ko --port 2022
```

**Option B: Groq API (cloud fallback)**

```bash
export GROQ_API_KEY=gsk_your_key_here
```

## CLI Commands

```bash
talk-to mcp     # Start MCP server
talk-to check   # Verify dependencies
talk-to setup   # Print .mcp.json config
talk-to test    # Quick voice roundtrip test
talk-to help    # Show help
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

## License

MIT
