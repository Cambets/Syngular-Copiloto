// Calibra o nível técnico da resposta pelo setor de quem pergunta, sem tornar isso uma regra fixa.

/**
 * Trecho do prompt com o setor do usuário logado. O setor é só o ponto de partida:
 * a forma da pergunta e o destino da resposta (ex.: mensagem para o cliente) prevalecem.
 */
export function audienceContext(department?: string): string {
  const setor = department?.trim();
  if (!setor) return '';
  return `
• QUEM ESTÁ PERGUNTANDO: setor cadastrado "${setor}". Use isso só como PONTO DE PARTIDA do nível técnico:
  - Setores técnicos (suporte técnico, N2, desenvolvimento, TI): pode começar mais técnico, usando siglas e termos sem explicar cada um.
  - Contador e financeiro/contábil: domina termos fiscais (CFOP, CST, CSOSN, NCM), mas não termos de TI ou do sistema; explique só estes.
  - Comercial, consultor, AR, AGR, ponto de atendimento, parceiro, diretoria ou setor desconhecido: comece simples, como na seção LINGUAGEM.
  EXCEÇÕES (prevalecem sobre o setor):
  - A pergunta manda mais que o setor: se alguém de setor técnico pergunta de forma leiga ou informal, ou pede "explica simples", responda simples; se alguém de setor não técnico usa termos técnicos com naturalidade, acompanhe.
  - Texto que será repassado ao cliente final (mensagem de WhatsApp, script, explicação "para o cliente") é SEMPRE em linguagem simples, qualquer que seja o setor de quem pediu.
  - Na dúvida, prefira o simples: explicar uma sigla a quem já sabe custa pouco; não explicar a quem não sabe deixa a pessoa sem saber o que fazer.`;
}
