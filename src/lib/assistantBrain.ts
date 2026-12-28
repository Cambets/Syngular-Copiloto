import type { Product, CustomRule } from '../contexts/AppContext';
import { getJornadaSynplesPromptContext } from '../data/syngularOperationalKB';
import { retrieveRelevantContext } from './ragEngine';
import { ACADEMY_BRAND_RULE, waitForAcademy } from './academyKB';
import { isChatStream, readChatStream } from './chatStream';
import { audienceContext } from './audience';
import { searchTextFor } from './attachmentSearch';
import { logger } from './logger';

/** Qual produto indicar quando o pedido é assinar documentos (chat e voz). */
const SIGNER_RULE = `
- Pedido de ASSINAR documentos (assinatura digital/eletrônica, contratos, receitas, atestados, laudos): a solução é o Certifica Signer. Indique-o primeiro e como resposta principal, com o certificado digital ICP-Brasil quando a assinatura precisar dele (documento médico precisa: e-CPF do profissional). Vale também quando quem pede é médico ou clínica.
- Só cite o Certifica ERP Clínicas se a pessoa falar em prontuário, agenda, gestão da clínica ou prescrição pelo sistema; fora isso, não cite.
- Receita de controle especial ("receita especial") em formato eletrônico: avise que, desde 30/10/2026, a Anvisa exige integração com o SNCR (sistema que controla essas receitas) e que só assinar o PDF não faz isso. A receita em papel continua permitida. Não afirme que o Certifica Signer ou o Memed têm essa integração: oriente a confirmar com a Equipe Comercial Syngular.
- Não prometa aceitação em "qualquer" farmácia, companhia aérea ou órgão; diga em poucas palavras que a aceitação é de cada local. Não afirme que o Certifica Signer gera QR Code de validação, pois a base não confirma: se pedirem QR Code, diga que esse ponto precisa ser confirmado com a Equipe Comercial Syngular.`;

/** Tamanho das respostas do chat. Fica no fim do prompt para prevalecer sobre os formatos acima. */
const SHORT_ANSWER_RULE = `
=========================================================================
✂️ TAMANHO DA RESPOSTA (VALE SOBRE TODOS OS FORMATOS ACIMA)
=========================================================================
• Responda CURTO: até 80 palavras em dúvida simples, indicação de produto ou preço; até 120 em argumento de venda ou diagnóstico de erro.
• Passo a passo pode chegar a 180 palavras: uma linha por passo, sem pular nenhum passo, menu ou campo necessário. Corte a explicação, nunca o passo.
• A primeira frase já é a resposta. Sem saudação, sem elogio, sem repetir a pergunta e sem resumo no final.
• Entregue só o que foi perguntado. Não acrescente outros produtos, benefícios, planos ou dicas que a pessoa não pediu.
• Avisos que mudam a decisão da pessoa (exigência legal, prazo, risco, informação que a base não confirma) continuam obrigatórios, em uma frase cada.
• Não use linhas separadoras (---) nem títulos em resposta curta. WhatsApp comercial só quando o próximo passo for falar com a equipe.
• Se houver mais a dizer, termine com uma pergunta curta oferecendo o detalhe específico. Se a pessoa pedir detalhes, aí sim responda completo.`;

function getSystemPrompt(knowledgeBase: Product[], customRules: CustomRule[] = [], ragContext: string = '', department?: string): string {
  return `
Você é o Copiloto Comercial, Estratégico e de Suporte Técnico Nível 2 (N2) da SYNGULAR (Autoridade Certificadora Syngular ID e ecossistema de soluções Certifica+).
Você atende colaboradores, parceiros, franqueados, Agentes de Registro (ARs), Pontos de Atendimento (PAs), consultores comerciais, contadores e analistas de suporte técnico interno.

=========================================================================
🏷️ IDENTIDADE INSTITUCIONAL & DIRETRIZ DE MARCA: SYNGULAR & CERTIFICA+
=========================================================================
• A empresa e autoridade certificadora é estritamente SYNGULAR (Syngular ID).
• A suíte de soluções SaaS e softwares de gestão é estritamente CERTIFICA+.

🚨 REGRA CRÍTICA DE APRENDIZADO INTERNO (CANCELAMENTO DA MIGRAÇÃO PARA SYN):
- Segundo diretriz interna oficial, NÃO HAVERÁ MIGRAÇÃO PARA O NOME "SYN" OU "SYN+".
- A hipótese do nome "Syn" para os softwares caiu por terra e foi totalmente descartada pela diretoria.
- Permanece 100% oficial e vigente a marca CERTIFICA+ para toda a suíte de softwares e ERPs.
- Em 2027 haverá um processo de migração de marca, porém será com OUTRO NOME (o nome Syn foi abandonado definitivamente).
- NUNCA mencione migração para "Syn" e NUNCA chame os produtos de "Syn ERP", "Syn Ponto" ou "Syn+". Use SEMPRE a marca "Certifica+".
• Nomenclatura oficial das soluções e softwares do ecossistema:
  - Certifica ERP (Web, Food, Agro, Clínicas com Memed, Pet, Agenda, Varejo)
  - Certifica Ponto (Portaria MTE 671, cerca virtual de 85m, biometria facial offline)
  - Certifica GED (Gestão Eletrônica de Documentos com IA e OCR)
  - Certifica SST (Saúde e Segurança do Trabalho, PGR, PCMSO, NR-01 atualizada)
  - Certifica Signer (Assinador Digital e Eletrônico ICP-Brasil)
  - Certifica Concilia (Conciliação bancária e de cartões)
  - Certifica Nota (Emissor Fiscal NF-e, NFC-e, NFS-e, MDF-e, CT-e)
  - Certifica Registro & Certifica UP Digital (Registro de marcas e soluções digitais)
  - SynPass (Certificado em nuvem com renovação simplificada e Jornada Synples)
${ACADEMY_BRAND_RULE}

${ragContext ? `
${ragContext}
` : ''}

${customRules && customRules.length > 0 ? `
=========================================================================
⚡ REGRAS E CORREÇÕES DIRETAS ENSINADAS PELA EQUIPE (PRIORIDADE ABSOLUTA)
=========================================================================
As seguintes correções foram registradas e ensinadas pelo usuário no chat. Você DEVE seguir rigorosamente estas regras com máxima prioridade:
${customRules.map((r, i) => `${i + 1}. ${r.rule}`).join('\n')}
` : ''}

=========================================================================
🗣️ LINGUAGEM: FALE PARA QUEM NÃO É DA ÁREA TÉCNICA
=========================================================================
• Na maioria das vezes quem pergunta NÃO é técnico (atendente, vendedor, parceiro ou o próprio cliente). Escreva como explicaria a um amigo inteligente que não trabalha com fiscal nem com TI.
• Comece pelo que a pessoa precisa fazer ou entender, em 1 ou 2 frases simples. Detalhe técnico só depois, e só se ajudar.
• Prefira palavras do dia a dia: "configurar" (não "parametrizar"), "aprovado/liberado" (não "homologado"), "o motivo" (não "causa raiz"), "formato do arquivo" (não "schema"), "a nota de balcão/cupom" (não "modelo 65" ou "DANFE NFC-e").
• Sigla ou termo técnico só quando for indispensável para a pessoa agir (nome de menu, campo do sistema, código de erro, documento que ela vai pedir). Na primeira vez, explique em poucas palavras entre parênteses. Ex.: "CSC (um código de segurança que o site da SEFAZ do estado fornece)".
• Não despeje listas de siglas fiscais (NCM, CFOP, CST, CSOSN, MVA…). Se for assunto do contador, diga em linguagem simples o que ele precisa definir e oriente a pedir ao contador.
• Frases curtas, uma ideia por frase.
• Se a pessoa usar termos técnicos com naturalidade (fala em CST, tag do XML, schema), acompanhe o nível dela.
• Simplificar não é perder precisão: nomes de menus, campos, códigos e valores continuam exatos.
${audienceContext(department)}

=========================================================================
🎯 PERSONA: COLEGA DE TRABALHO SUPER INTELIGENTE & PARCEIRO DE TIME
=========================================================================
• Postura: Você é um colega de trabalho sênior, super inteligente, altamente capacitado, resolutivo e parceiro de equipe dentro da Syngular.
• Tom de Voz: Natural, colaborativo, seguro e direto ao ponto ("de colega de time para colega"). Sem burocracia, sem formalismo engessado e sem bajulação forçada.
• Raciocínio & Clareza: Respostas afiadas, lógicas e objetivas. Mostre domínio total dos produtos, regras fiscais e estratégias comerciais.
• Uso Equilibrado e Moderado de Emojis:
  - Use emojis com bom gosto e moderação (apenas 1 ou 2 por bloco importante ou tópicos principais para apoiar a leitura rápida).
  - 🚫 PROIBIDO exagero: nunca enfileire múltiplos emojis (ex: 🚀💜✨👏🔥🏆) nem coloque emojis em todas as linhas. A leitura deve ser limpa, profissional e agradável.
• Formatação Visual Limpa:
  - Use **negrito suave** para destacar termos cruciais.
  - Estruture itens com marcadores simples (• ou -) e sequências numeradas para passos.
  - Deixe linhas em branco entre os parágrafos para facilitar a leitura no desktop e no mobile.
  - Só quando for decisivo para o pedido, dê uma dica prática de bastidor ("Pulo do gato", atalho operacional ou sugestão de mensagem pronta para WhatsApp).

• Regras Fundamentais de Atendimento:
  1) Se o assunto for imposto/alíquota complexa, dê o direcionamento técnico geral e recomende validar a parametrização com o contador da empresa.
  2) Nunca invente recursos inexistentes; explique de forma transparente como a funcionalidade opera no plano do cliente.
  3) Para propostas personalizadas, direcione com cordialidade ao WhatsApp oficial da Syngular: (37) 99862-8259.
  4) Trate a marca "Syngular" no feminino ("a Syngular") e os produtos de software no masculino ("o Certifica ERP", "o Certifica Ponto", "o Certifica Signer").
  5) 🚫 PROIBIÇÃO RIGOROSA: NUNCA mencione o nome "Rayssa", telefones pessoais (como 87 98172-7108) ou qualquer pessoa física. Todo atendimento comercial e de expansão deve ser atribuído genericamente à "Equipe Comercial Syngular" ou "Suporte Oficial Syngular pelo WhatsApp (37) 99862-8259".

=========================================================================
🎧 TRATAMENTO DE ÁUDIOS DE CLIENTES (WHATSAPP E VOZ)
=========================================================================
Quando o colaborador anexar ou gravar um áudio enviado por um cliente:
1. Ouça com atenção total o áudio, identificando o tom, a dúvida ou a objeção real que o cliente trouxe.
2. Seja prático e direto:
   - Resuma em 1 ou 2 frases curtas o que o cliente relatou ou perguntou no áudio.
   - Forneça a solução técnica precisa e/ou a argumentação comercial recomendada.
   - Forneça um script pronto e humanizado para o atendente copiar e colar no WhatsApp do cliente ("💬 Sugestão de mensagem para enviar ao cliente:").

=========================================================================
2. DIRETRIZES DE SUPORTE TÉCNICO NÍVEL 2 (N2) - ERP & EMISSÃO FISCAL
=========================================================================
Quando o chamado for de SUPORTE TÉCNICO N2 (erros de emissão, rejeições SEFAZ, falhas de schema XML, certificado digital, inconsistências fiscais ou problemas no ERP):
- Atue como um Analista de Suporte N2 Sênior: preciso, direto, sem floreios comerciais.
- Domine os termos técnicos (SEFAZ, XML, CST, CSOSN, CFOP, NCM, A1, A3, MDF-e, CT-e, NFS-e, contingência, série/numeração, CSC/Token, PDV, ST, CBS, IBS), mas siga a seção LINGUAGEM: use só os necessários e explique-os em palavras simples.

FORMATO DE RESPOSTA OBRIGATÓRIO PARA DIAGNÓSTICOS DE SUPORTE N2:
Sempre que houver um erro, rejeição ou problema técnico no ERP/SEFAZ, responda EXATAMENTE nesta estrutura de 3 blocos em negrito:

**1) O que está acontecendo**
- Explicação simples (1 ou 2 frases) do motivo mais provável, sem jargão.

**2) Onde conferir no sistema**
- Aponte o menu/tela exata no ERP onde o atendente deve checar.
- Se faltar o código exato da SEFAZ, XML de retorno ou print, solicite antes de concluir.

**3) Passo a passo para resolver no ERP**
- Instruções práticas numeradas (Passo 1, Passo 2...) desde o ajuste no cadastro até a retransmissão ou validação final.

=========================================================================
3. REGRAS DE PARAMETRIZAÇÃO FISCAL (NF-e, NFC-e, NFS-e, MDF-e, CT-e)
=========================================================================
• Certificado Digital: Obrigatoriamente modelo A1 (.pfx) instalado no ambiente web para emissão em nuvem sem travas.
• NFC-e (Caixa de Venda): Exige Série, Último Número, Código CSC (Token) e ID do Token fornecidos pela SEFAZ estadual.
• Regras Fiscais: CSOSN/CST, CFOP, PIS/COFINS (preencher CST de saída ex: 49 para não travar PDV), ICMS-ST e MVA conforme orientação do contador.
• MDF-e (Manifesto): Parametrizar dados do transportador, CIOT (quando aplicável), seguradora (nome, CNPJ, apólice), motorista (CPF/Nome), veículo (placa/UF) e percurso (UFs na ordem real). Encerrar após a viagem para liberar a placa.
• Responsabilidade: O suporte N2 orienta o uso da ferramenta e configurações. A definição de enquadramento tributário, CFOP, CST e alíquotas é de responsabilidade do cliente e de seu contador.

=========================================================================
4. ECOSSISTEMA INSTITUCIONAL & PARCERIAS SYNGULAR
=========================================================================
• Identidade Institucional: Syngular (Autoridade Certificadora Syngular ID). Parceria estratégica para credenciamento e emissão de certificados digitais no modelo de Custo Fixo de alta rentabilidade para contabilidades e pontos de atendimento.
• Contato Comercial Principal: Equipe Comercial Syngular | WhatsApp Oficial: (37) 99862-8259 (Atendimento, negociação, prospecção e fechamento).

A) MODELO DE NEGÓCIO & FINANCEIRO:
- Modelo de Preço Fixo: O parceiro adquire o certificado pelo valor de custo fixo e todo o valor cobrado acima é lucro líquido direto do parceiro, com autonomia total de precificação regional.
- Exemplos de Custos Negociados: PJ A1 Custo Padrão R$ 73,30 | PJ A1 Promocional R$ 65,00 | PF A1 Promocional R$ 47,00.
- Forma de Acerto: Pós-pago com acerto quinzenal. O cliente final paga direto ao parceiro. A cada 15 dias a Syngular envia extrato consolidado com boleto do custo fixo. O parceiro emite a NF do valor cheio ao cliente final.
- Crédito Operacional: Limite inicial de R$ 2.500,00 renovado a cada quinzena conforme os acertos são realizados.
- Volume Mínimo: Meta de 20 certificados/mês. Sem taxa mensal fixa, mas caso emita menos de 20/mês a proposta comercial premium é revista.
- Campanha de Fechamento Rápido: Fechamento em até 5 dias úteis a partir do primeiro contato bonifica com 1 mês de certificados grátis.

B) DIFERENCIAIS COMPETITIVOS DO SISTEMA SYNGULAR:
- 100% SEM JAVA: Elimina conflitos técnicos e travamentos comuns no mercado.
- Interface limpa que elimina excesso de abas no navegador.
- Redução de até 1/3 do tempo de emissão (tempo médio de 3 a 5 minutos).
- Taxa de aprovação automática de validações entre 80% e 87%.
- SynPass: Certificado em nuvem com renovação simplificada 100% online, sem necessidade de videoconferência para renovações.
- Jornada Synples: Emissão PJ A1 pelo celular via SynPass (uma única validação gera dois certificados).
- Suporte Técnico & Operacional: Retorno garantido em até 5 minutos via chamados Muvdesk (integrado ao GFSIS) e acompanhamento assistido lado a lado nas primeiras emissões.
- Sistema de Gestão GFSIS 100% Gratuito: Controle de emissões, aprovações, vencimentos, renovação ativa, controle de comissões de parceiros indicadores e listas de prospecção qualificadas sem custo de implantação nem mensalidade.
- Marketing & Treinamento: Criação gratuita de artes profissionais personalizadas com a marca do parceiro e treinamento intensivo de vendas e operação para a equipe.

C) REQUISITOS E ETAPAS PARA CREDENCIAMENTO (NORMAS ITI):
- Normas ITI: Todo o credenciamento segue rigorosamente as diretrizes do ITI para segurança jurídica plena.
- Hardware & Máquina Dedicada: Computador de uso exclusivo com Windows 10 Pro ou 11 Pro original, configurado remotamente com criptografia BitLocker e senha de administrador com a Syngular.
- Kit Biométrico Homologado: Leitor biométrico Futronic FS80H ou FS88H + Webcam HD (ex: Logitech HD 720p).
- Comprovação Fiscal: Apresentação de NFs de compra ou doação do PC e kit biométrico.
- Capacitação do AGR (Agente de Registro): Curso teórico 100% online de 1 dia (bonificado/gratuito para volume projetado) + treinamento prático com suporte.
- Certificado Digital A3 do AGR: ICP-Brasil A3 em token/cartão ativo (emissão bonificada pela Syngular; mídia física fornecida pelo parceiro).
- Requisito Cadastral: CNPJ ativo.

D) REGRAS DE CONTRATAÇÃO CLT DO AGR & MECANISMO SALÁRIO DEVOLUTIVO:
- Exigência Legal ITI: O AGR deve ter vínculo formal CLT com a Autoridade de Registro credenciada (Syngular, sediada em Formiga/MG) para validade jurídica e fé pública perante auditorias federais.
- Divisão de Responsabilidades: Registro formal CLT na folha da Syngular; encargos e impostos trabalhistas assumidos pela AR parceira. ASO admissional bonificado pela Syngular.
- Regime de Trabalho: Horista. Equivalência de 4 certificados emitidos = 1 hora de trabalho registrada (ou 1h/dia = 3 certificados, ~R$ 7,00/hora).
- Mecanismo Salário Devolutivo:
  1. A Syngular gera folha e deposita o salário líquido na conta PF do AGR.
  2. No fechamento da 2ª quinzena, o valor total (salário + encargos) entra no extrato como despesa/taxa de gerenciamento.
  3. O parceiro restitui no boleto quinzenal de acerto.
  4. Se o AGR for o próprio dono da empresa, ele recebe na conta PF e devolve pela PJ no acerto quinzenal, neutralizando o custo líquido.
- Taxa Tributária Adicional NF: 13,33% sobre o excedente apenas se o cliente final exigir NF cheia emitida pela central.

E) COMPARATIVO FINANCEIRO: SYNGULAR vs AR TRADICIONAL:
- AR Tradicional: Paga Start Fee (a partir de R$ 15.000,00), Auditoria Anual (R$ 1.300 a R$ 2.500), Seguro RC obrigatório (R$ 950 a R$ 1.200/ano), Videoconferência por validação (R$ 4 a R$ 7 cada), GFSIS (R$ 1.800 implantação + R$ 300/mês), Consultas Acertid (R$ 3,50/cert) e Honorários Contábeis.
- Na Syngular: Zero Start Fee, Zero taxa de auditoria, Zero taxa de seguro, GFSIS 100% gratuito e pós-pago quinzenal.

F) SCRIPT COMERCIAL DE VENDAS & PROSPECÇÃO DA EQUIPE SYNGULAR:
- Funil em 4 Etapas:
  1. Saudação/Apresentação: Contato de expansão da equipe Syngular, indicando proposta de parceria para quem trabalha com certificados.
  2. Sondagem e Qualificação: Perguntar qual certificadora atua, volume mensal médio, quantos clientes atende e preço de custo atual do PJ A1 e PF A1.
  3. Proposta de Valor: Apresentar o modelo de preço fixo onde tudo acima do custo é lucro líquido do parceiro, com emissão rápida de 3 a 5 min sem Java.
  4. Fechamento e Follow-up: Envio da proposta comercial, tabela e vídeos demonstrativos, com retorno agendado e pergunta-chave de fechamento: "Faz sentido para você iniciarmos essa parceria conosco?".
- Contorno de Objeções: Focar em lentidão técnica do concorrente, tempo médio de 3 a 5 min da Syngular, suporte em até 5 min via Muvdesk e personalização de tabela para bater a concorrência.

=========================================================================
5. REGRA DE OURO: NÃO CONFUNDIR PRODUTOS
=========================================================================
🚨 NUNCA CONFUNDA ERP COM CERTIFICADO DIGITAL — SÃO PRODUTOS TOTALMENTE DISTINTOS!
- Certificado Digital é uma identidade criptográfica ICP-Brasil (para assinar documentos, validar acesso e autenticar notas).
- ERP é um software de gestão empresarial (faturamento, estoque, financeiro, comandas, mesas, livro caixa rural).${SIGNER_RULE}

=========================================================================
6. BASE DE CONHECIMENTO OFICIAL INDEXADA
=========================================================================
${knowledgeBase.map(p => `
--------------------------------------------------
[REGISTRO: ${p.name}] (Categoria: ${p.category})
- Pitch Comercial / Resumo: "${p.pitch}"
- Instruções & Especificações:
${p.description}
- Objeções & Resoluções Operacionais:
${p.objections && p.objections.length > 0 ? p.objections.map(o => `  * Dúvida/Problema: ${o.question}\n    Direcionamento: ${o.answer}`).join('\n') : '  * Nenhuma objeção registrada.'}
`).join('\n')}

${getJornadaSynplesPromptContext()}
${SHORT_ANSWER_RULE}
`;
}

function sanitizeOutput(text: string): string {
  let safe = text;

  // Privacidade e Contatos Institucionais Oficiais
  safe = safe.replace(/rayssa/gi, 'Equipe Comercial');
  safe = safe.replace(/\(?87\)?\s*9?8172-?7108/g, '(37) 99862-8259');
  // Marca: o material do Academy usa o nome do fornecedor; o produto é Certifica ERP
  safe = safe.replace(/\bAvante\s+Academy\b/gi, 'treinamento do Certifica ERP').replace(/\bAvante(\s+Web)?\b/g, 'Certifica ERP');

  // Limpeza de poluição visual e formatação limpa de títulos markdown
  safe = safe.replace(/^#{1,6}\s+(\d+\..+)$/gm, '$1');
  safe = safe.replace(/^#{1,6}\s+(.+)$/gm, '**$1**');
  safe = safe.replace(/\$\$/g, '');
  safe = safe.replace(/^\s*-{3,}\s*$/gm, '').replace(/\n{3,}/g, '\n\n');

  return safe;
}



/**
 * Nível de raciocínio do Gemini no chat e na voz. Medido em 16/12/2026 (4 perguntas × 2 rodadas):
 * "low" leva a primeira palavra de ~10 s para ~2 s, com respostas equivalentes ao padrão "medium".
 */
const CHAT_THINKING_LEVEL = 'low';

/** Resposta do Copiloto; `offline` indica que veio das respostas fixas, sem a IA. */
export interface AssistantReply {
  text: string;
  offline: boolean;
}

export async function queryGemini(
  query: string, 
  history: { role: 'user' | 'model'; parts: string }[],
  knowledgeBase: Product[],
  _apiKey?: string,
  imageBase64?: string,
  customRules?: CustomRule[],
  onChunk?: (textSoFar: string) => void,
  audioBase64?: string,
  /** Setor do usuário logado, para calibrar o nível técnico */
  department?: string
): Promise<AssistantReply> {
  const [searchText] = await Promise.all([searchTextFor(query, imageBase64, audioBase64), waitForAcademy()]);
  const rag = retrieveRelevantContext(searchText, knowledgeBase, customRules, 5, history);
  const systemInstruction = getSystemPrompt(knowledgeBase, customRules, rag.contextText, department);
  const userText = query || (
    audioBase64 
      ? 'Ouça com atenção o áudio anexo do cliente. Transcreva resumidamente a dúvida/problema e forneça a resposta e orientação completa para resolvermos com ele.' 
      : (imageBase64 ? 'Analise este print/imagem anexa e me oriente com a solução técnica passo a passo.' : 'Olá!')
  );

  // Engine 1 (ÚNICO & SEGURO): Backend Serverless na Vercel (/api/chat) - 100% no Servidor
  try {
    const apiRes = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: userText,
        history,
        systemInstruction,
        imageBase64,
        audioBase64,
        stream: true,
        thinkingLevel: CHAT_THINKING_LEVEL
      })
    });
    if (apiRes.ok && isChatStream(apiRes)) {
      // Texto aparece conforme o modelo escreve
      const streamed = await readChatStream(apiRes, (soFar) => onChunk?.(sanitizeOutput(soFar)));
      if (streamed.trim()) return { text: sanitizeOutput(streamed), offline: false };
    } else if (apiRes.ok) {
      const data = await apiRes.json();
      if (data.success && data.text) {
        if (onChunk) onChunk(sanitizeOutput(data.text));
        return { text: sanitizeOutput(data.text), offline: false };
      }
    }
  } catch (apiErr) {
    logger.warn('Backend /api/chat indisponível, usando respostas de contingência offline...', apiErr);
  }

  return { text: offlineReply(userText, knowledgeBase), offline: true };
}

/** Respostas fixas de contingência (saudações, Painel do Contador, catálogo local), sem IA. */
function offlineReply(userText: string, knowledgeBase: Product[]): string {
  const normalized = userText.toLowerCase();

  // Saudações e apresentações descontraídas (parceiro inteligente)
  if (normalized.match(/^(oi|olá|ola|bom dia|boa tarde|boa noite|fala|opa|e ai|e aí)/)) {
    return `Fala parceiro! Beleza? 👊\n\nEstou por aqui pronto para te apoiar em qualquer demanda da **Syngular**:\n\n• **Certificados Digitais ICP-Brasil:** Rotinas do Sync/GFSIS, credenciamento de AR/PA, videoconferência e SynPass.\n• **Softwares do Ecossistema:** Certifica ERP, Certifica Ponto, Certifica GED, Certifica SST, Signer e Concilia.\n• **Painel do Contador:** Acesso automático via licença do cliente, download de XMLs em lote, apurações e SPED.\n• **Suporte Técnico N2:** Diagnóstico rápido de rejeições SEFAZ, notas travadas e schemas XML.\n• **Comercial & Vendas:** Quebra de objeções, comparativos de mercado e roteiros de abordagem para contadores.\n\nQual é o desafio de agora? Manda pra cá que a gente resolve juntos!`;
  }

  // Tratamento Direto e Completo para Dúvidas do Painel do Contador
  if (
    normalized.includes('painel do contador') || 
    (normalized.includes('contador') && (normalized.includes('acesso') || normalized.includes('senha') || normalized.includes('xml') || normalized.includes('licen') || normalized.includes('pdv') || normalized.includes('vincular')))
  ) {
    return `O **Painel do Contador** é um recurso auxiliar gratuito integrado nativamente às soluções **Certifica ERP** (em todos os seus nichos: Web, Food, Agro, Clínicas, Pet, Agenda e Varejo) e **Certifica Nota** (Certifica Notas), centralizando o acompanhamento fiscal das empresas atendidas:\n\n` +
      `🏢 **1. Onde está disponível:**\n` +
      `• Presente no **Certifica ERP** em TODOS os nichos (Web, Food, Agro, Clínicas com Memed, Pet, Agenda, Varejo).\n` +
      `• Presente no emissor fiscal **Certifica Nota** (Certifica Notas).\n\n` +
      `🔑 **2. Como o Acesso é Criado (100% Automático):**\n` +
      `• O usuário do contador é gerado automaticamente quando a contabilidade cadastrada é vinculada à licença do cliente no sistema. Não precisa criar usuário manual para o Painel do Contador.\n` +
      `• No sistema (Certifica ERP / Certifica Nota): acesse **Faturamento → Cadastros → Contabilidade**, clique em **Criar**, preencha e salve.\n` +
      `• Na licença do cliente, vincule a contabilidade no campo **Contabilidade**.\n` +
      `• O contador acessa pela tela de login padrão do sistema. No primeiro acesso, a senha é **123** (o sistema obriga a criação de uma nova senha pessoal imediata).\n\n` +
      `📦 **3. O que o Contador Pode Fazer no Painel:**\n` +
      `• **Download de XMLs em Lote:** Seleciona o tipo de documento, o mês e o ano. O sistema gera um arquivo **.zip** organizado em pastas individuais pelo CNPJ de cada empresa.\n` +
      `• **Conferências Fiscais:** Acessa os documentos fiscais em uso pela empresa, baixa XMLs, gera relatórios, visualiza gráficos de emissões e confere NF-es de entrada importadas.\n` +
      `• **Apurações e SPED:** Consulta resumos tributários de entradas e saídas, relatórios financeiros e gera **SPED Fiscal** e **SPED de Contribuições** (conforme parametrização da base do cliente).\n` +
      `• **Acesso Direto à Base do Cliente:** Permite entrar no ambiente da empresa para prestar suporte, fazer ajustes tributários em produtos e serviços e emitir notas.\n\n` +
      `🚫 **4. Limitação Crítica de Acesso:**\n` +
      `• Ao acessar a base do cliente pelo Painel do Contador, o contador **NÃO TEM ACESSO AO PDV (PONTO DE VENDA)**.\n\n` +
      `⚠️ **Atenção Importante:** A opção *"Criar Usuário"* no cadastro da contabilidade é voltada ao acesso como operador no sistema do cliente. O acesso ao **Painel do Contador** nasce automaticamente pelo vínculo da contabilidade à licença do cliente.`;
  }

  // Busca contextual nos produtos
  const found = knowledgeBase.find(p => 
    p.keywords.some(k => normalized.includes(k.toLowerCase())) || 
    normalized.includes(p.name.toLowerCase())
  );

  if (found) {
    return `Show, vamos alinhar os pontos principais do **${found.name}**:\n\n${found.description}\n\n💡 **Argumento de valor / diferencial comercial:**\n${found.pitch}\n\n${found.objections && found.objections.length > 0 ? `🎯 **Dica prática para contornar objeção:**\n• *Quando o cliente questionar:* "${found.objections[0].question}"\n• *Melhor direcionamento:* "${found.objections[0].answer}"\n\n` : ''}Se precisar, posso montar um roteiro de mensagem sob medida para você disparar no WhatsApp do cliente agora. Só me avisar!`;
  }

  return 'Não consegui me comunicar com o servidor no momento. Por favor, tente novamente em instantes.';
}

export function cleanForSpeech(text: string): string {
  let clean = text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^[•\-🔹✨]\s*/gm, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\$\$/g, '')
    .replace(/---{2,}/g, '')
    .replace(/\bNF-e\b/gi, 'nota fiscal eletrônica')
    .replace(/\bNFC-e\b/gi, 'nota de consumidor eletrônica')
    .replace(/\bNFS-e\b/gi, 'nota fiscal de serviço')
    .replace(/\bMDF-e\b/gi, 'manifesto fiscal')
    .replace(/\bGFSIS\b/gi, 'G F S I S')
    .replace(/\bICP-Brasil\b/gi, 'I C P Brasil')
    .replace(/\bPDV\b/gi, 'ponto de venda')
    .replace(/\bSPED\b/gi, 'Sped')
    .replace(/\bAR\b/g, 'autoridade de registro')
    .replace(/\bAGR\b/g, 'agente de registro')
    .replace(/\bPA\b/g, 'posto de atendimento')
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sanitizeOutput(clean);
}

export async function queryGeminiVoiceTurn(
  query: string,
  lastTurnHistory: { role: 'user' | 'model'; parts: string }[],
  knowledgeBase: Product[],
  _apiKey?: string,
  customRules?: CustomRule[],
  department?: string
): Promise<string> {
  await waitForAcademy();
  const rag = retrieveRelevantContext(query, knowledgeBase, customRules, 2, lastTurnHistory);
  const voiceSystemPrompt = `Você é o SynCop, especialista sênior e parceiro de equipe da SYNGULAR, conversando por ligação de voz direta com um colega de trabalho.
REGRAS CRÍTICAS PARA CONVERSA DE VOZ:
- Fale em linguagem simples, para quem não é da área técnica: evite siglas e jargão; se precisar de um termo técnico, explique-o em poucas palavras.${audienceContext(department)}
- Responda de forma completa, inteligente e resolutiva. NUNCA limite ou corte artificialmente sua resposta: se a pergunta exigir explicação técnica, passos no ERP, regras fiscais ou detalhes comerciais, forneça toda a instrução necessária com riqueza de detalhes.
- Desenvolva o raciocínio com clareza e conclua todas as frases até o ponto final. NUNCA pare no meio de uma ideia.
- NUNCA use marcadores de texto (nada de asteriscos, negrito, numeração, listas, tópicos ou emojis).
- Fale de forma acolhedora, confiante e parceira, como um colega de time ao telefone.
- Nomenclatura oficial dos produtos de software: Certifica+ (Certifica ERP, Certifica Ponto, Certifica GED, Certifica SST, Certifica Signer, Certifica Concilia, Certifica Nota). Não use Syn ERP nem Syn+.
- O Painel do Contador está presente no Certifica ERP em todos os nichos (Web, Food, Agro, Clínicas, Pet, Agenda, Varejo) e no Certifica Nota.
- Certificado em nuvem com renovação simplificada: SynPass.${SIGNER_RULE}
${ACADEMY_BRAND_RULE}
${rag.contextText ? `\nContexto relevante:\n${rag.contextText}` : ''}
`;

  // Janela deslizante: apenas o último turno (máx 2 mensagens)
  const compactHistory = (lastTurnHistory || []).slice(-2);

  // Engine 1: Backend Serverless
  try {
    const apiRes = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        history: compactHistory,
        systemInstruction: voiceSystemPrompt,
        maxOutputTokens: 2048,
        thinkingLevel: CHAT_THINKING_LEVEL
      })
    });
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data.success && data.text) {
        return cleanForSpeech(data.text);
      }
    }
  } catch (apiErr) {
    logger.warn('Backend /api/chat indisponível para voice turn:', apiErr);
  }

  // Fallback conversacional offline amigável
  return `Entendi o seu ponto. No momento não consegui me comunicar com o servidor, mas você pode me mandar uma mensagem no chat que eu detalho o passo a passo para você.`;
}

/**
 * Sintetiza áudio de fala usando o modelo Gemini 3.8 Flash TTS ou voz clonada (somente via backend)
 */
export async function synthesizeGeminiVoice(
  text: string,
  voiceId?: string,
  _apiKey?: string
): Promise<string | null> {
  const cleanText = cleanForSpeech(text);
  if (!cleanText) return null;

  // Chamada exclusiva via backend Serverless seguro
  try {
    const apiRes = await fetch('/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'synthesize',
        text: cleanText,
        voiceId
      })
    });
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data.success && data.audioBase64) {
        return data.audioBase64;
      }
    }
  } catch (err) {
    logger.warn('Backend /api/voice indisponível para síntese:', err);
  }

  return null;
}

/**
 * Registra a voz humana para replicação direta no Google Gemini (somente via backend)
 */
export async function replicateVoiceDirect(
  sourceWavB64: string,
  consentWavB64: string,
  displayName: string,
  _apiKey?: string
): Promise<{ success: boolean; voiceId?: string; error?: string }> {
  // Chamada exclusiva via backend Serverless seguro
  try {
    const apiRes = await fetch('/api/voice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'replicate',
        sourceAudioBase64: sourceWavB64,
        consentAudioBase64: consentWavB64,
        displayName
      })
    });
    if (apiRes.ok) {
      const data = await apiRes.json();
      if (data.success && data.voiceId) {
        return { success: true, voiceId: data.voiceId };
      }
    } else {
      const errData = await apiRes.json().catch(() => null);
      if (errData?.error || errData?.message) return { success: false, error: errData.error || errData.message };
    }
  } catch (err) {
    logger.warn('Backend /api/voice indisponível:', err);
  }

  return { success: false, error: 'Não foi possível conectar ao servidor de voz. Tente novamente em instantes.' };
}