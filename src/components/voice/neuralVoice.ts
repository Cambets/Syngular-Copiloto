// Vozes neurais do Gemini (geradas no servidor em /api/voice) e cache da saudação.
import { cleanForSpeech, synthesizeGeminiVoice } from '../../lib/assistantBrain';
import { logger } from '../../lib/logger';

export const GREETING = 'Fala parceiro! SynCop na linha. Pode mandar.';

/** Vozes prontas oferecidas na conversa por voz (cada nome foi conferido em produção em 15/12/2026). */
export const NEURAL_VOICES: { name: string; label: string }[] = [
  { name: 'Orus', label: 'Orus (padrão)' },
  { name: 'Sulafat', label: 'Sulafat' },
  { name: 'Puck', label: 'Puck' },
  { name: 'Kore', label: 'Kore' },
  { name: 'Aoede', label: 'Aoede' },
  { name: 'Leda', label: 'Leda' },
  { name: 'Zephyr', label: 'Zephyr' },
  { name: 'Callirrhoe', label: 'Callirrhoe' },
  { name: 'Despina', label: 'Despina' },
  { name: 'Charon', label: 'Charon' },
  { name: 'Achird', label: 'Achird' },
];

export const DEFAULT_NEURAL_VOICE = 'Orus';
export const BROWSER_VOICE = 'browser';

const CHOICE_KEY = 'syncop_gemini_voice';
const GREETING_KEY = 'syncop_cached_greeting_wav';
const GREETING_VOICE_KEY = 'syncop_cached_greeting_voice';

/** Voz neural escolhida, ou BROWSER_VOICE quando o usuário prefere a voz do aparelho. */
export function getVoiceChoice(): string {
  const saved = localStorage.getItem(CHOICE_KEY);
  if (saved === BROWSER_VOICE) return BROWSER_VOICE;
  return NEURAL_VOICES.some((v) => v.name === saved) ? (saved as string) : DEFAULT_NEURAL_VOICE;
}

export function setVoiceChoice(choice: string) {
  localStorage.setItem(CHOICE_KEY, choice);
}

/** Qual voz gerada usar: a gravada pelo admin tem prioridade; null = voz do navegador. */
export function currentVoiceKey(): string | null {
  const customId = localStorage.getItem('syncop_custom_voice_id');
  if (customId) return `custom:${customId}`;
  const choice = getVoiceChoice();
  return choice === BROWSER_VOICE ? null : `neural:${choice}`;
}

async function synthesizeNeural(text: string, voiceName: string): Promise<string | null> {
  const clean = cleanForSpeech(text);
  if (!clean) return null;
  try {
    const res = await fetch('/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'synthesize', text: clean, voiceName }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.success && data.audioBase64 ? data.audioBase64 : null;
  } catch (err) {
    logger.warn('Voz neural indisponível:', err);
    return null;
  }
}

/** Áudio WAV em base64 para o texto na voz indicada; a saudação é guardada no aparelho. */
export async function synthesizeForKey(text: string, voiceKey: string, apiKey?: string): Promise<string | null> {
  const isGreeting = text === GREETING;
  if (isGreeting && localStorage.getItem(GREETING_VOICE_KEY) === voiceKey) {
    const cached = localStorage.getItem(GREETING_KEY);
    if (cached) return cached;
  }
  const [kind, id] = [voiceKey.slice(0, voiceKey.indexOf(':')), voiceKey.slice(voiceKey.indexOf(':') + 1)];
  const audio = kind === 'custom' ? await synthesizeGeminiVoice(text, id, apiKey) : await synthesizeNeural(text, id);
  if (audio && isGreeting) {
    try {
      localStorage.setItem(GREETING_KEY, audio);
      localStorage.setItem(GREETING_VOICE_KEY, voiceKey);
    } catch {
      // armazenamento cheio: segue sem cache
    }
  }
  return audio;
}
