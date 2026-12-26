import { create } from 'zustand';
import type { IMessage } from '@stomp/stompjs';
import { stompService } from '@/services/stompClient';
import { apiFetch } from '@/services/authService';
import { useAuthStore } from './authStore';

export interface ChatMessage {
    id: string;
    senderId: string;
    senderName: string;
    message: string;
    createdAt: string;
    deleted?: boolean;
}

function generateMessageId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
}

const roomHandlers = new Map<string, { onChat: (msg: IMessage) => void; onDelete: (msg: IMessage) => void }>();

interface ChatState {
    messagesByRoom: Record<string, ChatMessage[]>;
    activeRoomId: string | null;
    setActiveRoom: (roomId: string) => void;
    addMessage: (roomId: string, message: ChatMessage) => void;
    setMessages: (roomId: string, messages: ChatMessage[]) => void;
    fetchHistory: (roomId: string) => Promise<void>;
    sendMessage: (roomId: string, message: string) => void;
    deleteMessage: (roomId: string, messageId: string) => void;
    subscribeToRoom: (roomId: string) => void;
    unsubscribeFromRoom: (roomId: string) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
    messagesByRoom: {},
    activeRoomId: null,

    setActiveRoom: (roomId) => set({ activeRoomId: roomId }),

    addMessage: (roomId, message) => {
        set((state) => {
            const roomMessages = state.messagesByRoom[roomId] || [];
            if (roomMessages.some((m) => m.id === message.id)) return state;
            return {
                messagesByRoom: {
                    ...state.messagesByRoom,
                    [roomId]: [...roomMessages, message],
                },
            };
        });
    },

    setMessages: (roomId, messages) => {
        set((state) => {
            const existing = state.messagesByRoom[roomId] || [];
            const merged = new Map<string, ChatMessage>();
            messages.forEach((m) => merged.set(m.id, m));
            existing.forEach((m) => {
                if (!merged.has(m.id)) merged.set(m.id, m);
            });
            const sorted = Array.from(merged.values()).sort(
                (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
            );
            return {
                messagesByRoom: {
                    ...state.messagesByRoom,
                    [roomId]: sorted,
                },
            };
        });
    },

    fetchHistory: async (roomId) => {
        try {
            const data = await apiFetch<ChatMessage[] | { content: ChatMessage[] }>(`/chat/${roomId}/history`);
            const messages = Array.isArray(data) ? data : (data as any)?.content ?? [];
            get().setMessages(roomId, messages);
        } catch (error) {
            console.error("Failed to fetch chat history", error);
        }
    },

    sendMessage: (roomId, messageText) => {
        const id = generateMessageId();
        const currentUser = useAuthStore.getState().user;
        
        if (currentUser) {
            get().addMessage(roomId, {
                id,
                senderId: currentUser.id,
                senderName: currentUser.username,
                message: messageText,
                createdAt: new Date().toISOString()
            });
        }

        stompService.publish('/app/chat.send', {
            id,
            roomId,
            message: messageText,
        });
    },

    deleteMessage: (roomId, messageId) => {
        stompService.publish('/app/chat.delete', { roomId, messageId });
    },

    subscribeToRoom: (roomId) => {
        if (roomHandlers.has(roomId)) {
            return;
        }
        stompService.joinRoom(roomId);

        const onChat = (stompMessage: IMessage) => {
            try {
                const chatMsg = JSON.parse(stompMessage.body) as ChatMessage;
                get().addMessage(roomId, chatMsg);
            } catch {
                // Ignore malformed chat frame
            }
        };

        const onDelete = (stompMessage: IMessage) => {
            try {
                const deletedMsg = JSON.parse(stompMessage.body) as ChatMessage;
                set((state) => {
                    const roomMessages = state.messagesByRoom[roomId] || [];
                    return {
                        messagesByRoom: {
                            ...state.messagesByRoom,
                            [roomId]: roomMessages.map(m => m.id === deletedMsg.id ? deletedMsg : m)
                        }
                    };
                });
            } catch {
                // Ignore malformed delete frame
            }
        };

        roomHandlers.set(roomId, { onChat, onDelete });
        stompService.subscribe(`/topic/room.${roomId}.chat`, onChat);
        stompService.subscribe(`/topic/room.${roomId}.chat.delete`, onDelete);
    },

    unsubscribeFromRoom: (roomId) => {
        stompService.leaveRoom(roomId);
        const handlers = roomHandlers.get(roomId);
        if (handlers) {
            stompService.unsubscribe(`/topic/room.${roomId}.chat`, handlers.onChat);
            stompService.unsubscribe(`/topic/room.${roomId}.chat.delete`, handlers.onDelete);
            roomHandlers.delete(roomId);
        }
        set((state) => {
            const next = { ...state.messagesByRoom };
            delete next[roomId];
            return { messagesByRoom: next };
        });
    },
}));
