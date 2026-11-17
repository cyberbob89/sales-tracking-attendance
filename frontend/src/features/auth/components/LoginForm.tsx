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
      <div className="glass-panel p-8 rounded-3xl border border-slate-800 shadow-2xl relative overflow-hidden">
        {/* Glow accent */}
        <div className="absolute -top-12 -left-12 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -right-12 w-32 h-32 bg-teal-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-lg shadow-emerald-500/25 mb-4">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Selamat Datang</h1>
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
            className="w-full mt-2 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold rounded-xl text-xs shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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
        <div className="mt-6 pt-5 border-t border-slate-800/80">
          <p className="text-[10px] uppercase font-mono tracking-wider text-slate-400 mb-2.5 text-center">
            Akun Percobaan (Supabase Seed)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button 
              type="button"
              onClick={() => fillDemoAccount('admin@company.com')}
              className="px-2.5 py-2 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 rounded-xl text-left text-[11px] text-slate-300 transition-all cursor-pointer group"
            >
              <div className="font-semibold text-purple-400 group-hover:text-purple-300 flex items-center justify-between">
                <span>Admin</span>
                <span className="text-[9px] px-1 bg-purple-950 border border-purple-800 rounded">Root</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">admin@company.com</div>
            </button>

            <button 
              type="button"
              onClick={() => fillDemoAccount('tl@gmail.com')}
              className="px-2.5 py-2 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 rounded-xl text-left text-[11px] text-slate-300 transition-all cursor-pointer group"
            >
              <div className="font-semibold text-blue-400 group-hover:text-blue-300 flex items-center justify-between">
                <span>Team Leader</span>
                <span className="text-[9px] px-1 bg-blue-950 border border-blue-800 rounded">TL</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">tl@gmail.com</div>
            </button>

            <button 
              type="button"
              onClick={() => fillDemoAccount('sales1@company.com')}
              className="px-2.5 py-2 bg-slate-800/70 hover:bg-slate-800 border border-slate-700/60 rounded-xl text-left text-[11px] text-slate-300 transition-all cursor-pointer group"
            >
              <div className="font-semibold text-emerald-400 group-hover:text-emerald-300 flex items-center justify-between">
                <span>Staf Sales</span>
                <span className="text-[9px] px-1 bg-emerald-950 border border-emerald-800 rounded">Sales</span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5">sales1@company.com</div>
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

