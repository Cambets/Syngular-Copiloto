// Vocabulário da busca: edite aqui quando a equipe falar de um jeito e o material de outro.
import { stem, tokenize } from './ragTokenize';

/**
 * Palavras que a equipe usa como equivalentes. Quem pergunta por uma também
 * encontra as outras, com nota menor que a da palavra exata.
 */
const SYNONYM_GROUPS: string[][] = [
  ['maquininha', 'maquina', 'adquirente', 'tef', 'cartao'],
  ['imprimir', 'impressora', 'impressao'],
  ['emitir', 'emissao', 'gerar'],
  ['preco', 'valor', 'custo', 'custa', 'caro', 'plano'],
  ['celular', 'aplicativo', 'app', 'smartphone'],
  ['nota', 'nfe', 'nf'],
  ['cupom', 'nfce'],
  ['instalar', 'configurar', 'parametro'],
  ['conectar', 'integrar', 'integracao'],
  ['vencimento', 'vencer', 'validade', 'expirar', 'renovar', 'renovacao'],
  ['pagar', 'pagamento'],
  ['lancar', 'lancamento'],
  ['requisito', 'exigencia', 'documento'],
  ['erro', 'rejeicao', 'falha'],
  ['retirada', 'sangria'],
  ['biometria', 'biometrica', 'biometrico'],
  ['synpass', 'syn', 'pass'],
  ['assinar', 'assina', 'assinado', 'assinatura', 'assinador', 'signer'],
];

/** Palavras comuns que não dizem o assunto da pergunta. */
const STOPWORDS = new Set(tokenize(`
  como para por pelo pela com sem que qual quais quando quanto quantos quanta onde quem porque pra pro
  uma uns umas dos das nos nas aos num numa isso isto esse essa este esta ele ela eles elas dele dela deles
  meu minha meus minhas seu sua seus suas nosso nossa voce voces gente
  nao sim mais menos muito muita tambem ainda agora depois antes entao mas aqui ali tudo nada algum alguma
  ser sao era foi ter tem tinha tenho estar esta estou estao esta vai vou fica ficou novo nova
  fazer faco faz feito fiz quero queria preciso precisa consigo consegue posso pode podemos devo deve
  ola bom boa dia tarde noite oi obrigado obrigada favor ajuda ajudar explica explicar saber sobre
  funciona funcionar funcionou acontece aconteceu outro outra passo resolver resolvo
  sei dizer seja sejam afins etc
`));

/** Palavras que indicam conversa de venda (preço, objeção, concorrência). */
const SALES_STEMS = new Set(tokenize(
  'preco valor custo custa caro barato desconto plano proposta vender venda objecao concorrente concorrencia vantagem diferencial comprar argumento'
).map(stem));

const synonymMap = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  const stems = [...new Set(group.map(stem))];
  for (const s of stems) {
    synonymMap.set(s, [...(synonymMap.get(s) ?? []), ...stems.filter(other => other !== s)]);
  }
}

export const synonymsOf = (term: string): string[] => synonymMap.get(term) ?? [];

/** Palavras que dizem o assunto do texto, sem palavras comuns nem repetição de radical. */
export function contentWords(text: string): string[] {
  const byStem = new Map<string, string>();
  for (const word of tokenize(text)) {
    if (!STOPWORDS.has(word) && !byStem.has(stem(word))) byStem.set(stem(word), word);
  }
  return [...byStem.values()];
}

export const isSalesQuestion = (terms: string[]): boolean => terms.some(t => SALES_STEMS.has(t));
