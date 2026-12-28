import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../contexts/AppContext';
import type { ChatMessage } from '../contexts/AppContext';
import { queryGemini } from '../lib/assistantBrain';
import { DirectVoiceModal, type VoiceConversationTurn } from './direct-voice-modal';
import { VoiceStudioModal } from './voice-studio-modal';
import { ChatWelcome } from './chat/ChatWelcome';
import { ChatMessageItem } from './chat/ChatMessageItem';
import { ChatComposer } from './chat/ChatComposer';
import { RulesModal } from './chat/RulesModal';
import type { AudioAttachment } from './chat/useAudioRecorder';

const newId = () => Math.random().toString(36).substring(2, 9);
const nowTime = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const makeMessage = (sender: ChatMessage['sender'], text: string, extra?: Partial<ChatMessage>): ChatMessage => ({
  id: newId(),
  sender,
  text,
  timestamp: nowTime(),
  ...extra,
});

const TEACH_COMMAND = /^\/(corrigir|ensinar|regra|aprenda|aprender)(?:\s+([\s\S]*))?$/i;

const TEACH_DENIED =
  '**Acesso restrito.** Apenas administradores podem calibrar regras ou registrar correções permanentes na memória da IA. Para sugerir ajustes na base oficial, fale com a administração.';

const TEACH_HELP =
  '**Como ensinar ou corrigir uma resposta (administrador)**\n\n' +
  'Use `/corrigir` ou `/ensinar` seguido da instrução.\n\n' +
  '**Exemplos:**\n' +
  '• `/corrigir Quando perguntarem sobre o SynPass, reforce que a renovação não precisa de videoconferência.`\n' +
  '• `/ensinar O suporte de urgência aos sábados atende pelo WhatsApp (37) 99862-8259 das 8h às 12h.`\n' +
  '• `/regra Nunca informe alíquota de ICMS sem orientar validação com o contador.`\n\n' +
  'A regra é gravada na memória de alta prioridade assim que você envia.';

const teachConfirmation = (rule: string) =>
  `**Regra gravada na memória.**\n\n"${rule}"\n\nA partir de agora, aplico esta regra com prioridade sobre respostas anteriores sempre que o assunto aparecer.`;

interface ChatBoxProps {
  activeSessionId?: string | null;
  onGoHome?: () => void;
}

const TypingIndicator: React.FC = () => (
  <div className="mt-8 flex items-center gap-1.5 py-2" role="status" aria-label="Gerando resposta">
    {[0, 150, 300].map((delay) => (
      <span
        key={delay}
        className="h-1.5 w-1.5 rounded-full bg-syngular-purple/60 animate-bounce dark:bg-violet-400/70"
        style={{ animationDelay: `${delay}ms` }}
      />
    ))}
  </div>
);

export const ChatBox: React.FC<ChatBoxProps> = ({ activeSessionId }) => {
  const {
    knowledgeBase, customRules, addCustomRule, deleteCustomRule,
    currentUser, geminiApiKey, saveChatSession, chatHistory,
  } = useApp();
  const isAdmin = currentUser?.role === 'admin';

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedAudio, setSelectedAudio] = useState<AudioAttachment | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [showDirectVoiceModal, setShowDirectVoiceModal] = useState(false);
  const [showVoiceStudio, setShowVoiceStudio] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sessionIdRef = useRef<string | null>(activeSessionId || null);
  const prevActiveSessionIdRef = useRef<string | null | undefined>(undefined);

  // Sincroniza a sessão ativa quando o usuário abre uma conversa do histórico ou clica em Nova
  useEffect(() => {
    if (activeSessionId === prevActiveSessionIdRef.current) return;
    prevActiveSessionIdRef.current = activeSessionId;
    sessionIdRef.current = activeSessionId || null;
    if (activeSessionId) {
      const session = chatHistory.find((s) => s.id === activeSessionId);
      if (session) setMessages(session.messages);
    }
  }, [activeSessionId, chatHistory]);

  useEffect(() => {
    if (messages.length > 0) chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const ensureSessionId = () => {
    if (!sessionIdRef.current) sessionIdRef.current = newId();
    return sessionIdRef.current;
  };

  const persist = (updated: ChatMessage[]) => {
    setMessages(updated);
    saveChatSession(updated, ensureSessionId());
  };

  const prefillCommand = (command: string) => {
    setInputValue(command);
    textareaRef.current?.focus();
  };

  // Comandos /corrigir, /ensinar, /regra, /aprender: só administradores gravam regras
  const handleTeachCommand = (rawText: string, ruleBody: string | undefined) => {
    const userMsg = makeMessage('user', rawText);
    let reply = TEACH_HELP;
    if (!isAdmin) reply = TEACH_DENIED;
    else if (ruleBody) {
      addCustomRule(ruleBody, currentUser?.name || 'Equipe');
      reply = teachConfirmation(ruleBody);
    }
    setInputValue('');
    persist([...messages, userMsg, makeMessage('assistant', reply)]);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const rawText = (textToSend || inputValue).trim();
    if ((!rawText && !selectedImage && !selectedAudio) || isTyping) return;

    const command = rawText.match(TEACH_COMMAND);
    if (command) {
      handleTeachCommand(rawText, command[2]?.trim());
      return;
    }

    const currentImg = selectedImage;
    const currentAudio = selectedAudio;
    let defaultPrompt = '';
    if (!rawText && currentAudio) defaultPrompt = 'Áudio do cliente enviado para análise';
    else if (!rawText && currentImg) defaultPrompt = 'Imagem enviada para análise';

    const userMsg = makeMessage('user', rawText || defaultPrompt, {
      image: currentImg || undefined,
      audio: currentAudio?.dataUrl,
      audioName: currentAudio?.name,
    });
    const snapshot = [...messages, userMsg];
    persist(snapshot);
    setInputValue('');
    setSelectedImage(null);
    setSelectedAudio(null);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';

    const assistantMsg = makeMessage('assistant', '');
    setMessages([...snapshot, assistantMsg]);
    setIsTyping(true);

    // Só as mensagens anteriores: a pergunta atual vai à parte
    const apiHistory = messages.map((msg) => ({
      role: (msg.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
      parts: msg.text,
    }));

    let streamed = '';
    const reply = await queryGemini(
      rawText,
      apiHistory,
      knowledgeBase,
      geminiApiKey,
      currentImg || undefined,
      customRules,
      (streamedText) => {
        streamed = streamedText;
        setIsTyping(false);
        setMessages((prev) => prev.map((m) => (m.id === assistantMsg.id ? { ...m, text: streamedText } : m)));
      },
      currentAudio?.dataUrl,
      currentUser?.department
    );

    setIsTyping(false);
    persist([
      ...snapshot,
      { ...assistantMsg, text: reply.text || streamed, offline: reply.offline || undefined, timestamp: nowTime() },
    ]);
  };

  const handleCloseDirectVoiceModal = (turns: VoiceConversationTurn[]) => {
    setShowDirectVoiceModal(false);
    if (!turns || turns.length === 0) return;
    const newMsgs = turns.flatMap((turn) => [makeMessage('user', turn.user), makeMessage('assistant', turn.assistant)]);
    persist([...messages, ...newMsgs]);
  };

  const closeRules = useCallback(() => setShowRulesModal(false), []);
  const firstName = currentUser?.name?.split(' ')[0];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex min-h-full max-w-2xl flex-col px-4 py-6 sm:px-6 sm:py-10">
          {messages.length === 0 ? (
            <ChatWelcome firstName={firstName} onPick={(prompt) => handleSendMessage(prompt)} />
          ) : (
            <>
              <h1 className="sr-only">Conversa com o Copiloto</h1>
              <div className="space-y-8">
                {messages.map((msg, idx) => (
                  <ChatMessageItem
                    key={msg.id}
                    message={msg}
                    isFirst={idx === 0}
                    isAdmin={isAdmin}
                    onCorrect={() => prefillCommand('/corrigir ')}
                  />
                ))}
              </div>
            </>
          )}
          {isTyping && <TypingIndicator />}
          <div ref={chatEndRef} />
        </div>
      </div>

      <ChatComposer
        textareaRef={textareaRef}
        value={inputValue}
        onChange={setInputValue}
        onSend={() => handleSendMessage()}
        isBusy={isTyping}
        image={selectedImage}
        onImageChange={setSelectedImage}
        audio={selectedAudio}
        onAudioChange={setSelectedAudio}
        isAdmin={isAdmin}
        rulesCount={customRules.length}
        onOpenRules={() => setShowRulesModal(true)}
        onOpenVoiceStudio={() => setShowVoiceStudio(true)}
        onOpenVoiceCall={() => setShowDirectVoiceModal(true)}
      />

      {isAdmin && (
        <RulesModal
          isOpen={showRulesModal}
          onClose={closeRules}
          rules={customRules}
          onAdd={(rule) => addCustomRule(rule, currentUser?.name || 'Equipe')}
          onDelete={deleteCustomRule}
        />
      )}

      <DirectVoiceModal
        isOpen={showDirectVoiceModal}
        onClose={handleCloseDirectVoiceModal}
        knowledgeBase={knowledgeBase}
        customRules={customRules}
        geminiApiKey={geminiApiKey}
      />

      {isAdmin && currentUser && (
        <VoiceStudioModal isOpen={showVoiceStudio} onClose={() => setShowVoiceStudio(false)} currentUser={currentUser} />
      )}
    </div>
  );
};
