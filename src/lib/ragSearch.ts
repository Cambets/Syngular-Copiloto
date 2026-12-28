/**
 * Busca do RAG: escolhe os trechos mais relevantes por palavras (radical,
 * sinônimos, correção de digitação e raridade). Não usa embeddings.
 */
import type { RAGChunk } from './ragEngine';
import { stem, tokenize } from './ragTokenize';
import { contentWords, isSalesQuestion, synonymsOf } from './ragVocabulary';

export interface HistoryMessage {
  role: 'user' | 'model';
  parts: string;
}

interface QueryTerm {
  word: string;
  /** 1 para a pergunta atual; menor para o assunto herdado da pergunta anterior */
  weight: number;
}

interface DocIndex {
  title: Set<string>;
  keywords: Set<string>;
  counts: Map<string, number>;
  words: Set<string>;
}

const PREVIOUS_QUESTION_WEIGHT = 0.6;
const SYNONYM_WEIGHT = 0.6;
/** Parte mínima do assunto da pergunta que um trecho precisa cobrir para ser enviado. */
const MIN_COVERAGE = 0.4;
/**
 * Pergunta longa: basta cobrir a parte equivalente a este número de palavras. Sem isso,
 * quanto mais o cliente explica o caso, menos trechos passam no filtro.
 */
const MAX_TERMS_TO_COVER = 6;
/** Teto da raridade no cálculo da cobertura: uma palavra desconhecida não anula as demais. */
const MAX_IMPORTANCE = 3.5;
/** Pergunta que se apoia na anterior: "e no celular?", "como faço isso?". */
const FOLLOW_UP = /^\s*(e|mas|entao|então)\s|\b(isso|isto|esse|essa|este|dele|dela|nele|nela|disso|nisso)\b/i;

/** Assunto da pergunta, completado pela pergunta anterior quando ela é uma continuação. */
export function analyzeQuery(query: string, history: HistoryMessage[] = []): QueryTerm[] {
  const current = contentWords(query);
  const terms = current.map(word => ({ word, weight: 1 }));
  if (current.length > 1 && !FOLLOW_UP.test(query)) return terms;

  const currentStems = new Set(current.map(stem));
  const previousQuestions = history.filter(m => m.role === 'user').reverse();
  for (const message of previousQuestions.slice(0, 3)) {
    const previous = contentWords(message.parts);
    if (previous.length < 2) continue;
    const inherited = previous.filter(word => !currentStems.has(stem(word)));
    return [...terms, ...inherited.map(word => ({ word, weight: PREVIOUS_QUESTION_WEIGHT }))];
  }
  return terms;
}

// Trechos fixos (Academy) são indexados uma vez só; os demais, a cada consulta.
const docCache = new WeakMap<RAGChunk, DocIndex>();

function indexDoc(chunk: RAGChunk): DocIndex {
  const cached = docCache.get(chunk);
  if (cached) return cached;
  const stemsOf = (text: string) => tokenize(text).map(stem);
  const words = tokenize(`${chunk.title} ${chunk.content} ${chunk.keywords.join(' ')}`);
  const counts = new Map<string, number>();
  for (const s of words.map(stem)) counts.set(s, (counts.get(s) ?? 0) + 1);
  const doc = {
    title: new Set(stemsOf(chunk.title)),
    keywords: new Set(stemsOf(chunk.keywords.join(' '))),
    counts,
    words: new Set(words),
  };
  docCache.set(chunk, doc);
  return doc;
}

/** Distância de edição limitada: troca, falta, sobra ou inversão de letras. */
function editDistance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1);
      }
    }
  }
  return rows[a.length][b.length];
}

/** Palavra da base mais parecida com uma que não existe nela ("impresora" -> "impressora"). */
function correctTypo(word: string, docs: DocIndex[]): string {
  if (word.length < 5 || /\d/.test(word)) return word;
  const candidates = new Map<string, number>();
  for (const doc of docs) {
    for (const w of doc.words) {
      if (w[0] === word[0] && Math.abs(w.length - word.length) <= 1) candidates.set(w, (candidates.get(w) ?? 0) + 1);
    }
  }
  const [closest] = [...candidates]
    .filter(([candidate]) => editDistance(word, candidate) === 1)
    .sort((a, b) => b[1] - a[1]);
  return closest?.[0] ?? word;
}

function countDocs(docs: DocIndex[]): Map<string, number> {
  const frequency = new Map<string, number>();
  for (const doc of docs) {
    for (const s of doc.counts.keys()) frequency.set(s, (frequency.get(s) ?? 0) + 1);
  }
  return frequency;
}

/** Título vale 5, palavra-chave 4 e cada ocorrência 1 (até 5). */
function fieldScore(doc: DocIndex, term: string): number {
  const count = doc.counts.get(term);
  if (!count) return 0;
  return (doc.title.has(term) ? 5 : 0) + (doc.keywords.has(term) ? 4 : 0) + Math.min(count, 5);
}

/** Trechos relevantes, do maior para o menor score; vazio se nada cobre o assunto. */
export function searchChunks(chunks: RAGChunk[], queryTerms: QueryTerm[], topK: number): RAGChunk[] {
  const docs = chunks.map(indexDoc);
  const frequency = countDocs(docs);
  // Palavra rara na base ("seupos") vale mais que palavra comum ("sistema")
  const rarity = (term: string) => Math.log(1 + docs.length / (1 + (frequency.get(term) ?? 0)));

  const terms = queryTerms.map(({ word, weight }) => {
    const root = stem(word);
    const known = frequency.has(root) || synonymsOf(root).length > 0 ? root : stem(correctTypo(word, docs));
    const variants = [{ term: known, factor: 1 }, ...synonymsOf(known).map(term => ({ term, factor: SYNONYM_WEIGHT }))];
    return { variants, weight, importance: weight * Math.min(rarity(known), MAX_IMPORTANCE) };
  });
  const totalImportance = terms.reduce((sum, t) => sum + t.importance, 0) * Math.min(1, MAX_TERMS_TO_COVER / terms.length);
  const sales = isSalesQuestion(queryTerms.map(t => stem(t.word)));

  const scored = chunks.map((chunk, i) => {
    let score = 0;
    let covered = 0;
    for (const { variants, weight, importance } of terms) {
      let best = 0;
      let bestFactor = 0;
      for (const { term, factor } of variants) {
        const value = fieldScore(docs[i], term) * rarity(term) * factor;
        if (value > best) best = value;
        if (value > 0) bestFactor = Math.max(bestFactor, factor);
      }
      score += best * weight;
      covered += importance * bestFactor;
    }
    const coverage = totalImportance > 0 ? Math.min(1, covered / totalImportance) : 0;
    // Trecho que cobre o assunto inteiro vence o que repete muito uma palavra só
    score *= coverage * (chunk.weight ?? 1);
    if (chunk.category === 'regra_customizada') score *= 2.5;
    if (chunk.category === 'vendas_script' && sales) score *= 1.5;
    return { chunk, score, coverage };
  });

  return scored
    .filter(s => s.score > 0 && s.coverage >= MIN_COVERAGE)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(s => ({ ...s.chunk, score: s.score }));
}

/** O texto sozinho basta para buscar? Falso para um print com "o que é isso?". */
export const hasSearchableText = (query: string): boolean => contentWords(query).length > 1;
