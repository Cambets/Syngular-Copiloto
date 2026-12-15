import { useEffect, useRef, useState } from 'react';

/** Segundos desde que a chamada abriu; volta a zero quando fecha. */
export function useCallTimer(isOpen: boolean): number {
  const [callDuration, setCallDuration] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const callTimerRef = useRef<any>(null);

  // Atualiza tempo de ligação
  useEffect(() => {
    if (!isOpen) {
      setCallDuration(0);
      clearInterval(callTimerRef.current);
      return;
    }

    callTimerRef.current = setInterval(() => {
      setCallDuration(prev => prev + 1);
    }, 1000);

    return () => clearInterval(callTimerRef.current);
  }, [isOpen]);

  return callDuration;
}
