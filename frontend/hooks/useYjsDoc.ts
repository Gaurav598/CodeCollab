import { useEffect, useState, useRef } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { serviceConfig } from '../services/config';
import { useAuthStore } from '../store/authStore';
import { getAccessToken, requestWsTicket, subscribeAccessToken } from '../services/authService';

interface ConnectionEntry {
  doc: Y.Doc;
  provider: WebsocketProvider;
  token: string;
  roomId: string;
  destroyed: boolean;
  revoked: boolean;
  reconnectTimer: ReturnType<typeof setTimeout> | null;
  reconnectAttempts: number;
  connecting: boolean;
}

export function useYjsDoc(roomId: string, activeFileId: string | null, openFileIds: string[]) {
  const [activeDoc, setActiveDoc] = useState<Y.Doc | null>(null);
  const [activeProvider, setActiveProvider] = useState<WebsocketProvider | null>(null);
  const [connected, setConnected] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'connecting' | 'syncing' | 'live' | 'offline'>('offline');

  const [connectionVersion, setConnectionVersion] = useState(0);
  const connectionsRef = useRef<Map<string, ConnectionEntry>>(new Map());
  const user = useAuthStore(state => state.user);
  const [token, setToken] = useState<string | null>(() => getAccessToken());

  useEffect(() => subscribeAccessToken(setToken), []);

  useEffect(() => {
    const currentConnections = connectionsRef.current;

    const destroyConnection = (fileId: string, connection: ConnectionEntry) => {
      connection.destroyed = true;
      if (connection.reconnectTimer) {
        clearTimeout(connection.reconnectTimer);
        connection.reconnectTimer = null;
      }
      connection.provider.disconnect();
      setTimeout(() => {
        connection.provider.destroy();
        connection.doc.destroy();
      }, 50);
      currentConnections.delete(fileId);
    };

    const connectWithFreshTicket = async (fileId: string, entry: ConnectionEntry) => {
      if (entry.destroyed || entry.revoked || entry.connecting) return;
      entry.connecting = true;
      try {
        const { ticket } = await requestWsTicket(entry.roomId, fileId);
        if (entry.destroyed || entry.revoked) return;
        entry.provider.params = { roomId: entry.roomId, fileId, ticket };
        entry.provider.connect();
      } catch (err: any) {
        if (entry.destroyed || entry.revoked) return;
        if (err?.status === 403) {
          console.warn(`[Yjs] Ticket denied for file ${fileId}`, err);
          entry.revoked = true;
          setConnectionVersion((v) => v + 1);
          return;
        }
        console.warn(`[Yjs] Failed to fetch WS ticket for file ${fileId}`, err);
        scheduleReconnect(fileId, entry);
      } finally {
        entry.connecting = false;
      }
    };

    const scheduleReconnect = (fileId: string, entry: ConnectionEntry) => {
      if (entry.destroyed || entry.revoked || entry.reconnectTimer) return;
      const delay = Math.min(800 * Math.pow(2, entry.reconnectAttempts), 8000);
      entry.reconnectAttempts += 1;
      entry.reconnectTimer = setTimeout(() => {
        entry.reconnectTimer = null;
        void connectWithFreshTicket(fileId, entry);
      }, delay);
    };

    if (!roomId || !token || !user) {
      if (currentConnections.size > 0) {
        for (const [fileId, connection] of Array.from(currentConnections.entries())) {
          destroyConnection(fileId, connection);
        }
        setConnectionVersion((v) => v + 1);
      }
      return;
    }

    let mutated = false;

    // Access-token rotation or room change must rotate WebSocket credentials.
    // Existing Y.Docs are safely recreated from the server's authoritative CRDT state.
    for (const [fileId, connection] of Array.from(currentConnections.entries())) {
      if (connection.token !== token || connection.roomId !== roomId) {
        destroyConnection(fileId, connection);
        mutated = true;
      }
    }

    // Connect new tabs using single-use WebSocket tickets (no JWT in WS URL)
    openFileIds.forEach(fileId => {
      if (!currentConnections.has(fileId)) {
        const ydoc = new Y.Doc();
        const wsUrl = serviceConfig.syncWebSocketUrl;
        const wsProvider = new WebsocketProvider(wsUrl, 'sync', ydoc, {
          connect: false,
          params: { roomId, fileId },
        });

        const entry: ConnectionEntry = {
          doc: ydoc,
          provider: wsProvider,
          token,
          roomId,
          destroyed: false,
          revoked: false,
          reconnectTimer: null,
          reconnectAttempts: 0,
          connecting: false,
        };

        wsProvider.on('status', (event: { status: string }) => {
          if (event.status === 'connected') {
            entry.reconnectAttempts = 0;
          }
        });

        wsProvider.on('connection-error', (event: unknown) => {
          console.warn(`[Yjs] Connection error for file ${fileId}`, event);
        });

        wsProvider.on('connection-close', (event: CloseEvent | null) => {
          if (entry.destroyed) return;
          // IMPORTANT: Do NOT call wsProvider.disconnect() synchronously inside
          // 'connection-close' — y-websocket emits it before clearing provider.ws,
          // so disconnect() re-enters closeWebsocketConnection infinitely and throws
          // "RangeError: Maximum call stack size exceeded".
          wsProvider.shouldConnect = false;
          if (event?.code === 4403) {
            console.warn(`[Yjs] Access revoked for file ${fileId}`);
            entry.revoked = true;
            setConnectionVersion((v) => v + 1);
            return;
          }
          // Single-use ticket was consumed on the prior handshake; acquire a fresh ticket cleanly.
          scheduleReconnect(fileId, entry);
        });

        const userColor = getUserColor(user.id);
        wsProvider.awareness.setLocalStateField('user', {
          id: user.id,
          name: user.username,
          color: userColor
        });

        currentConnections.set(fileId, entry);
        void connectWithFreshTicket(fileId, entry);
        mutated = true;
      }
    });

    // Cleanup closed tabs
    for (const [fileId, connection] of Array.from(currentConnections.entries())) {
      if (!openFileIds.includes(fileId)) {
        destroyConnection(fileId, connection);
        mutated = true;
      }
    }

    if (mutated) {
      setConnectionVersion((v) => v + 1);
    }
  }, [roomId, openFileIds, token, user]);

  // Global cleanup on hook unmount
  useEffect(() => {
    const currentConnections = connectionsRef.current;
    return () => {
      for (const [, connection] of currentConnections.entries()) {
        connection.destroyed = true;
        if (connection.reconnectTimer) clearTimeout(connection.reconnectTimer);
        connection.provider.disconnect();
        setTimeout(() => {
          connection.provider.destroy();
          connection.doc.destroy();
        }, 50);
      }
      currentConnections.clear();
    };
  }, []);

  useEffect(() => {
    if (!activeFileId || !connectionsRef.current.has(activeFileId)) {
      setActiveDoc(null);
      setActiveProvider(null);
      setConnected(false);
      setSyncStatus('offline');
      return;
    }

    const entry = connectionsRef.current.get(activeFileId)!;
    const { doc, provider } = entry;
    setActiveDoc(doc);
    setActiveProvider(provider);

    const handleStatus = (event: { status: string }) => {
      const isConnected = event.status === 'connected';
      setConnected(isConnected);
      setSyncStatus(
        isConnected
          ? (provider.synced ? 'live' : 'syncing')
          : entry.revoked
          ? 'offline'
          : 'connecting'
      );
    };
    const handleSync = (isSynced: boolean) => setSyncStatus(isSynced ? 'live' : 'syncing');
    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const handleUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin === provider) return;
      setSyncStatus(provider.wsconnected ? 'syncing' : 'offline');
      if (settleTimer) clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        setSyncStatus(provider.wsconnected ? 'live' : 'offline');
      }, 600);
    };

    setConnected(provider.wsconnected);
    setSyncStatus(
      provider.wsconnected
        ? (provider.synced ? 'live' : 'syncing')
        : entry.revoked
        ? 'offline'
        : 'connecting'
    );
    provider.on('status', handleStatus);
    provider.on('sync', handleSync);
    doc.on('update', handleUpdate);

    return () => {
      provider.off('status', handleStatus);
      provider.off('sync', handleSync);
      doc.off('update', handleUpdate);
      if (settleTimer) clearTimeout(settleTimer);
    };
  }, [activeFileId, openFileIds, connectionVersion]);

  return { doc: activeDoc, provider: activeProvider, connected, syncStatus };
}

// Deterministic color assignment based on User ID
function getUserColor(userId: string): string {
  const colors = [
    '#FF3B30', '#FF9500', '#FFCC00', '#4CD964',
    '#5AC8FA', '#007AFF', '#5856D6', '#FF2D55'
  ];
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}
