import { useEffect, useState } from 'react';
import { WebsocketProvider } from 'y-websocket';

export interface UserAwareness {
  id: string;
  name: string;
  color: string;
  isLocal?: boolean;
  cursor?: { line: number; ch: number };
  selection?: { startLineNumber: number; startColumn: number; endLineNumber: number; endColumn: number };
}

export function useAwareness(provider: WebsocketProvider | null) {
  const [users, setUsers] = useState<UserAwareness[]>([]);

  useEffect(() => {
    if (!provider) {
      setUsers([]);
      return;
    }

    const updateAwareness = () => {
      const localClientId = provider.awareness.clientID;
      const states = Array.from(provider.awareness.getStates().entries());
      const uniqueUsers = new Map<string, UserAwareness>();
      states.forEach(([clientId, state]: any) => {
        if (state?.user?.id) {
          const isLocal = clientId === localClientId;
          const existing = uniqueUsers.get(state.user.id);
          // Prefer remote state with cursor when a user has multiple tabs, or keep latest.
          if (!existing || (!isLocal && state.cursor)) {
            uniqueUsers.set(state.user.id, {
              ...(state.user as UserAwareness),
              isLocal: existing ? (existing.isLocal && isLocal) : isLocal,
              cursor: state.cursor,
              selection: state.selection,
            });
          }
        }
      });
      setUsers(Array.from(uniqueUsers.values()));
    };

    provider.awareness.on('change', updateAwareness);
    updateAwareness();

    return () => {
      provider.awareness.off('change', updateAwareness);
    };
  }, [provider]);

  return users;
}
