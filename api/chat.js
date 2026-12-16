/* global TextDecoder */
// Vercel Serverless Function: Secure High-Performance AI Copilot Backend
//
// Dois modos:
// - padrão: devolve { success, text, model } quando a resposta fica pronta;
// - stream: true: devolve NDJSON, uma linha {"t": "..."} por pedaço de texto conforme o
//   modelo escreve e, no fim, {"done": true, "model": "...", "usage": {...}}.
// Em ambos, os modelos são tentados em ordem até um responder.

const MODELS = [
  'gemini-3.8-flash',
  'gemini-flash-latest',
  'gemini-3.7-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite'
];

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// Níveis de raciocínio (thinkingLevel). Só vão para os modelos em que a documentação do
// Gemini confirma suporte; os demais da lista usam o próprio padrão. O 3.8 Flash não aceita "minimal".
const THINKING_LEVELS = ['low', 'medium', 'high'];
const ACCEPTS_THINKING_LEVEL = new Set(['gemini-3.8-flash', 'gemini-3.6-flash']);

/** Payload do modelo, com o nível de raciocínio pedido quando ele o aceita. */
function forModel(model, payload, thinkingLevel) {
  if (!THINKING_LEVELS.includes(thinkingLevel) || !ACCEPTS_THINKING_LEVEL.has(model)) return payload;
  return { ...payload, generationConfig: { ...payload.generationConfig, thinkingConfig: { thinkingLevel } } };
}

// Mantenha em sincronia com sanitizeOutput em src/lib/assistantBrain.ts
const scrubContact = (text) => text
  .replace(/rayssa/gi, 'Equipe Comercial')
  .replace(/\(?87\)?\s*9?8172-?7108/g, '(37) 99862-8259');

function normalizeAudioMime(mime) {
  if (mime.includes('ogg') || mime.includes('opus')) return 'audio/ogg';
  if (mime.includes('m4a') || mime.includes('aac')) return 'audio/m4a';
  if (mime.includes('webm')) return 'audio/webm';
  if (mime.includes('wav')) return 'audio/wav';
  if (mime.includes('mp3') || mime.includes('mpeg')) return 'audio/mp3';
  return mime;
}

function buildPayload(body) {
  const { query, history, systemInstruction, imageBase64, audioBase64 } = body || {};
  const userParts = [{ text: query || 'Olá!' }];

  const image = imageBase64 && imageBase64.match(/^data:(image\/[a-zA-Z+]+);base64,(.+)$/);
  if (image) userParts.push({ inlineData: { mimeType: image[1], data: image[2] } });

  const audio = audioBase64 && audioBase64.match(/^data:(audio\/[a-zA-Z0-9.+_-]+);base64,(.+)$/);
  if (audio) userParts.push({ inlineData: { mimeType: normalizeAudioMime(audio[1]), data: audio[2] } });

  const contents = [];
  if (Array.isArray(history)) {
    for (const h of history.slice(-10)) {
      contents.push({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: h.parts || h.content || '' }] });
    }
  }
  contents.push({ role: 'user', parts: userParts });

  return {
    contents,
    systemInstruction: systemInstruction ? { parts: [{ text: systemInstruction }] } : undefined,
    generationConfig: {
      temperature: 0.3,
      maxOutputTokens: body.maxOutputTokens || 4096
    },
    safetySettings: [
      { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
      { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' }
    ]
  };
}

/** Texto visível de uma resposta do Gemini (ignora partes de raciocínio). */
const textOf = (data) => {
  const parts = data?.candidates?.[0]?.content?.parts;
  return Array.isArray(parts) ? parts.filter(p => !p.thought).map(p => p.text || '').join('') : '';
};

async function generateOnce(model, payload, key) {
  const r = await fetch(`${API}/${model}:generateContent?key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!r.ok) {
    console.warn(`Gemini serverless ${model} status ${r.status}:`, (await r.text()).substring(0, 100));
    return null;
  }
  const text = textOf(await r.json());
  return text.trim() ? scrubContact(text) : null;
}

/**
 * Repassa a resposta do modelo em pedaços, conforme chega. Devolve true se algum texto
 * foi enviado (aí não dá mais para tentar outro modelo) e false se este modelo falhou antes.
 */
async function streamModel(model, payload, key, res) {
  const r = await fetch(`${API}/${model}:streamGenerateContent?alt=sse&key=${key}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!r.ok || !r.body) {
    console.warn(`Gemini stream ${model} status ${r.status}:`, (await r.text()).substring(0, 100));
    return false;
  }

  const reader = r.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let started = false;
  let usage;

  const handleEvent = (line) => {
    if (!line.startsWith('data:')) return;
    let data;
    try { data = JSON.parse(line.slice(5)); } catch { return; }
    if (data.usageMetadata) usage = data.usageMetadata;
    const text = textOf(data);
    if (!text) return;
    if (!started) {
      res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform' });
      started = true;
    }
    // A troca de contato é refeita no cliente sobre o texto inteiro (cobre nomes partidos entre pedaços)
    res.write(JSON.stringify({ t: scrubContact(text) }) + '\n');
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();
    lines.forEach(l => handleEvent(l.trim()));
  }
  if (buffer.trim()) handleEvent(buffer.trim());

  if (!started) return false;
  res.end(JSON.stringify({ done: true, model, usage }) + '\n');
  return true;
}

export default async function handler(req, res) {
  // CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const activeKey = process.env.GEMINI_API_KEY;

    if (!activeKey || !activeKey.trim()) {
      return res.status(500).json({ success: false, message: 'Chave de API do Gemini não configurada no servidor' });
    }

    const key = activeKey.trim();
    const payload = buildPayload(body);

    for (const model of MODELS) {
      try {
        if (body?.stream) {
          if (await streamModel(model, forModel(model, payload, body.thinkingLevel), key, res)) return;
        } else {
          const text = await generateOnce(model, forModel(model, payload, body.thinkingLevel), key);
          if (text) return res.status(200).json({ success: true, text, model });
        }
      } catch (e) {
        console.warn(`Model ${model} failed in serverless chat:`, e.message);
        // Se o stream já começou, encerra com o que foi enviado
        if (res.headersSent) return res.end();
      }
    }

    return res.status(200).json({ success: false, message: 'Nenhum motor cloud retornou resposta' });
  } catch (error) {
    if (res.headersSent) return res.end();
    return res.status(500).json({ success: false, error: error.message });
  }
}
