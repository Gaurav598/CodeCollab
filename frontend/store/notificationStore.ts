import { create } from 'zustand';
import { apiFetch } from '@/services/authService';

export interface Notification {
    id: string;
    type: string;
    title: string;
    body: string;
    isRead: boolean;
    timestamp: string;
}

function normalizeNotification(raw: any): Notification {
    return {
        id: raw.id,
        type: raw.type ?? 'INFO',
        title: raw.title ?? '',
        body: raw.body ?? raw.message ?? '',
        isRead: Boolean(raw.isRead ?? raw.read ?? false),
        timestamp: raw.timestamp ?? raw.createdAt ?? new Date().toISOString(),
    };
}

interface NotificationState {
    notifications: Notification[];
    unreadCount: number;
    setNotifications: (notifications: Notification[]) => void;
    addNotification: (notification: Notification) => void;
    markAsRead: (id: string) => Promise<void>;
    markAllAsRead: () => Promise<void>;
    setUnreadCount: (count: number) => void;
    fetchNotifications: () => Promise<void>;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
    notifications: [],
    unreadCount: 0,
    setNotifications: (notifications) => set({ notifications: notifications.map(normalizeNotification) }),
    addNotification: (rawNotification) => set((state) => {
        const notification = normalizeNotification(rawNotification);
        if (state.notifications.some((n) => n.id === notification.id)) {
            return state;
        }
        return {
            notifications: [notification, ...state.notifications],
            unreadCount: state.unreadCount + (notification.isRead ? 0 : 1),
        };
    }),
    markAsRead: async (id) => {
        const existing = get().notifications.find((n) => n.id === id);
        if (existing?.isRead) return;
        try {
            await apiFetch(`/notifications/${id}/read`, { method: 'PATCH' });
            set((state) => {
                let decremented = false;
                const notifications = state.notifications.map((n) => {
                    if (n.id === id && !n.isRead) {
                        decremented = true;
                        return { ...n, isRead: true };
                    }
                    return n;
                });
                return {
                    notifications,
                    unreadCount: decremented ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
                };
            });
        } catch (e) {
            console.error("Failed to mark notification read", e);
        }
    },
    markAllAsRead: async () => {
        const { unreadCount, notifications } = get();
        if (unreadCount === 0 && notifications.every((n) => n.isRead)) return;
        try {
            await apiFetch<{ updated: number }>('/notifications/read-all', { method: 'PATCH' });
            set((state) => ({
                notifications: state.notifications.map((n) => (n.isRead ? n : { ...n, isRead: true })),
                unreadCount: 0,
            }));
        } catch (e) {
            console.error("Failed to mark all notifications read", e);
        }
    },
    setUnreadCount: (count) => set({ unreadCount: count }),
    fetchNotifications: async () => {
        try {
            const data = await apiFetch<any>('/notifications?page=0&size=20');
            const countData = await apiFetch<number | { count?: number }>('/notifications/unread-count');
            const rawList = Array.isArray(data) ? data : (data?.content ?? []);
            const count = typeof countData === 'number' ? countData : Number(countData?.count ?? 0);
            set({ notifications: rawList.map(normalizeNotification), unreadCount: Number.isFinite(count) ? count : 0 });
        } catch (e) {
            console.error("Failed to fetch notifications", e);
        }
    }
}));
