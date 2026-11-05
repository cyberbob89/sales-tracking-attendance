import { useEffect, useRef } from 'react';
import { useAuthStore } from '../store/useAuthStore';

// 1 Hour in milliseconds (60 minutes * 60 seconds * 1000 ms)
const DEFAULT_INACTIVITY_TIMEOUT_MS = 60 * 60 * 1000;
const STORAGE_KEY = 'sales_last_activity_time';

export function useInactivityTimeout(timeoutMs: number = DEFAULT_INACTIVITY_TIMEOUT_MS) {
  const { isAuthenticated, logout, setInactivityNotice } = useAuthStore();
  const lastUpdateRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!isAuthenticated) {
      localStorage.removeItem(STORAGE_KEY);
      return;
    }

    // Initialize or read last activity time
    const initialTime = Date.now();
    const storedTime = localStorage.getItem(STORAGE_KEY);
    if (!storedTime) {
      localStorage.setItem(STORAGE_KEY, initialTime.toString());
    } else {
      const elapsed = initialTime - Number(storedTime);
      if (elapsed >= timeoutMs) {
        // Already inactive for more than timeoutMs before load
        handleAutoLogout();
        return;
      }
    }

    // Function to trigger auto logout
    function handleAutoLogout() {
      console.warn(`[Security] Inactivity timeout reached (${timeoutMs / 60000} minutes without user interaction). Auto-logging out...`);
      localStorage.removeItem(STORAGE_KEY);
      setInactivityNotice('Sesi Anda telah berakhir secara otomatis karena tidak ada aktivitas selama 1 jam. Silakan login kembali untuk melanjutkan.');
      logout();
    }

    // Throttled activity updater (at most once every 5 seconds to optimize performance)
    function recordActivity() {
      const now = Date.now();
      if (now - lastUpdateRef.current > 5000) {
        lastUpdateRef.current = now;
        localStorage.setItem(STORAGE_KEY, now.toString());
      }
    }

    // Check inactivity periodically
    function checkInactivity() {
      const stored = localStorage.getItem(STORAGE_KEY);
      const lastActive = stored ? Number(stored) : lastUpdateRef.current;
      const elapsed = Date.now() - lastActive;

      if (elapsed >= timeoutMs) {
        handleAutoLogout();
      }
    }

    const activityEvents = ['mousedown', 'mousemove', 'keydown', 'scroll', 'touchstart', 'click'];
    activityEvents.forEach((ev) => {
      window.addEventListener(ev, recordActivity, { passive: true });
    });

    // Check every 15 seconds
    const intervalId = window.setInterval(checkInactivity, 15000);

    // Also check immediately when window gains focus or visibility returns
    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        checkInactivity();
      }
    }
    window.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', checkInactivity);

    return () => {
      activityEvents.forEach((ev) => {
        window.removeEventListener(ev, recordActivity);
      });
      window.clearInterval(intervalId);
      window.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', checkInactivity);
    };
  }, [isAuthenticated, logout, setInactivityNotice, timeoutMs]);
}

