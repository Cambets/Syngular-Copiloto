import { hasSearchableText } from './ragSearch';
import { logger } from './logger';

/** Tempo máximo para ler o anexo antes de seguir sem o assunto dele. */
const READ_TIMEOUT_MS = 8_000;

const READ_INSTRUCTION =
  'Você prepara uma busca em uma base de conhecimento. Leia o anexo e devolva só o assunto, em uma linha de até 25 palavras: ' +
  'tela ou menu, código e texto do erro, produto e o que a pessoa quer. Não inclua nomes de pessoas, CPF, CNPJ, telefone nem senha. Não responda à dúvida.';

/**
 * Texto usado na busca. Quando a pessoa manda um print ou áudio quase sem
 * escrever, a IA lê o anexo e devolve o assunto; em falha, usa só o que foi escrito.
 */
export async function searchTextFor(query: string, imageBase64?: string, audioBase64?: string): Promise<string> {
  if ((!imageBase64 && !audioBase64) || hasSearchableText(query)) return query;
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
      body: JSON.stringify({
        query: query || 'Qual é o assunto deste anexo?',
        history: [],
        systemInstruction: READ_INSTRUCTION,
        imageBase64,
        audioBase64,
        thinkingLevel: 'low',
      }),
    });
    const data = res.ok ? ((await res.json()) as { success?: boolean; text?: string }) : null;
    if (data?.success && data.text) return `${query} ${data.text}`.trim();
  } catch (err) {
    logger.warn('Não foi possível ler o assunto do anexo para a busca:', err);
  }
  return query;
}
