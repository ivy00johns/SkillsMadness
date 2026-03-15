import { useEffect, useRef, useCallback } from 'react';
import type { WSEvent } from '@skillsmadness/shared';

type EventCallback = (event: WSEvent) => void;

const RECONNECT_DELAY_MS = 1000;

export function useWebSocket(onEvent: EventCallback) {
  const wsRef = useRef<WebSocket | null>(null);
  const onEventRef = useRef<EventCallback>(onEvent);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unmountedRef = useRef(false);

  // Keep onEvent ref stable so we don't need to re-connect on every render
  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  const connect = useCallback(() => {
    if (unmountedRef.current) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      // Connection established — nothing to send for v1
    };

    ws.onmessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data as string) as WSEvent;
        onEventRef.current(data);
      } catch {
        // Malformed JSON — ignore silently
      }
    };

    ws.onclose = () => {
      if (unmountedRef.current) return;
      // Auto-reconnect after delay
      reconnectTimerRef.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    ws.onerror = () => {
      ws.close();
    };
  }, []);

  useEffect(() => {
    unmountedRef.current = false;
    connect();

    return () => {
      unmountedRef.current = true;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      wsRef.current?.close();
    };
  }, [connect]);
}
