import { logger } from '../../lib/logger';
import { useState, useEffect, useRef, useCallback } from 'react';
import type { Product, CustomRule } from '../../contexts/AppContext';
import { queryGeminiVoiceTurn, synthesizeGeminiVoice } from '../../lib/assistantBrain';
import { playConnectChime, type CallState, type InteractionMode, type VoiceConversationTurn } from './types';
import { useVoices } from './useVoices';
import { useSpeechOutput } from './useSpeechOutput';
import { useCallTimer } from './useCallTimer';

interface VoiceCallOptions {
  isOpen: boolean;
  onClose: (turns: VoiceConversationTurn[]) => void;
  knowledgeBase: Product[];
  customRules?: CustomRule[];
  geminiApiKey: string;
}

/** Estado e controle da conversa por voz: escuta, envio ao Copiloto, fala e controles da chamada. */
export function useVoiceCall({ isOpen, onClose, knowledgeBase, customRules, geminiApiKey }: VoiceCallOptions) {
  const [callState, setCallState] = useState<CallState>('idle');
  const [mode, setMode] = useState<InteractionMode>('hands-free');
  const [isMuted, setIsMuted] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.05);
  const [userTranscript, setUserTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [turns, setTurns] = useState<VoiceConversationTurn[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Refs de controle de concorrência e isolamento acústico
  const recognitionRef = useRef<any>(null);
  const silenceTimerRef = useRef<any>(null);
  const isThinkingRef = useRef<boolean>(false);
  const isMutedRef = useRef<boolean>(false);
  const modeRef = useRef<InteractionMode>('hands-free');
  const isOpenRef = useRef<boolean>(isOpen);
  const turnsRef = useRef<VoiceConversationTurn[]>([]);

  const voices = useVoices(isOpen);
  const callDuration = useCallTimer(isOpen);
  const speech = useSpeechOutput({ speechRate, geminiApiKey, selectedVoiceRef: voices.selectedVoiceRef, recognitionRef, setCallState });
  const { stopSpeaking, fallbackBrowserSpeak, speakText, isSpeakingRef, keepAliveTimerRef, speechCooldownTimerRef, activeAudioRef } = speech;

  turnsRef.current = turns;
  isMutedRef.current = isMuted;
  modeRef.current = mode;
  isOpenRef.current = isOpen;


  // Processar fala do usuário via Gemini e responder
  const handleProcessUserSpeech = useCallback(async (speechText: string) => {
    const query = speechText.trim();
    if (!query || query.length < 2) {
      if (!isSpeakingRef.current) setCallState('listening');
      return;
    }

    // Trava de pensamento e isolamento de áudio
    isThinkingRef.current = true;
    stopSpeaking();
    setCallState('thinking');
    setUserTranscript(query);
    setInterimTranscript('');

    try {
      recognitionRef.current?.abort();
    } catch {}

    const historyPayload = turnsRef.current.slice(-2).map(t => [
      { role: 'user' as const, parts: t.user },
      { role: 'model' as const, parts: t.assistant }
    ]).flat();

    try {
      const response = await queryGeminiVoiceTurn(
        query,
        historyPayload,
        knowledgeBase,
        geminiApiKey,
        customRules
      );

      const cleanReply = response || 'Certo, compreendido. Pode me perguntar mais detalhes.';
      setAssistantReply(cleanReply);

      // Registra o turno
      const newTurn: VoiceConversationTurn = {
        user: query,
        assistant: cleanReply
      };
      setTurns(prev => [...prev, newTurn]);

      isThinkingRef.current = false;

      // Vocaliza a resposta e depois retoma a escuta
      speakText(cleanReply, () => {
        if (isOpenRef.current && modeRef.current === 'hands-free' && !isMutedRef.current) {
          setCallState('listening');
          try {
            recognitionRef.current?.start();
          } catch {}
        } else {
          setCallState('idle');
        }
      });
    } catch (err) {
      logger.error('Erro na chamada de voz:', err);
      isThinkingRef.current = false;
      const fallback = 'Tive uma pequena oscilação aqui na linha. Pode repetir para mim, parceiro?';
      setAssistantReply(fallback);
      speakText(fallback, () => {
        if (isOpenRef.current && modeRef.current === 'hands-free' && !isMutedRef.current) {
          setCallState('listening');
          try {
            recognitionRef.current?.start();
          } catch {}
        }
      });
    }
  }, [geminiApiKey, knowledgeBase, customRules, speakText, stopSpeaking]);

  // Inicialização estável do Reconhecimento de Fala (STT Local)
  useEffect(() => {
    if (!isOpen) return;

    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMessage('Seu navegador não suporta reconhecimento de fala nativo. Utilize o Google Chrome, Edge ou Safari para conversar por voz.');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setErrorMessage(null);
      if (!isSpeakingRef.current && !isThinkingRef.current) {
        setCallState('listening');
      }
    };

    recognition.onresult = (event: any) => {
      // REGRA CRÍTICA ANTI-ECO: Ignora completamente o microfone se a IA estiver falando ou processando
      if (isSpeakingRef.current || isThinkingRef.current) {
        return;
      }

      let interim = '';
      let final = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const item = event.results[i];
        if (item.isFinal) {
          final += item[0].transcript;
        } else {
          interim += item[0].transcript;
        }
      }

      if (interim) {
        setInterimTranscript(interim);
      }

      if (final) {
        const cleanedFinal = final.trim();
        if (cleanedFinal.length >= 2) {
          setInterimTranscript('');
          setUserTranscript(cleanedFinal);

          clearTimeout(silenceTimerRef.current);
          silenceTimerRef.current = setTimeout(() => {
            handleProcessUserSpeech(cleanedFinal);
          }, 450);
        }
      }
    };

    recognition.onerror = (event: any) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed') {
        setErrorMessage('Permissão de microfone negada. Clique no ícone de cadeado na barra de endereços para permitir o microfone.');
        setCallState('paused');
        return;
      }
      logger.warn('Speech recognition warning:', event.error);
    };

    recognition.onend = () => {
      // Reinicia apenas se estiver em viva-voz e nenhuma ação de fala/pensamento estiver em curso
      if (
        isOpenRef.current && 
        modeRef.current === 'hands-free' && 
        !isMutedRef.current && 
        !isSpeakingRef.current && 
        !isThinkingRef.current
      ) {
        try {
          recognition.start();
        } catch {}
      }
    };

    recognitionRef.current = recognition;

    // Saudação inicial instantânea e responsiva (Zero Delay)
    playConnectChime();
    const initialGreeting = 'Fala parceiro! SynCop na linha. Pode mandar.';
    setAssistantReply(initialGreeting);

    const customVoiceId = typeof window !== 'undefined' ? localStorage.getItem('syncop_custom_voice_id') : null;
    const cachedGreeting = typeof window !== 'undefined' ? localStorage.getItem('syncop_cached_greeting_wav') : null;

    const startListening = () => {
      if (isOpenRef.current && modeRef.current === 'hands-free' && !isMutedRef.current) {
        setCallState('listening');
        try {
          recognition.start();
        } catch {}
      }
    };

    if (customVoiceId && cachedGreeting) {
      // 🚀 ROTA ZERO-DELAY: Áudio da sua voz já pré-gravado no cache do dispositivo
      setCallState('speaking');
      isSpeakingRef.current = true;
      try {
        const audio = new Audio('data:audio/wav;base64,' + cachedGreeting);
        activeAudioRef.current = audio;
        audio.onended = () => {
          activeAudioRef.current = null;
          isSpeakingRef.current = false;
          startListening();
        };
        audio.onerror = () => {
          activeAudioRef.current = null;
          isSpeakingRef.current = false;
          fallbackBrowserSpeak(initialGreeting, startListening);
        };
        audio.play().catch(() => startListening());
      } catch {
        startListening();
      }
    } else if (customVoiceId) {
      // Primeira chamada: fala imediatamente com voz local e sintetiza em background para a próxima
      setCallState('speaking');
      isSpeakingRef.current = true;
      fallbackBrowserSpeak(initialGreeting, startListening);

      synthesizeGeminiVoice(initialGreeting, customVoiceId, geminiApiKey).then(b64 => {
        if (b64 && typeof window !== 'undefined') {
          try { localStorage.setItem('syncop_cached_greeting_wav', b64); } catch {}
        }
      }).catch(() => {});
    } else {
      // Sem voz clonada: fala imediata com sintetizador do navegador
      speakText(initialGreeting, startListening);
    }

    return () => {
      clearTimeout(silenceTimerRef.current);
      clearTimeout(speechCooldownTimerRef.current);
      clearInterval(keepAliveTimerRef.current);
      stopSpeaking();
      try {
        recognition.abort();
      } catch {}
    };
  }, [isOpen, handleProcessUserSpeech, speakText, stopSpeaking]);

  // Controles de PTT (Push to Talk)
  const handlePushToTalkStart = () => {
    if (mode !== 'push-to-talk') return;
    stopSpeaking();
    setCallState('listening');
    try {
      recognitionRef.current?.start();
    } catch {}
  };

  const handlePushToTalkEnd = () => {
    if (mode !== 'push-to-talk') return;
    try {
      recognitionRef.current?.stop();
    } catch {}
  };

  // Mutar/Desmutar microfone
  const toggleMute = () => {
    if (isMuted) {
      setIsMuted(false);
      setCallState('listening');
      try {
        recognitionRef.current?.start();
      } catch {}
    } else {
      setIsMuted(true);
      setCallState('paused');
      try {
        recognitionRef.current?.abort();
      } catch {}
    }
  };

  // Encerrar chamada
  const handleEndCall = () => {
    stopSpeaking();
    try {
      recognitionRef.current?.abort();
    } catch {}
    onClose(turnsRef.current);
  };

  return {
    callState,
    mode,
    setMode,
    isMuted,
    speechRate,
    setSpeechRate,
    userTranscript,
    interimTranscript,
    assistantReply,
    errorMessage,
    callDuration,
    availableVoices: voices.availableVoices,
    selectedVoiceUri: voices.selectedVoiceUri,
    setSelectedVoiceUri: voices.setSelectedVoiceUri,
    customVoiceName: voices.customVoiceName,
    testingVoice: speech.testingVoice,
    handleTestVoice: speech.handleTestVoice,
    stopSpeaking,
    handlePushToTalkStart,
    handlePushToTalkEnd,
    toggleMute,
    handleEndCall,
  };
}
