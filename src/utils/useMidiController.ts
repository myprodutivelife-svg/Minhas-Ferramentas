import { useCallback, useEffect, useRef, useState } from 'react';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

interface WebMIDIMessageEvent {
  data: Uint8Array;
}

interface WebMIDIInput {
  id: string;
  name?: string;
  manufacturer?: string;
  state: 'connected' | 'disconnected';
  onmidimessage: ((event: WebMIDIMessageEvent) => void) | null;
}

interface WebMIDIAccess {
  inputs: Map<string, WebMIDIInput>;
  onstatechange: (() => void) | null;
}

interface UseMidiControllerOptions {
  onNoteOn: (midi: number, velocity: number) => void;
  onNoteOff: (midi: number) => void;
  onSustainChange?: (down: boolean) => void;
  onAllNotesOff?: () => void;
}

export function useMidiController({
  onNoteOn,
  onNoteOff,
  onSustainChange,
  onAllNotesOff,
}: UseMidiControllerOptions) {
  const [isSupported] = useState<boolean>(
    () => typeof navigator !== 'undefined' && typeof (navigator as unknown as { requestMIDIAccess?: unknown }).requestMIDIAccess === 'function'
  );
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MidiDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('all');

  const midiAccessRef = useRef<WebMIDIAccess | null>(null);
  const selectedDeviceIdRef = useRef<string>(selectedDeviceId);
  const onNoteOnRef = useRef(onNoteOn);
  const onNoteOffRef = useRef(onNoteOff);
  const onSustainRef = useRef(onSustainChange);
  const onAllNotesOffRef = useRef(onAllNotesOff);

  useEffect(() => {
    selectedDeviceIdRef.current = selectedDeviceId;
  }, [selectedDeviceId]);

  useEffect(() => {
    onNoteOnRef.current = onNoteOn;
  }, [onNoteOn]);

  useEffect(() => {
    onNoteOffRef.current = onNoteOff;
  }, [onNoteOff]);

  useEffect(() => {
    onSustainRef.current = onSustainChange;
  }, [onSustainChange]);

  useEffect(() => {
    onAllNotesOffRef.current = onAllNotesOff;
  }, [onAllNotesOff]);

  const detachListeners = useCallback(() => {
    const access = midiAccessRef.current;
    if (!access) return;
    access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
  }, []);

  const bindListeners = useCallback(
    (access: WebMIDIAccess, targetId: string) => {
      const nextDevices: MidiDeviceInfo[] = [];
      access.inputs.forEach((input) => {
        if (input.state === 'connected') {
          nextDevices.push({
            id: input.id,
            name: input.name || 'Controlador MIDI',
            manufacturer: input.manufacturer || '',
          });
        }
        const shouldListen =
          input.state === 'connected' && (targetId === 'all' || input.id === targetId);
        if (shouldListen) {
          input.onmidimessage = (ev: WebMIDIMessageEvent) => {
            const data = ev.data;
            if (!data || data.length < 2) return;
            const status = data[0] & 0xf0;
            const d1 = data[1];
            const d2 = data.length > 2 ? data[2] : 0;

            if (status === 0x90 && d2 > 0) {
              onNoteOnRef.current(d1, d2);
            } else if (status === 0x80 || (status === 0x90 && d2 === 0)) {
              onNoteOffRef.current(d1);
            } else if (status === 0xb0) {
              if (d1 === 64) {
                onSustainRef.current?.(d2 >= 64);
              } else if (d1 === 120 || d1 === 123) {
                onAllNotesOffRef.current?.();
              }
            }
          };
        } else {
          input.onmidimessage = null;
        }
      });

      setDevices(nextDevices);
      if (targetId !== 'all' && !nextDevices.some((d) => d.id === targetId)) {
        setSelectedDeviceId('all');
      }
    },
    []
  );

  useEffect(() => {
    if (isConnected && midiAccessRef.current) {
      bindListeners(midiAccessRef.current, selectedDeviceId);
    }
  }, [isConnected, selectedDeviceId, bindListeners]);

  const disconnect = useCallback(() => {
    detachListeners();
    if (midiAccessRef.current) {
      midiAccessRef.current.onstatechange = null;
      midiAccessRef.current = null;
    }
    setIsConnected(false);
    setDevices([]);
    setError(null);
  }, [detachListeners]);

  const connect = useCallback(async (): Promise<boolean> => {
    const nav = navigator as unknown as {
      requestMIDIAccess?: (opts?: { sysex?: boolean }) => Promise<WebMIDIAccess>;
    };
    if (typeof nav.requestMIDIAccess !== 'function') {
      setError('Este navegador não suporta Web MIDI. Use Chrome ou Edge para conectar um teclado MIDI.');
      return false;
    }

    setIsConnecting(true);
    setError(null);
    try {
      const access = await nav.requestMIDIAccess({ sysex: false });
      midiAccessRef.current = access;
      access.onstatechange = () => {
        if (midiAccessRef.current) {
          bindListeners(midiAccessRef.current, selectedDeviceIdRef.current);
        }
      };
      bindListeners(access, selectedDeviceIdRef.current);
      setIsConnected(true);
      return true;
    } catch {
      setError(
        'Não foi possível acessar dispositivos MIDI. Verifique as permissões do navegador ou conecte via USB em HTTPS.'
      );
      setIsConnected(false);
      return false;
    } finally {
      setIsConnecting(false);
    }
  }, [bindListeners]);

  useEffect(() => {
    return () => {
      detachListeners();
      if (midiAccessRef.current) {
        midiAccessRef.current.onstatechange = null;
      }
    };
  }, [detachListeners]);

  return {
    isSupported,
    isConnected,
    isConnecting,
    error,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    connect,
    disconnect,
  };
}
