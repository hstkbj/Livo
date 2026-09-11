import { supabase, isSupabaseConfigured } from './supabaseClient';
import { localDb } from './localDb';
import { NotificationItem } from '../types/database.types';

export const notificationService = {
  async getUserNotifications(userId: string): Promise<NotificationItem[]> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw new Error(error.message);
      return data || [];
    }
    return localDb.getNotifications(userId);
  },

  async markAsRead(notificationId: string): Promise<void> {
    if (isSupabaseConfigured()) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
      return;
    }
    localDb.markNotificationRead(notificationId);
  },

  async createNotification(item: Omit<NotificationItem, 'id' | 'created_at' | 'is_read'>): Promise<NotificationItem> {
    if (isSupabaseConfigured()) {
      const { data, error } = await supabase
        .from('notifications')
        .insert({
          user_id: item.user_id,
          title: item.title,
          message: item.message,
          type: item.type,
          link: item.link,
          is_read: false,
        })
        .select()
        .single();

      if (error) throw new Error(error.message);
      return data;
    }

    const n: NotificationItem = {
      id: `notif_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      user_id: item.user_id,
      title: item.title,
      message: item.message,
      type: item.type,
      link: item.link,
      is_read: false,
      created_at: new Date().toISOString(),
    };
    return localDb.saveNotification(n);
  },
};
