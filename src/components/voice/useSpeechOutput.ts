import { logger } from '../../lib/logger';
import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { synthesizeGeminiVoice } from '../../lib/assistantBrain';
import type { CallState } from './types';

interface SpeechOutputDeps {
  speechRate: number;
  geminiApiKey: string;
  selectedVoiceRef: MutableRefObject<SpeechSynthesisVoice | null>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  recognitionRef: MutableRefObject<any>;
  setCallState: (state: CallState) => void;
}

/** Fala do Copiloto: voz gravada (Gemini TTS) com contingência na voz do navegador. */
export function useSpeechOutput({ speechRate, geminiApiKey, selectedVoiceRef, recognitionRef, setCallState }: SpeechOutputDeps) {
  const [testingVoice, setTestingVoice] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const keepAliveTimerRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const speechCooldownTimerRef = useRef<any>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(typeof window !== 'undefined' ? window.speechSynthesis : null);
  const isSpeakingRef = useRef<boolean>(false);

  // Cancela fala do sintetizador ou áudio reproduzido com limpeza de timers
  const stopSpeaking = useCallback(() => {
    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {}
      activeAudioRef.current = null;
    }
    if (synthRef.current) {
      synthRef.current.cancel();
    }
    clearInterval(keepAliveTimerRef.current);
    isSpeakingRef.current = false;
  }, []);

  // Reproduz voz nativa do navegador como contingência
  const fallbackBrowserSpeak = useCallback((textToSpeak: string, onFinish: () => void) => {
    if (!synthRef.current) {
      onFinish();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.lang = 'pt-BR';
    utterance.rate = speechRate;
    utterance.pitch = 1.0;

    if (selectedVoiceRef.current) {
      utterance.voice = selectedVoiceRef.current;
    }

    // Chrome 15s bug keepalive fix
    keepAliveTimerRef.current = setInterval(() => {
      if (synthRef.current && synthRef.current.speaking) {
        synthRef.current.pause();
        synthRef.current.resume();
      } else {
        clearInterval(keepAliveTimerRef.current);
      }
    }, 8000);

    utterance.onend = onFinish;
    utterance.onerror = (e) => {
      logger.warn('SpeechSynthesis event error:', e);
      onFinish();
    };

    synthRef.current.speak(utterance);
  }, [speechRate]);

  // Falar texto: prioriza a voz clonada do Gemini TTS se houver, ou a voz natural do sistema
  const speakText = useCallback(async (textToSpeak: string, onEndCallback?: () => void) => {
    if (!textToSpeak.trim()) {
      isSpeakingRef.current = false;
      if (onEndCallback) onEndCallback();
      return;
    }

    // 1. Interrompe escuta do microfone IMEDIATAMENTE para evitar eco acústico
    try {
      recognitionRef.current?.abort();
    } catch {}

    stopSpeaking();
    setCallState('speaking');
    isSpeakingRef.current = true;

    const handleSpeechFinish = () => {
      clearInterval(keepAliveTimerRef.current);
      // Delay de 400ms para limpar reverberação ambiente da sala antes de reabrir o microfone
      speechCooldownTimerRef.current = setTimeout(() => {
        isSpeakingRef.current = false;
        if (onEndCallback) onEndCallback();
      }, 400);
    };

    // 2. Prioridade Máxima: Se o usuário gravou a própria voz (ID salvo), gera áudio oficial com o Gemini
    const customVoiceId = typeof window !== 'undefined' ? localStorage.getItem('syncop_custom_voice_id') : null;
    if (customVoiceId) {
      try {
        const audioB64 = await synthesizeGeminiVoice(textToSpeak, customVoiceId, geminiApiKey);
        if (audioB64) {
          const audio = new Audio('data:audio/wav;base64,' + audioB64);
          activeAudioRef.current = audio;
          audio.onended = () => {
            activeAudioRef.current = null;
            handleSpeechFinish();
          };
          audio.onerror = (e) => {
            logger.warn('Erro ao tocar áudio de voz clonada, usando contingência:', e);
            activeAudioRef.current = null;
            fallbackBrowserSpeak(textToSpeak, handleSpeechFinish);
          };
          await audio.play();
          return;
        }
      } catch (err) {
        logger.warn('Falha na síntese de voz clonada, aplicando contingência local:', err);
      }
    }

    // 3. Contingência: Voz natural do navegador
    fallbackBrowserSpeak(textToSpeak, handleSpeechFinish);
  }, [geminiApiKey, fallbackBrowserSpeak, stopSpeaking]);

  // Testar voz atual com frase de demonstração
  const handleTestVoice = (voiceToTest?: SpeechSynthesisVoice) => {
    if (!synthRef.current) return;
    stopSpeaking();
    setTestingVoice(true);

    const testUtterance = new SpeechSynthesisUtterance(
      'Olá! Essa é a minha voz para conversarmos no ecossistema Syngular. O que acha?'
    );
    testUtterance.lang = 'pt-BR';
    testUtterance.rate = speechRate;
    testUtterance.voice = voiceToTest || selectedVoiceRef.current || null;

    testUtterance.onend = () => setTestingVoice(false);
    testUtterance.onerror = () => setTestingVoice(false);

    synthRef.current.speak(testUtterance);
  };

  return {
    testingVoice,
    handleTestVoice,
    stopSpeaking,
    fallbackBrowserSpeak,
    speakText,
    isSpeakingRef,
    keepAliveTimerRef,
    speechCooldownTimerRef,
    activeAudioRef,
  };
}
