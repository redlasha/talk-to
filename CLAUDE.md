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
sudo apt install sox libsox-fmt-all
pip install edge-tts
```

## Development

```bash
npm install
npm run build
npm run dev -- mcp    # start MCP server
npm run dev -- check  # verify dependencies
npm run dev -- test   # quick voice test
```
