import { useEffect, useRef, useState } from 'react';
import { replicateVoiceDirect, synthesizeGeminiVoice } from '../../lib/assistantBrain';
import { logger } from '../../lib/logger';
import { convertBlobToWav24k } from './wav';

interface VoiceStudioOptions {
  isOpen: boolean;
  currentUser?: { name: string; email: string };
  geminiApiKey?: string;
}

/** Gravação da amostra e do consentimento, envio para replicar a voz, teste e remoção. */
export function useVoiceStudio({ isOpen, currentUser, geminiApiKey }: VoiceStudioOptions) {
  // Amostra de fala (10 a 30s)
  const [sampleAudioBlob, setSampleAudioBlob] = useState<Blob | null>(null);
  const [sampleAudioUrl, setSampleAudioUrl] = useState<string | null>(null);
  const [isRecordingSample, setIsRecordingSample] = useState(false);
  const [sampleDuration, setSampleDuration] = useState(0);

  // Consentimento obrigatório
  const [consentAudioBlob, setConsentAudioBlob] = useState<Blob | null>(null);
  const [consentAudioUrl, setConsentAudioUrl] = useState<string | null>(null);
  const [isRecordingConsent, setIsRecordingConsent] = useState(false);
  const [consentDuration, setConsentDuration] = useState(0);

  // Estados de processamento e feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [savedVoiceId, setSavedVoiceId] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const timerRef = useRef<any>(null);
  const testAudioRef = useRef<HTMLAudioElement | null>(null);

  // Carregar status prévio da voz
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const existing = localStorage.getItem('syncop_custom_voice_id');
      if (existing) {
        setSavedVoiceId(existing);
      }
    }
  }, [isOpen]);

  // Limpeza ao fechar
  useEffect(() => {
    if (!isOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try { mediaRecorderRef.current.stop(); } catch {}
      }
      if (testAudioRef.current) {
        testAudioRef.current.pause();
        testAudioRef.current = null;
      }
      setIsRecordingSample(false);
      setIsRecordingConsent(false);
      setIsTesting(false);
    }
  }, [isOpen]);

  const startRecording = async (type: 'sample' | 'consent') => {
    setFeedback(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];

      let mimeType = 'audio/webm';
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus';
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4';
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);

        if (type === 'sample') {
          setSampleAudioBlob(blob);
          setSampleAudioUrl(url);
          setIsRecordingSample(false);
        } else {
          setConsentAudioBlob(blob);
          setConsentAudioUrl(url);
          setIsRecordingConsent(false);
        }

        stream.getTracks().forEach(track => track.stop());
        if (timerRef.current) clearInterval(timerRef.current);
      };

      recorder.start(250);

      if (type === 'sample') {
        setIsRecordingSample(true);
        setSampleDuration(0);
        timerRef.current = setInterval(() => setSampleDuration(d => d + 1), 1000);
      } else {
        setIsRecordingConsent(true);
        setConsentDuration(0);
        timerRef.current = setInterval(() => setConsentDuration(d => d + 1), 1000);
      }
    } catch (err) {
      logger.error('Erro ao acessar microfone:', err);
      setFeedback({ type: 'error', message: 'Não foi possível acessar seu microfone. Verifique as permissões de áudio no navegador.' });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerRef.current) clearInterval(timerRef.current);
  };

  const handleSaveVoice = async () => {
    if (!sampleAudioBlob) {
      setFeedback({ type: 'error', message: 'Por favor, grave a amostra de voz de 15 a 30 segundos.' });
      return;
    }

    if (!consentAudioBlob) {
      setFeedback({ type: 'error', message: 'A gravação do consentimento é obrigatória para ativação.' });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    try {
      // 1. Converte gravações locais para WAV 24kHz PCM sem perdas
      const sourceWavB64 = await convertBlobToWav24k(sampleAudioBlob);
      const consentWavB64 = await convertBlobToWav24k(consentAudioBlob);

      const displayName = currentUser?.name ? `Voz Oficial (${currentUser.name})` : 'Voz Oficial Syngular';

      // 2. Envia para replicação
      const result = await replicateVoiceDirect(sourceWavB64, consentWavB64, displayName, geminiApiKey);

      if (result.success && result.voiceId) {
        localStorage.setItem('syncop_custom_voice_id', result.voiceId);
        localStorage.setItem('syncop_custom_voice_name', displayName);
        try { localStorage.removeItem('syncop_cached_greeting_wav'); } catch {}
        
        // Pré-aquece a saudação de abertura em background para carregamento instantâneo
        synthesizeGeminiVoice('Fala parceiro! SynCop na linha. Pode mandar.', result.voiceId, geminiApiKey).then(b64 => {
          if (b64 && typeof window !== 'undefined') {
            try { localStorage.setItem('syncop_cached_greeting_wav', b64); } catch {}
          }
        }).catch(() => {});

        setSavedVoiceId(result.voiceId);
        setFeedback({
          type: 'success',
          message: 'Sua voz foi validada e vinculada com sucesso! Agora o assistente usará o seu timbre nas chamadas de voz.'
        });
      } else {
        const errorMsg = result.error || 'Não foi possível validar o consentimento. Certifique-se de falar claramente a frase exata sem ruídos de fundo.';
        setFeedback({
          type: 'error',
          message: errorMsg
        });
      }
    } catch (err) {
      logger.error('Erro ao processar voz:', err);
      setFeedback({ type: 'error', message: 'Erro ao converter áudio. Tente regravar.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Testar a voz diretamente no modal
  const handleTestClonedVoice = async () => {
    if (!savedVoiceId || isTesting) return;
    setIsTesting(true);

    try {
      const phrase = 'Olá parceiro! Esta é a minha voz oficial ativa no Copiloto Syngular.';
      const audioB64 = await synthesizeGeminiVoice(phrase, savedVoiceId, geminiApiKey);

      if (audioB64) {
        const audio = new Audio('data:audio/wav;base64,' + audioB64);
        testAudioRef.current = audio;
        audio.onended = () => setIsTesting(false);
        audio.onerror = () => setIsTesting(false);
        await audio.play();
      } else {
        setIsTesting(false);
        setFeedback({ type: 'error', message: 'Não foi possível gerar a prévia da voz agora. Tente de novo em instantes.' });
      }
    } catch (err) {
      logger.error('Erro no teste de voz:', err);
      setIsTesting(false);
    }
  };

  const handleRemoveVoice = () => {
    if (confirm('Deseja desativar a sua voz personalizada e voltar para a voz neural padrão?')) {
      localStorage.removeItem('syncop_custom_voice_id');
      localStorage.removeItem('syncop_custom_voice_name');
      setSavedVoiceId(null);
      setSampleAudioBlob(null);
      setSampleAudioUrl(null);
      setConsentAudioBlob(null);
      setConsentAudioUrl(null);
      setFeedback({ type: 'success', message: 'Voz personalizada removida. O assistente voltará a usar as vozes neurais padrão.' });
    }
  };

  return {
    sampleAudioBlob,
    sampleAudioUrl,
    isRecordingSample,
    sampleDuration,
    consentAudioBlob,
    consentAudioUrl,
    isRecordingConsent,
    consentDuration,
    isSubmitting,
    isTesting,
    feedback,
    savedVoiceId,
    startRecording,
    stopRecording,
    handleSaveVoice,
    handleTestClonedVoice,
    handleRemoveVoice,
  };
}
