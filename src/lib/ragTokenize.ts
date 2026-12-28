/** Siglas de 2 letras que importam no negócio; as demais palavras curtas são descartadas. */
const SHORT_TERMS = new Set(['ar', 'pj', 'pf', 'pa', 'nf']);

/**
 * Tokenização compartilhada pelo RAG: remove acentos e pontuação e descarta
 * palavras com menos de 3 caracteres, exceto siglas do negócio (AR, PJ) e
 * letra + número (A1, A3, N2). "NF-e" vira "nfe".
 */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(nf|nfc|nfs|ct|mdf)-e\b/g, '$1e')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(token => token.length > 2 || SHORT_TERMS.has(token) || /^[a-z]\d$/.test(token));
}

/** Palavras que o corte de sufixo confundiria com outra (ex.: a marca "Certifica"). */
const KEEP_AS_IS = new Set(['certifica', 'certificado', 'syngular', 'synples', 'conta', 'contador']);

/** Sufixos do mais longo ao mais curto, com o tamanho mínimo do radical que sobra. */
const SUFFIXES: [string, number][] = [
  ['amento', 4], ['imento', 4], ['acao', 4], ['icao', 4], ['ador', 5], ['edor', 5],
  ['ando', 4], ['endo', 4], ['indo', 4], ['ado', 4], ['ada', 4], ['ido', 4], ['ida', 4],
  ['ar', 4], ['er', 4], ['ir', 4], ['ou', 4], ['ei', 4], ['a', 4], ['e', 4], ['o', 4],
];

function singular(word: string): string {
  if (word.length < 4 || !word.endsWith('s') || word.endsWith('ss')) return word;
  if (word.endsWith('oes')) return `${word.slice(0, -3)}ao`;
  if (word.endsWith('ais')) return `${word.slice(0, -3)}al`;
  if (/[rz]es$/.test(word)) return word.slice(0, -2);
  return word.slice(0, -1);
}

function computeStem(token: string): string {
  if (/\d/.test(token) || KEEP_AS_IS.has(token)) return token;
  const word = singular(token);
  if (KEEP_AS_IS.has(word)) return word;
  for (const [suffix, minStem] of SUFFIXES) {
    if (word.endsWith(suffix) && word.length - suffix.length >= minStem) return word.slice(0, -suffix.length);
  }
  return word;
}

const stemCache = new Map<string, string>();

/** Radical aproximado em português: "cancelar", "cancelado" e "cancelamento" viram "cancel". */
export function stem(token: string): string {
  let result = stemCache.get(token);
  if (result === undefined) {
    result = computeStem(token);
    stemCache.set(token, result);
  }
  return result;
}
