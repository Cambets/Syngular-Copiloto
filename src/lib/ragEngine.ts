/**
 * RAG ENGINE (Retrieval-Augmented Generation) - Syngular AI
 * Monta o índice de trechos (produtos, regras, operação e Academy) e devolve os
 * mais relevantes para a pergunta. A pontuação fica em ragSearch.ts.
 */

import type { Product, CustomRule } from '../contexts/AppContext';
import { JORNADA_SYNPLES_KB } from '../data/syngularOperationalKB';
import { tokenize } from './ragTokenize';
import { getAcademyChunks } from './academyKB';
import { analyzeQuery, searchChunks, type HistoryMessage } from './ragSearch';

export interface RAGChunk {
  id: string;
  category: 'produto' | 'operacional' | 'iti_regulamentacao' | 'vendas_script' | 'regra_customizada' | 'jornada_synples' | 'certifica_erp_academy';
  title: string;
  content: string;
  keywords: string[];
  score?: number;
  /** Multiplicador aplicado ao score final (padrão 1). */
  weight?: number;
}

/** "1_criacao_pedido_gf_sis" -> "criacao pedido gfsis" */
const readableKey = (key: string) =>
  key.replace(/^\d+_/, '').replace(/_/g, ' ').replace('gf sis', 'gfsis').replace('cnp j', 'cnpj');

/** Texto corrido de uma seção do JSON, com os nomes dos campos como rótulos. */
function flattenSection(value: unknown, depth = 0): string {
  const indent = '  '.repeat(depth);
  if (Array.isArray(value)) return value.map(v => `\n${indent}- ${flattenSection(v, depth + 1).trim()}`).join('');
  if (value && typeof value === 'object') {
    return Object.entries(value)
      .map(([key, v]) => `\n${indent}- ${readableKey(key)}: ${flattenSection(v, depth + 1)}`)
      .join('');
  }
  return String(value);
}

const JORNADA_CHUNKS: RAGChunk[] = Object.entries(JORNADA_SYNPLES_KB.content).flatMap(([area, sections]) =>
  Object.entries(sections).map(([key, section]) => ({
    id: `jornada-${area}-${key}`,
    category: 'jornada_synples' as const,
    title: `${readableKey(area)} › ${readableKey(key)}`,
    keywords: [readableKey(key)],
    content: `GUIA DA JORNADA SYNPLES E DO AGR (${readableKey(area)} > ${readableKey(key)}):\n${flattenSection(section).trim()}`
  }))
);

/**
 * Constrói o índice de documentos RAG a partir da base de produtos, regras operacionais e personalizadas
 */
export function buildRAGIndex(knowledgeBase: Product[], customRules: CustomRule[] = []): RAGChunk[] {
  const chunks: RAGChunk[] = [];

  // 1. Indexar Produtos e Módulos do Ecossistema Syngular
  knowledgeBase.forEach(prod => {
    // Chunk Geral do Produto
    chunks.push({
      id: `prod-${prod.id}`,
      category: 'produto',
      title: prod.name,
      keywords: [prod.name, prod.category, ...prod.keywords],
      content: `PRODUTO: ${prod.name} (Categoria: ${prod.category})\nRESUMO / PITCH: ${prod.pitch}\nDETALHES E FUNCIONALIDADES:\n${prod.description}`
    });

    // Chunks de Objeções Específicas
    if (prod.objections && prod.objections.length > 0) {
      prod.objections.forEach((obj, idx) => {
        chunks.push({
          id: `obj-${prod.id}-${idx}`,
          category: 'vendas_script',
          title: `Objeção: ${prod.name} - ${obj.question}`,
          keywords: [prod.name, ...tokenize(obj.question), 'objecao', 'duvida', 'resposta'],
          content: `TRATAMENTO DE OBJEÇÃO (${prod.name}):\nPergunta/Dúvida do cliente: "${obj.question}"\nResposta e Argumento recomendado: "${obj.answer}"`
        });
      });
    }
  });

  // 2. Indexar Regras Ensinadas pela Equipe (Alta Prioridade)
  customRules.forEach((rule, idx) => {
    chunks.push({
      id: `rule-${rule.id || idx}`,
      category: 'regra_customizada',
      title: `Regra Prioritária Ensinada: ${rule.rule.substring(0, 40)}...`,
      keywords: tokenize(rule.rule),
      content: `⚡ REGRA PRIORITÁRIA ENSINADA PELA EQUIPE (ID: ${rule.id}):\n${rule.rule}`
    });
  });

  // 3. Indexar Base Operacional: Jornada Synples & Syn Pass
  chunks.push({
    id: 'op-synpass',
    category: 'jornada_synples',
    title: 'Jornada Synples, Syn Pass e Emissão PJ A1 no Celular',
    keywords: ['synpass', 'syn pass', 'jornada synples', 'pj a1', 'app syn', 'celular', 'emissao online', 'nuvem', 'validacao', 'puk', 'pin'],
    content: `JORNADA SYNPLES & SYN PASS:\n- Syn Pass é o certificado PF em nuvem gratuito (validade 3 a 5 anos) emitido no App Syn.\n- Usado para emitir o PJ A1 online no celular ou no módulo público sem custo extra.\n- CPF do Syn Pass e CPF do titular do PJ A1 devem ser idênticos.\n- A primeira emissão é sempre a do Syn Pass (PF), depois o PJ A1.`
  });

  // 4. Indexar Base Operacional: Normas ITI, Credenciamento e Guia do AGR
  chunks.push({
    id: 'op-credenciamento-agr',
    category: 'iti_regulamentacao',
    title: 'Normas ITI, Credenciamento de AR/PA e Requisitos do AGR',
    keywords: ['iti', 'credenciamento', 'ar', 'pa', 'agr', 'biometria', 'futronic', 'fs80h', 'fs88h', 'webcam', 'bitlocker', 'windows pro', 'clt', 'salario devolutivo', 'sync'],
    content: `CREDENCIAMENTO DE AR & REQUISITOS ITI (SYNGULAR):\n- Hardware: Windows 10/11 Pro, BitLocker ativo, senha de admin com a Syngular.\n- Kit Biométrico: Futronic FS80H/FS88H + Webcam HD.\n- Capacitação: Curso de AGR 100% online de 1 dia + Certificado A3 em token.\n- Contratação CLT do AGR na Syngular com mecanismo de salário devolutivo no fechamento quinzenal.\n- Zero Start Fee, zero taxa de auditoria anual e GFSIS 100% gratuito.`
  });

  // 5. Indexar Script Comercial & Tabela de Preço Fixo
  chunks.push({
    id: 'op-script-vendas',
    category: 'vendas_script',
    title: 'Modelo Comercial de Custo Fixo, Pós-Pago e Script de Prospecção',
    keywords: ['comercial', 'vendas', 'preco fixo', 'pos pago', 'lucro liquido', 'quinzenal', 'pj a1', 'pf a1', 'meta', '20 certificados', 'credito operacional'],
    content: `MODELO COMERCIAL SYNGULAR:\n- Modelo de Preço Fixo: Parceiro paga valor de custo e todo o excedente é lucro líquido.\n- Pós-pago quinzenal com limite de crédito operacional inicial de R$ 2.500,00.\n- Sem taxa de implantação nem mensalidade fixa (volume projetado: 20 cert/mês).\n- Contato Comercial Oficial: Equipe Comercial Syngular | WhatsApp: (37) 99862-8259.`
  });

  // 6. Indexar Suporte Técnico N2 (SEFAZ & ERP)
  chunks.push({
    id: 'op-suporte-n2-sefaz',
    category: 'operacional',
    title: 'Diretrizes de Suporte Técnico N2 - Diagnóstico SEFAZ e ERP',
    keywords: ['sefaz', 'n2', 'suporte', 'rejeicao', 'xml', 'schema', 'nfe', 'nfce', 'cte', 'mdfe', 'csc', 'token', 'cst', 'cfop', 'a1', 'pfx'],
    content: `DIRETRIZES DE SUPORTE N2:\n- Diagnóstico obrigatório em 3 blocos: 1) Causa provável do erro, 2) Como verificar no banco/ERP, 3) Passo a passo de resolução.\n- Certificado A1 (.pfx) obrigatório no ambiente web.\n- Parâmetros NFC-e: Série, Último Número, Código CSC e ID do Token.`
  });

  // 7. Indexar Painel do Contador (Certifica ERP & Certifica Nota)
  chunks.push({
    id: 'op-painel-do-contador',
    category: 'operacional',
    title: 'Painel do Contador (Certifica ERP & Certifica Nota) - Acesso, XMLs em Lote, SPED e Base do Cliente',
    keywords: [
      'painel do contador', 'contador', 'contabilidade', 'certifica erp', 'certifica nota', 
      'certifica notas', 'todos os nichos', 'faturamento', 'cadastros', 'licenca', 
      'senha 123', 'xml', 'download em lote', 'zip', 'cnpj', 'sped fiscal', 
      'sped contribuicoes', 'apuracoes', 'relatorios fiscais', 'base do cliente', 
      'pdv', 'limitacao pdv', 'vincular contabilidade', 'recurso auxiliar gratuito'
    ],
    content: `PAINEL DO CONTADOR (CERTIFICA ERP & CERTIFICA NOTA):
• O Painel do Contador é um recurso auxiliar GRATUITO integrado nativamente aos produtos Certifica ERP (em TODOS os nichos: Web, Food, Agro, Clínicas, Pet, Agenda e Varejo) e no Certifica Nota (Certifica Notas).
• Finalidade: Centraliza o acompanhamento fiscal, consultas e relatórios de todas as empresas atendidas pela mesma contabilidade.
• Acesso Automático: O usuário do contador é gerado automaticamente quando a contabilidade cadastrada (em Faturamento → Cadastros → Contabilidade → Criar) é vinculada à licença do cliente no campo 'Contabilidade'. Não é necessário criar usuário manual para o Painel do Contador.
• Primeiro Acesso: Feito pela tela de login padrão do sistema com a senha inicial '123' (obrigatoriamente solicita nova senha pessoal no primeiro login).
• Download de XML em Lote: Permite baixar XMLs por tipo de documento, mês e ano, gerando arquivo .zip com pastas separadas pelo CNPJ de cada empresa.
• Consultas & Apurações: Relatórios fiscais, resumos tributários de entradas e saídas, relatórios financeiros e geração de SPED Fiscal e SPED de Contribuições (se a base do cliente estiver configurada).
• Acesso à Base do Cliente: Contador pode entrar no ambiente do cliente para apoiar em emissões, ajustes tributários em produtos/serviços e suporte.
• RESTRIÇÃO CRÍTICA: Ao entrar na base do cliente, o contador NÃO TEM ACESSO AO PDV (PONTO DE VENDA).
• Ponto de Atenção: A opção 'Criar Usuário' no cadastro de contabilidade dá acesso como operador ao sistema do cliente; o acesso ao Painel do Contador é liberado exclusivamente pelo vínculo à licença do cliente.`
  });

  // 8. Guia detalhado da Jornada Synples e do AGR (um trecho por seção do JSON)
  chunks.push(...JORNADA_CHUNKS);

  // 9. Certifica ERP Academy (material de treinamento, um trecho por aula)
  chunks.push(...getAcademyChunks());

  return chunks;
}

/** Aviso para a IA quando a pergunta tem assunto, mas nenhum trecho o cobre. */
const NO_MATCH_NOTICE = `
🔍 BUSCA NA BASE: nenhum trecho relevante foi encontrado para esta pergunta.
Se o assunto estiver nas seções fixas destas instruções, responda por elas. Se não estiver, diga com clareza que não encontrou isso na base, sem inventar menus, passos ou valores.
`;

/**
 * Recupera os topK trechos mais relevantes. O histórico (sem a pergunta atual)
 * completa o assunto de perguntas de continuação, como "e no celular?".
 */
export function retrieveRelevantContext(
  query: string,
  knowledgeBase: Product[],
  customRules: CustomRule[] = [],
  topK: number = 4,
  history: HistoryMessage[] = []
): { contextText: string; matchedChunks: RAGChunk[] } {
  const terms = analyzeQuery(query, history);
  if (terms.length === 0) {
    return { contextText: '', matchedChunks: [] };
  }

  const topMatches = searchChunks(buildRAGIndex(knowledgeBase, customRules), terms, topK);

  if (topMatches.length === 0) {
    return { contextText: NO_MATCH_NOTICE, matchedChunks: [] };
  }

  const contextText = `
=========================================================================
🔍 CONTEXTO RECUPERADO VIA RAG (MATERIAIS E ESPECIFICAÇÕES SYNGULAR)
=========================================================================
${topMatches.map((match, i) => `
[TRECHO ${i + 1} | Relevância: ${Math.round(match.score ?? 0)} pts | ${match.title}]
${match.content}
-------------------------------------------------------------------------`).join('\n')}
`;

  return { contextText, matchedChunks: topMatches };
}
