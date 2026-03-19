# talk-to

Korean voice MCP server for Claude Code.

## MCP Tools

- `voice_listen` - Record from microphone, transcribe to Korean text
- `voice_speak` - Speak Korean text aloud (edge-tts)
- `voice_converse` - Speak a message then listen for response

## Architecture

- **STT**: Local whisper.cpp (primary) → Groq API (fallback)
- **TTS**: edge-tts (Microsoft Edge voices, free)
- **Audio**: sox for recording/playback

## System Dependencies

```bash
# Linux
sudo apt install sox libsox-fmt-all cmake git
pip install edge-tts

# Windows
pip install edge-tts
winget install Kitware.CMake    # cmake for whisper.cpp build
winget install NVIDIA.CUDA      # GPU acceleration (NVIDIA GPU 필요)
```

## Whisper STT Setup

```bash
npx @redlasha/talk-to whisper-setup   # clone, build, download model
npx @redlasha/talk-to whisper-start   # start server on port 2022
```

- GPU 빌드에는 CUDA Toolkit 필요 (드라이버만으로는 부족)
- Windows: `winget install NVIDIA.CUDA` 후 새 터미널에서 실행

## Development

```bash
npm install
npm run build
npm run dev -- mcp    # start MCP server
npm run dev -- check  # verify dependencies
npm run dev -- test   # quick voice test
```
