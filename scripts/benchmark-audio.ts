import { config } from "dotenv";
import { extract } from "../src/lib/domain/extract";
import type { Lang } from "../src/lib/domain/types";
import { createGroqProviders } from "../src/lib/voice/server/providers/groq";
import { createSarvamProviders } from "../src/lib/voice/server/providers/sarvam";
import { ProviderError } from "../src/lib/voice/types";

config({ path: ".env.local", quiet: true });

const cases: { lang: Lang; text: string; attendance: number; hotMeals: number }[] = [
  { lang: "en", text: "Today twenty eight children came and twenty six received hot meals.", attendance: 28, hotMeals: 26 },
  { lang: "hi", text: "आज अट्ठाईस बच्चे आए, छब्बीस को गरम खाना दिया।", attendance: 28, hotMeals: 26 },
  { lang: "ta", text: "இன்று வருகை இருபத்தெட்டு, உணவு இருபத்தாறு.", attendance: 28, hotMeals: 26 },
  { lang: "te", text: "హాజరు ఇరవై ఎనిమిది, భోజనం ఇరవై ఆరు.", attendance: 28, hotMeals: 26 },
];

async function main() {
  const sarvam = createSarvamProviders();
  const groq = createGroqProviders();
  const providers = [sarvam.stt, groq.stt].filter((provider) => provider.isConfigured());
  if (!sarvam.tts.isConfigured() || !providers.length) throw new Error("Configure Sarvam TTS and an STT provider in .env.local.");

  const rows = [];
  const latencies = new Map<string, number[]>();
  let failures = 0;
  for (const sample of cases) {
    const { lang, text, attendance, hotMeals } = sample;
    const ttsStarted = performance.now();
    try {
      const audio = await sarvam.tts.synthesize({ lang, text, signal: AbortSignal.timeout(15_000) });
      rows.push({ layer: "TTS", lang, provider: "sarvam", model: audio.model, ms: Math.round(performance.now() - ttsStarted), outcome: "audio" });
      const results = await Promise.all(providers.map(async (provider) => {
        const started = performance.now();
        try {
          const value = await provider.transcribe({ ...audio, lang, signal: AbortSignal.timeout(20_000) });
          const parsed = extract(value.transcript, { lang, today: "2026-12-13" });
          const matched = Number(parsed.fields.attendance?.value === attendance) + Number(parsed.fields.hotMeals?.value === hotMeals);
          if (process.argv.includes("--details") && matched !== 2) {
            console.log(JSON.stringify({
              provider: provider.id, lang, transcript: value.transcript,
              attendance: parsed.fields.attendance?.value, hotMeals: parsed.fields.hotMeals?.value,
            }));
          }
          const ms = Math.round(performance.now() - started);
          latencies.set(provider.id, [...(latencies.get(provider.id) ?? []), ms]);
          return { layer: "STT", lang, provider: provider.id, model: value.model, ms, outcome: `${matched}/2 numeric fields` };
        } catch (error) {
          failures++;
          return { layer: "STT", lang, provider: provider.id, model: provider.model, outcome: error instanceof ProviderError ? error.kind : "unexpected_failure" };
        }
      }));
      rows.push(...results);
    } catch (error) {
      failures++;
      rows.push({ layer: "TTS", lang, provider: "sarvam", model: sarvam.tts.model, outcome: error instanceof ProviderError ? error.kind : "unexpected_failure" });
    }
  }

  console.log("Synthetic audio only. One sample in each supported language.");
  console.table(rows);
  for (const [provider, samples] of latencies) {
    const sorted = [...samples].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    console.log(`${provider} STT · median ${median} ms · p95 ${sorted[Math.ceil(sorted.length * 0.95) - 1]} ms (n=${sorted.length})`);
  }
  if (failures) process.exitCode = 1;
}

void main().catch((error) => {
  console.error(error instanceof ProviderError ? error.kind : "Audio benchmark could not start. Check the provider configuration.");
  process.exitCode = 1;
});
