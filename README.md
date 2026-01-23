# LLM vs LLM Arena

Vercel URL: `https://llm-vs-llm.vercel.app`

## Run locally

```bash
npm install
npm run dev
```

Create a `.env.local` file:

```bash
OPENAI_API_KEY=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
OPENAI_MODEL=gpt-4.1-mini
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3
```

## Prompt and personalities

- Theme seed: editable before starting (default in UI).
- OpenAI persona: "Atlas", a calm mentor that structures ideas and uses clear analogies.
- Llama persona: "Riot", a sharp critic with dry humor that challenges assumptions.
- Mode selector:
  - serio: technical, precise, no jokes
  - creativo: imaginative, visual metaphors
  - debate: counterarguments and tension

## Extra improvements

- Auto-run conversation with 10 total messages (5 per model)
- WhatsApp-style chat alignment with avatars and labels
- Typing indicator and auto-scroll to newest message
- Turn counters with progress bars
- Mode selector and topic lock after start
- Export conversation (copy or download)
- Modern shadcn-style UI with custom fonts, gradients, and atmosphere
