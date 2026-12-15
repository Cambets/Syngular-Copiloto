import { useCallback, useEffect, useRef, useState } from 'react';
import { logger } from '../../lib/logger';

export interface AudioAttachment {
  dataUrl: string;
  name: string;
  size?: string;
  mimeType: string;
}

export const formatKb = (bytes: number) => `${(bytes / 1024).toFixed(1)} KB`;

export function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4'];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? 'audio/webm';
}

function extensionFor(mimeType: string): string {
  if (mimeType.includes('mp4')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  return 'webm';
}

/** Grava áudio do microfone e entrega o resultado como anexo em data URL. */
export function useAudioRecorder(onRecorded: (audio: AudioAttachment) => void) {
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onRecordedRef = useRef(onRecorded);

  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  const resetTimer = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = null;
    setIsRecording(false);
    setDuration(0);
  }, []);

  const start = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        resetTimer();
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const time = new Date().toLocaleTimeString('pt-BR').replace(/:/g, '-');
        onRecordedRef.current({
          dataUrl: await readAsDataUrl(blob),
          name: `audio_cliente_${time}.${extensionFor(mimeType)}`,
          mimeType,
          size: formatKb(blob.size),
        });
      };

      recorder.start(250);
      setIsRecording(true);
      setDuration(0);
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    } catch (err) {
      logger.error('Erro ao acessar microfone:', err);
      alert('Não foi possível acessar o microfone. Verifique as permissões de áudio no seu navegador.');
    }
  }, [resetTimer]);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  const cancel = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.onstop = null;
      recorder.stop();
      recorder.stream.getTracks().forEach((track) => track.stop());
    }
    chunksRef.current = [];
    resetTimer();
  }, [resetTimer]);

  // Libera o microfone se o componente for desmontado no meio de uma gravação
  useEffect(() => cancel, [cancel]);

  return { isRecording, duration, start, stop, cancel };
}
