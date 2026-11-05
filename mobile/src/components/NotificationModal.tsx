import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { 
  fetchUserNotifications, 
  markNotificationAsRead, 
  markAllNotificationsAsRead 
} from '../services/approval';
import { NotificationItem, UserProfile } from '../types';

interface NotificationModalProps {
  visible: boolean;
  user: UserProfile;
  onClose: () => void;
  onSelectNotification?: (item: NotificationItem) => void;
  onNotificationsUpdated?: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  visible,
  user,
  onClose,
  onSelectNotification,
  onNotificationsUpdated,
}) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const list = await fetchUserNotifications(user.id);
    setNotifications(list);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (visible) {
      loadNotifications();
    }
  }, [visible, loadNotifications]);

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      await markNotificationAsRead(item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      if (onNotificationsUpdated) onNotificationsUpdated();
    }
    onClose();
    if (onSelectNotification) {
      onSelectNotification(item);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    await markAllNotificationsAsRead(user.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    if (onNotificationsUpdated) onNotificationsUpdated();
  };

  const formatRelativeTime = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      const now = new Date();
      const diffMs = now.getTime() - d.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) return 'Baru saja';
      if (diffMins < 60) return `${diffMins}m lalu`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}j lalu`;
      return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
    } catch {
      return '';
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'leave_approved':
      case 'reimbursement_approved':
        return <Ionicons name="checkmark-circle" size={20} color="#10b981" />;
      case 'leave_rejected':
      case 'reimbursement_rejected':
        return <Ionicons name="close-circle" size={20} color="#f43f5e" />;
      case 'reimbursement_request':
        return <Ionicons name="receipt" size={20} color="#fbbf24" />;
      default:
        return <Ionicons name="calendar" size={20} color="#38bdf8" />;
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="notifications" size={18} color="#10b981" />
              <Text style={styles.title}>Pemberitahuan</Text>
              {unreadCount > 0 && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadBadgeText}>{unreadCount} Baru</Text>
                </View>
              )}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={handleMarkAllRead}>
                  <Text style={styles.markAllText}>Baca Semua</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#94a3b8" />
              </TouchableOpacity>
            </View>
          </View>

          {/* List */}
          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {loading ? (
              <ActivityIndicator color="#10b981" style={{ marginVertical: 30 }} />
            ) : notifications.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="notifications-off-outline" size={36} color="#64748b" />
                <Text style={styles.emptyTitle}>Belum Ada Notifikasi</Text>
                <Text style={styles.emptySub}>
                  Pemberitahuan persetujuan cuti dan aktivitas tim Anda akan muncul di sini.
                </Text>
              </View>
            ) : (
              notifications.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.itemCard, !item.is_read && styles.itemCardUnread]}
                  onPress={() => handleItemClick(item)}
                >
                  <View style={styles.itemIcon}>{getIcon(item.type)}</View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.itemTop}>
                      <Text style={[styles.itemTitle, !item.is_read && styles.itemTitleUnread]}>
                        {item.title}
                      </Text>
                      <Text style={styles.itemTime}>{formatRelativeTime(item.created_at)}</Text>
                    </View>
                    <Text style={styles.itemMsg} numberOfLines={3}>
                      {item.message}
                    </Text>
                  </View>
                  {!item.is_read && <View style={styles.dot} />}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#0f172a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1e293b',
    maxHeight: '80%',
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  title: { fontSize: 15, fontWeight: '800', color: '#fff' },
  unreadBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  unreadBadgeText: { color: '#f87171', fontSize: 10, fontWeight: '800' },
  markAllText: { color: '#38bdf8', fontSize: 11, fontWeight: '700' },
  closeBtn: { padding: 4 },
  body: { paddingHorizontal: 16, paddingTop: 10 },
  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { color: '#fff', fontSize: 13, fontWeight: '700', marginTop: 10 },
  emptySub: { color: '#94a3b8', fontSize: 11, textAlign: 'center', marginTop: 4, maxWidth: 260 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#020617',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1e293b',
    marginBottom: 8,
    gap: 10,
  },
  itemCardUnread: {
    borderColor: 'rgba(16, 185, 129, 0.35)',
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
  },
  itemIcon: { marginTop: 2 },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  itemTitle: { fontSize: 12, fontWeight: '600', color: '#cbd5e1', flex: 1 },
  itemTitleUnread: { color: '#fff', fontWeight: '800' },
  itemTime: { fontSize: 10, color: '#64748b', fontFamily: 'monospace', marginLeft: 6 },
  itemMsg: { fontSize: 11, color: '#94a3b8', lineHeight: 16 },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10b981',
    alignSelf: 'center',
  },
});

