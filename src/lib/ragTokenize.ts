/**
 * Tokenização compartilhada pelo RAG: remove acentos e pontuação e
 * descarta tokens com menos de 3 caracteres.
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 2);
}
