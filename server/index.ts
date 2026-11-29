import { createApp } from './app';
import { llmConfigured } from './llm';

const port = Number(process.env.PORT) || 3000;
createApp().listen(port, () => {
  console.log(`Bol Sakhi listening on http://localhost:${port}`);
  console.log(llmConfigured()
    ? 'LLM extractor: ready (ANTHROPIC_API_KEY set)'
    : 'LLM extractor: key not set — using the rule-based extractor (this is fine).');
});
