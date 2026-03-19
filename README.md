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
pip install edge-tts
# sox is NOT required on Windows — audio uses PowerShell natively
```

### 2. Set up Whisper STT server

**Automatic (recommended):**
```bash
npx @redlasha/talk-to whisper-setup   # clone, build, download model (~1.5GB)
npx @redlasha/talk-to whisper-start   # start server on port 2022
```

Requires `git` and `cmake`. Auto-detects NVIDIA GPU for CUDA build.

> **GPU acceleration is strongly recommended.** Without GPU, STT takes 5-10s per utterance. With GPU, under 1 second.

<details>
<summary>Manual setup</summary>

**Linux:**
```bash
git clone https://github.com/ggerganov/whisper.cpp && cd whisper.cpp
cmake -B build -DGGML_CUDA=ON    # omit -DGGML_CUDA=ON if no NVIDIA GPU
cmake --build build --config Release
./models/download-ggml-model.sh medium
./build/bin/whisper-server -m models/ggml-medium.bin -l ko --port 2022
```

**macOS:**
```bash
git clone https://github.com/ggerganov/whisper.cpp && cd whisper.cpp
cmake -B build                   # Metal enabled by default on Apple Silicon
cmake --build build --config Release
./models/download-ggml-model.sh medium
./build/bin/whisper-server -m models/ggml-medium.bin -l ko --port 2022
```

**Windows:**
```powershell
git clone https://github.com/ggerganov/whisper.cpp; cd whisper.cpp
cmake -B build -DGGML_CUDA=ON    # omit -DGGML_CUDA=ON if no NVIDIA GPU
cmake --build build --config Release
# Download medium model from https://huggingface.co/ggerganov/whisper.cpp/tree/main
.\build\bin\Release\whisper-server.exe -m models\ggml-medium.bin -l ko --port 2022
```
</details>

### 3. Add to Claude Code

**Linux / macOS:**
```bash
claude mcp add talk-to -- npx -y @redlasha/talk-to mcp
```

**Windows:**
```powershell
claude mcp add talk-to -- cmd /c npx -y @redlasha/talk-to mcp
```

Done. Start a new Claude Code session and the voice tools are available.

## CLI Commands

```bash
npx @redlasha/talk-to whisper-setup   # Install whisper.cpp + model
npx @redlasha/talk-to whisper-start   # Start Whisper STT server
npx @redlasha/talk-to check           # Verify all dependencies
npx @redlasha/talk-to test            # Quick voice roundtrip test
npx @redlasha/talk-to setup           # Print .mcp.json config
npx @redlasha/talk-to help            # Show help
```

## Korean Voices

| Voice | ID |
|-------|----|
| Female (default) | `ko-KR-SunHiNeural` |
| Male | `ko-KR-InJoonNeural` |

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `WHISPER_URL` | Whisper server URL | No (default: `http://localhost:2022`) |
| `GROQ_API_KEY` | Groq API key for cloud STT fallback | No |

> Groq fallback: If you don't want to run a local Whisper server, set `GROQ_API_KEY` and add with:
> ```
> claude mcp add --env GROQ_API_KEY=gsk_xxx talk-to -- npx -y @redlasha/talk-to mcp
> ```

## Whisper Model Selection

| Model | Size | Accuracy | GPU VRAM |
|-------|------|----------|----------|
| `base` | 150MB | Good | ~300MB |
| `small` | 460MB | Better | ~1GB |
| `medium` | 1.5GB | Best for Korean | ~2.5GB |
| `large-v3` | 3GB | Highest accuracy | ~5GB |

`medium` is recommended for Korean - best balance of accuracy and speed.

## Platform Support

| Platform | Audio | edge-tts | Whisper | Status |
|----------|-------|----------|---------|--------|
| Linux (Ubuntu/Debian) | sox (apt) | pip | whisper.cpp | Tested |
| macOS | sox (brew) | pip | whisper.cpp | Supported |
| Windows | PowerShell (built-in) | pip | whisper.cpp | Supported |

## License

MIT
