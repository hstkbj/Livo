import { useCallback, useEffect, useState } from 'react';
import { notificationService } from '../services/notificationService';
import { supabase, isSupabaseConfigured } from '../services/supabaseClient';
import type { NotificationItem } from '../types/database.types';

/** Notifications de l'utilisateur, rafraîchies en temps réel (Supabase) ou via le stockage local (démo). */
export function useNotifications(userId: string | undefined) {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const reload = useCallback(async () => {
    if (!userId) {
      setItems([]);
      return;
    }
    try {
      setItems(await notificationService.getUserNotifications(userId));
    } catch (err) {
      console.error('Notifications indisponibles', err);
    }
  }, [userId]);

  useEffect(() => {
    reload();
    if (!userId) return;

    if (isSupabaseConfigured()) {
      const channel = supabase
        .channel(`notifications_${userId}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
          () => reload()
        )
        .subscribe();
      return () => {
        supabase.removeChannel(channel);
      };
    }

    // Mode démo : un autre onglet (autre compte) écrit dans le même localStorage
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'livo_notifications') reload();
    };
    window.addEventListener('storage', onStorage);
    const timer = window.setInterval(reload, 8000);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, [userId, reload]);

  const markRead = useCallback(
    async (id: string) => {
      await notificationService.markAsRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    },
    []
  );

  const markAllRead = useCallback(async () => {
    const unread = items.filter((n) => !n.is_read);
    await Promise.all(unread.map((n) => notificationService.markAsRead(n.id)));
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  }, [items]);

  return { items, unreadCount: items.filter((n) => !n.is_read).length, markRead, markAllRead, reload };
}
