// Leitura da resposta de /api/chat em modo stream (NDJSON: {"t": "..."} por pedaço e {"done": true} no fim).

/** Tempo máximo sem receber nenhum pedaço antes de desistir da conexão. */
const IDLE_TIMEOUT_MS = 30_000;

/**
 * Lê o stream acumulando o texto e chamando `onText` com o total a cada pedaço.
 * Devolve o texto completo (ou o que chegou até a conexão cair); vazio se nada chegou.
 */
export async function readChatStream(res: Response, onText: (textSoFar: string) => void): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    try {
      const event = JSON.parse(line) as { t?: string; done?: boolean };
      if (event.t) {
        text += event.t;
        onText(text);
      }
    } catch {
      // linha incompleta ou inválida: ignora
    }
  };

  try {
    for (;;) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const idle = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('stream parado')), IDLE_TIMEOUT_MS);
      });
      const { done, value } = await Promise.race([reader.read(), idle]).finally(() => clearTimeout(timer));
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    }
    handleLine(buffer);
  } catch {
    void reader.cancel().catch(() => undefined);
  }
  return text;
}

/** A resposta veio em modo stream? (servidor antigo responde JSON comum) */
export const isChatStream = (res: Response) => (res.headers.get('content-type') ?? '').includes('ndjson');
