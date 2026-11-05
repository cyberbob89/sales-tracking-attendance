import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Bell, 
  Check, 
  CheckCheck, 
  CalendarCheck, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  ExternalLink 
} from 'lucide-react';
import { useAuthStore } from '../../auth/store/useAuthStore';
import { 
  fetchUserNotifications, 
  markNotificationAsRead, 
  markAllNotificationsAsRead, 
  NotificationItem 
} from '../services/approval';

interface NotificationDropdownProps {
  onNavigateTab?: (tab: string) => void;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({ onNavigateTab }) => {
  const { user } = useAuthStore();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    const items = await fetchUserNotifications(user.id);
    setNotifications(items);
  }, [user?.id]);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000); // 15s poll
    return () => clearInterval(interval);
  }, [loadNotifications]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter(n => !n.is_read).length;

  const handleItemClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      await markNotificationAsRead(item.id);
      setNotifications(prev => prev.map(n => n.id === item.id ? { ...n, is_read: true } : n));
    }
    setIsOpen(false);
    if (item.type?.startsWith('leave_') && onNavigateTab) {
      onNavigateTab('leave');
    } else if (item.type?.startsWith('reimbursement_') && onNavigateTab) {
      onNavigateTab('benefits');
    }
  };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    await markAllNotificationsAsRead(user.id);
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'leave_approved':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />;
      case 'leave_rejected':
        return <XCircle className="w-4 h-4 text-rose-400 shrink-0" />;
      default:
        return <CalendarCheck className="w-4 h-4 text-teal-400 shrink-0" />;
    }
  };

  const formatTime = (isoStr: string) => {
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

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) loadNotifications();
        }}
        className="p-2 rounded-xl opacity-80 hover:opacity-100 hover:bg-black/10 relative transition-all cursor-pointer"
        title="Notifikasi Masuk"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 text-[10px] font-bold rounded-full bg-rose-500 text-white flex items-center justify-center absolute -top-1 -right-1 shadow-md shadow-rose-500/40 animate-pulse">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div 
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl glass-panel border shadow-2xl z-50 overflow-hidden animate-scale-up"
          style={{
            backgroundColor: 'var(--theme-surface, #0f172a)',
            borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.12))',
            color: 'var(--theme-text, #f8fafc)',
          }}
        >
          {/* Header */}
          <div 
            className="p-3.5 border-b flex items-center justify-between bg-black/10"
            style={{ borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.08))' }}
          >
            <div className="flex items-center space-x-2">
              <span className="font-bold text-xs tracking-wide">Pemberitahuan & Notifikasi</span>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                  {unreadCount} Baru
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] text-teal-400 hover:text-teal-300 flex items-center space-x-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Baca Semua</span>
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
            {notifications.length === 0 ? (
              <div className="p-8 text-center text-xs opacity-60">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p>Belum ada notifikasi baru untuk Anda.</p>
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleItemClick(item)}
                  className={`p-3.5 flex items-start space-x-3 transition-colors cursor-pointer hover:bg-black/15 ${
                    !item.is_read ? 'bg-teal-500/5' : 'opacity-80'
                  }`}
                >
                  <div className="mt-0.5">{getNotificationIcon(item.type)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <p className={`text-xs truncate ${!item.is_read ? 'font-bold text-white' : 'font-medium'}`}>
                        {item.title}
                      </p>
                      <span className="text-[10px] opacity-50 shrink-0 ml-2 font-mono">
                        {formatTime(item.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-80 line-clamp-2 leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                  {!item.is_read && (
                    <span className="w-2 h-2 rounded-full bg-teal-400 shrink-0 mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

