/**
 * Base Certifica ERP Academy (src/data/certificaErpAcademy.md).
 *
 * O material vem do treinamento do fornecedor da plataforma (marca Avante);
 * para o time e para o cliente o produto é sempre Certifica ERP. O .md é
 * carregado sob demanda (chunk separado) e quebrado em um trecho RAG por
 * aula/seção. Os trechos são sempre os mesmos objetos, para a busca
 * (ragSearch.ts) indexar os 440 KB uma vez só.
 */
import type { RAGChunk } from './ragEngine';
import { logger } from './logger';

export type AcademyCoverage = 'detalhado' | 'condensado' | 'somente_video' | 'registro' | 'nao_recuperado';

interface AcademyEntry {
  course: string;
  module: string;
  lesson: string;
  coverage: AcademyCoverage;
  body: string;
}

const COVERAGE_TAG = /\s*`\[(detalhado|condensado|somente_video|registro|nao_recuperado)\]`\s*$/;

export const ACADEMY_BRAND_RULE = `
• Trechos "CERTIFICA ERP ACADEMY" vêm do material de treinamento da plataforma. Para o time e para o cliente o produto é SEMPRE "Certifica ERP" (nichos Web, Food, Agro, Clínicas, Pet, Agenda): NUNCA cite os nomes Avante, Avante Web, Avante Academy, SuportCerto nem a assistente "Ava".
• Se o trecho tiver cobertura "somente_video", "registro" ou "nao_recuperado", ou estiver em "Lacunas declaradas", diga que o passo a passo detalhado não está na base em vez de inventá-lo. Você PODE informar a senha inicial do Painel do Contador, lembrando que o sistema exige trocá-la no primeiro acesso. Nunca informe outras senhas padrão/iniciais nem credenciais de demonstração.`;

/**
 * Peso multiplicado no score de cada trecho do Academy, conforme a qualidade
 * da extração registrada no próprio material.
 */
const COVERAGE_WEIGHT: Record<AcademyCoverage, number> = {
  detalhado: 1.2, // passo a passo completo: preferido
  condensado: 1, // resumo confiável
  registro: 0.8, // inventário/anexos: útil, mas raramente responde "como fazer"
  somente_video: 0.6, // só o título; aparece para o Copiloto dizer que não há passo a passo
  nao_recuperado: 0.5, // idem, texto não extraído
};

function coverageWeight(coverage: AcademyCoverage): number {
  return COVERAGE_WEIGHT[coverage];
}

function stripHeading(line: string, hashes: string): string {
  return line.slice(hashes.length + 1).trim();
}

function parseAcademy(markdown: string): AcademyEntry[] {
  const entries: AcademyEntry[] = [];
  let course = '';
  let module = '';
  let current: AcademyEntry | null = null;

  const start = (lesson: string) => {
    if (current && current.body.trim()) entries.push(current);
    const tag = lesson.match(COVERAGE_TAG);
    current = {
      course,
      module,
      lesson: lesson.replace(COVERAGE_TAG, ''),
      // Sem marca = introdução de curso/módulo ou seção de novidades (texto resumido)
      coverage: (tag?.[1] as AcademyCoverage) ?? 'condensado',
      body: '',
    };
  };

  for (const line of markdown.split(/\r?\n/)) {
    if (line.startsWith('#### ')) {
      start(stripHeading(line, '####'));
    } else if (line.startsWith('### ')) {
      module = stripHeading(line, '###');
      start(module);
    } else if (line.startsWith('## ')) {
      course = stripHeading(line, '##').replace(/^Curso:\s*/, '').replace(/\s*\(\d+ entradas\)$/, '');
      module = '';
      start(course);
    } else if (current && !line.startsWith('# ')) {
      (current as AcademyEntry).body += `${line}\n`;
    }
  }
  if (current && (current as AcademyEntry).body.trim()) entries.push(current);
  return entries;
}

function toChunk(entry: AcademyEntry, idx: number): RAGChunk {
  const path = [entry.course, entry.module, entry.lesson].filter((p, i, arr) => p && arr.indexOf(p) === i);
  const title = path.slice(-2).join(' › ');
  const content = `CERTIFICA ERP ACADEMY (${path.join(' > ')}) [cobertura: ${entry.coverage}]\n${entry.body.trim()}`;
  const keywords = path;
  return {
    id: `academy-${idx}`,
    category: 'certifica_erp_academy',
    title,
    content,
    keywords,
    weight: coverageWeight(entry.coverage),
  };
}

let academyChunks: RAGChunk[] = [];

export const academyReady: Promise<void> = import('../data/certificaErpAcademy.md?raw')
  .then(mod => {
    academyChunks = parseAcademy(mod.default).map(toChunk);
  })
  .catch(err => logger.error('Falha ao carregar a base Certifica ERP Academy', err));

/**
 * Espera o Academy carregar (no máximo `maxMs`), para a primeira pergunta
 * após abrir o app não buscar sem ele. Nunca rejeita.
 */
export function waitForAcademy(maxMs = 3000): Promise<void> {
  return Promise.race([academyReady, new Promise<void>(resolve => setTimeout(resolve, maxMs))]);
}

/** Trechos do Academy já indexados (vazio enquanto o arquivo carrega). */
export function getAcademyChunks(): RAGChunk[] {
  return academyChunks;
}
