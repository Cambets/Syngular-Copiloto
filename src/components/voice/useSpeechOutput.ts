import { logger } from '../../lib/logger';
import { useCallback, useRef, useState, type MutableRefObject } from 'react';
import { BROWSER_VOICE, currentVoiceKey, getVoiceChoice, setVoiceChoice, synthesizeForKey } from './neuralVoice';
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
  const [voiceChoice, setVoiceChoiceState] = useState<string>(getVoiceChoice);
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

  /** Toca o WAV gerado; termina (fim ou interrupção) uma única vez. Falha de reprodução cai na voz do navegador. */
  const playGenerated = (audioB64: string, text: string, onFinish: () => void): boolean => {
    const audio = new Audio('data:audio/wav;base64,' + audioB64);
    audio.playbackRate = speechRate;
    activeAudioRef.current = audio;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (activeAudioRef.current === audio) activeAudioRef.current = null;
      onFinish();
    };
    audio.onended = finish;
    audio.onpause = finish;
    audio.onerror = (e) => {
      logger.warn('Erro ao tocar a voz gerada, usando a voz do navegador:', e);
      done = true;
      activeAudioRef.current = null;
      fallbackBrowserSpeak(text, onFinish);
    };
    setCallState('speaking');
    audio.play().catch((e) => audio.onerror?.(e as Event));
    return true;
  };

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
    isSpeakingRef.current = true;

    const handleSpeechFinish = () => {
      clearInterval(keepAliveTimerRef.current);
      // Delay de 400ms para limpar reverberação ambiente da sala antes de reabrir o microfone
      speechCooldownTimerRef.current = setTimeout(() => {
        isSpeakingRef.current = false;
        if (onEndCallback) onEndCallback();
      }, 400);
    };

    // 2. Voz gerada (gravada pelo admin ou neural do Gemini). Enquanto gera, o estado
    // continua "pensando"/"conectando"; o microfone segue fechado (isSpeakingRef).
    const voiceKey = currentVoiceKey();
    if (voiceKey) {
      const audioB64 = await synthesizeForKey(textToSpeak, voiceKey, geminiApiKey);
      if (!isSpeakingRef.current) {
        // Interrompido enquanto o áudio era gerado
        handleSpeechFinish();
        return;
      }
      if (audioB64 && playGenerated(audioB64, textToSpeak, handleSpeechFinish)) return;
    }

    // 3. Contingência: voz do navegador
    setCallState('speaking');
    fallbackBrowserSpeak(textToSpeak, handleSpeechFinish);
  }, [geminiApiKey, fallbackBrowserSpeak, stopSpeaking, speechRate]);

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

  /** Troca a voz (neural ou BROWSER_VOICE), salva no aparelho e toca uma prévia. */
  const chooseVoice = (choice: string) => {
    stopSpeaking();
    setVoiceChoice(choice);
    setVoiceChoiceState(choice);
    if (choice !== BROWSER_VOICE) void handleTestNeural(choice);
  };

  /** Prévia de uma voz neural, sem mudar o estado da chamada. */
  const handleTestNeural = async (name: string) => {
    stopSpeaking();
    setTestingVoice(true);
    const audioB64 = await synthesizeForKey('Olá! Esta é a voz do Copiloto da Syngular. Como posso ajudar?', `neural:${name}`);
    if (!audioB64) {
      setTestingVoice(false);
      return;
    }
    const audio = new Audio('data:audio/wav;base64,' + audioB64);
    audio.playbackRate = speechRate;
    activeAudioRef.current = audio;
    audio.onended = audio.onpause = audio.onerror = () => setTestingVoice(false);
    audio.play().catch(() => setTestingVoice(false));
  };

  return {
    testingVoice,
    voiceChoice,
    chooseVoice,
    handleTestNeural,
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
