import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

interface LoginFormProps {
  onSwitchToRegister: () => void;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onSwitchToRegister }) => {
  const { login, isLoading, error, inactivityNotice, clearError, setInactivityNotice } = useAuthStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e?: React.FormEvent | React.KeyboardEvent) => {
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
    }
    if (isLoading) return;

    setLocalError(null);
    clearError();
    setInactivityNotice(null);

    if (!email.trim() || !password) {
      setLocalError('Harap isi alamat email dan kata sandi.');
      return;
    }

    const res = await login(email, password);
    if (!res.success && res.error) {
      setLocalError(res.error);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const fillDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setLocalError(null);
    clearError();
  };

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-slate-900/95 p-6 sm:p-8 rounded-xl border border-slate-800 shadow-xl relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-emerald-400 mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">Selamat Datang</h1>
          <p className="text-xs text-slate-400 mt-1.5">
            Masuk ke Sistem Monitoring & Tracking Sales Lapangan
          </p>
        </div>

        {/* Inactivity Timeout Notice */}
        {inactivityNotice && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-2.5 text-amber-300 text-xs">
            <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <div className="flex-1 leading-relaxed">
              {inactivityNotice}
            </div>
          </div>
        )}

        {/* Error Alert */}
        {(localError || error) && (
          <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start space-x-2.5 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
            <div className="flex-1 leading-relaxed">
              {localError || error}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Alamat Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
              <input 
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="nama@company.com"
                className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-4 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Kata Sandi</label>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
              <input 
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="••••••••"
                className="w-full bg-slate-900/90 border border-slate-800 rounded-xl pl-10 pr-10 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-colors"
              />
              <button 
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button 
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 py-2.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-medium rounded-lg text-xs transition-colors flex items-center justify-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memverifikasi Akun...</span>
              </>
            ) : (
              <>
                <span>Masuk Sekarang</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/* Quick Demo Fillers */}
        <div className="mt-6 pt-5 border-t border-slate-800">
          <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 mb-2.5 text-center">
            Akun Percobaan (Supabase Seed)
          </p>
          <div className="space-y-1.5 sm:space-y-0 sm:grid sm:grid-cols-3 sm:gap-2">
            <button 
              type="button"
              onClick={() => fillDemoAccount('admin@company.com')}
              className="w-full p-2.5 bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs text-slate-300 transition-colors cursor-pointer group min-h-[44px] flex sm:flex-col justify-between items-center sm:items-start"
            >
              <div className="font-medium text-slate-200 flex items-center gap-1.5">
                <span>Admin</span>
                <span className="text-[10px] px-1.5 py-0.2 bg-purple-950/80 text-purple-300 border border-purple-800/60 rounded font-mono">Root</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">admin@company.com</div>
            </button>

            <button 
              type="button"
              onClick={() => fillDemoAccount('tl@gmail.com')}
              className="w-full p-2.5 bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs text-slate-300 transition-colors cursor-pointer group min-h-[44px] flex sm:flex-col justify-between items-center sm:items-start"
            >
              <div className="font-medium text-slate-200 flex items-center gap-1.5">
                <span>Team Leader</span>
                <span className="text-[10px] px-1.5 py-0.2 bg-blue-950/80 text-blue-300 border border-blue-800/60 rounded font-mono">TL</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">tl@gmail.com</div>
            </button>

            <button 
              type="button"
              onClick={() => fillDemoAccount('sales1@company.com')}
              className="w-full p-2.5 bg-slate-800/60 hover:bg-slate-800 border border-slate-700/60 rounded-lg text-left text-xs text-slate-300 transition-colors cursor-pointer group min-h-[44px] flex sm:flex-col justify-between items-center sm:items-start"
            >
              <div className="font-medium text-slate-200 flex items-center gap-1.5">
                <span>Staf Sales</span>
                <span className="text-[10px] px-1.5 py-0.2 bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 rounded font-mono">Sales</span>
              </div>
              <div className="text-[11px] text-slate-400 font-mono truncate mt-0.5">sales1@company.com</div>
            </button>
          </div>
        </div>

        {/* Switch to Register */}
        <div className="mt-6 text-center text-xs text-slate-400">
          Belum memiliki akun?{' '}
          <button 
            type="button"
            onClick={onSwitchToRegister}
            className="text-emerald-400 hover:text-emerald-300 font-medium underline underline-offset-4 cursor-pointer"
          >
            Daftar Akun Baru
          </button>
        </div>
      </div>
    </div>
  );
};

