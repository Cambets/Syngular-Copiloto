import { useEffect, useRef, useState } from 'react';

/** Vozes do sistema em português, a voz escolhida (salva no aparelho) e a voz gravada pelo admin. */
export function useVoices(isOpen: boolean) {
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [customVoiceName, setCustomVoiceName] = useState<string | null>(null);
  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);

  // Carregar e filtrar vozes em Português (Priorizando vozes Humanas/Naturais)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;

    const loadVoices = () => {
      const allVoices = window.speechSynthesis.getVoices();
      if (!allVoices || allVoices.length === 0) return;

      // Filtrar vozes em Português
      const ptVoices = allVoices.filter(v => 
        v.lang.toLowerCase().includes('pt-br') || 
        v.lang.toLowerCase().includes('pt_br') || 
        v.lang.toLowerCase().startsWith('pt')
      );

      // Ordenar por qualidade percebida (Natural/Online do Edge > Google pt-BR > Microsoft Desktop)
      ptVoices.sort((a, b) => {
        const getScore = (v: SpeechSynthesisVoice) => {
          const name = v.name.toLowerCase();
          if (name.includes('natural') || name.includes('online')) return 100;
          if (name.includes('google')) return 80;
          if (name.includes('francisca') || name.includes('antonio') || name.includes('thalita')) return 90;
          if (name.includes('luciana') || name.includes('daniel')) return 50;
          return 10;
        };
        return getScore(b) - getScore(a);
      });

      setAvailableVoices(ptVoices);

      // Restaurar preferência do usuário ou usar a melhor voz detectada
      const savedVoiceUri = localStorage.getItem('syncop_preferred_voice');
      const matchedSaved = ptVoices.find(v => v.voiceURI === savedVoiceUri);
      const chosen = matchedSaved || ptVoices[0] || allVoices.find(v => v.lang.includes('pt')) || allVoices[0];

      if (chosen) {
        setSelectedVoiceUri(chosen.voiceURI);
        selectedVoiceRef.current = chosen;
      }
    };

    loadVoices();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // Atualizar ref da voz quando selecionada
  useEffect(() => {
    if (selectedVoiceUri && availableVoices.length > 0) {
      const v = availableVoices.find(item => item.voiceURI === selectedVoiceUri);
      if (v) {
        selectedVoiceRef.current = v;
        localStorage.setItem('syncop_preferred_voice', v.voiceURI);
      }
    }
  }, [selectedVoiceUri, availableVoices]);

  // Carrega status da voz clonada personalizada
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const vId = localStorage.getItem('syncop_custom_voice_id');
      const vName = localStorage.getItem('syncop_custom_voice_name');
      if (vId) {
        setCustomVoiceName(vName || 'Sua Voz Oficial');
      } else {
        setCustomVoiceName(null);
      }
    }
  }, [isOpen]);

  return { availableVoices, selectedVoiceUri, setSelectedVoiceUri, customVoiceName, selectedVoiceRef };
}
