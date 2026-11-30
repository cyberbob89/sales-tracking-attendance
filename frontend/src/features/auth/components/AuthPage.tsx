import React, { useState } from 'react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import { ShieldCheck, Database, Layers } from 'lucide-react';

export const AuthPage: React.FC = () => {
  const [activeView, setActiveView] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen bg-[var(--theme-bg,#0f172a)] text-[var(--theme-text,#f8fafc)] flex flex-col justify-center items-center p-4 relative font-sans">
      {/* Main Container */}
      <div className="w-full max-w-md z-10 space-y-6">
        {/* Toggle Pills */}
        <div className="flex items-center justify-center space-x-1 p-1 bg-slate-900/90 border border-slate-800 rounded-xl w-fit mx-auto shadow-sm">
          <button
            onClick={() => setActiveView('login')}
            className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'login'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Masuk (Login)
          </button>
          <button
            onClick={() => setActiveView('register')}
            className={`px-5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'register'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Daftar Akun Baru
          </button>
        </div>

        {/* Form Card */}
        {activeView === 'login' ? (
          <LoginForm onSwitchToRegister={() => setActiveView('register')} />
        ) : (
          <RegisterForm onSwitchToLogin={() => setActiveView('login')} />
        )}

        {/* Feature Badges Footer */}
        <div className="flex items-center justify-center space-x-6 text-[11px] text-slate-400 pt-2 font-mono">
          <div className="flex items-center space-x-1.5">
            <Database className="w-3.5 h-3.5 text-emerald-400" />
            <span>Supabase Cloud Auth</span>
          </div>
          <span className="text-slate-700">•</span>
          <div className="flex items-center space-x-1.5">
            <Layers className="w-3.5 h-3.5 text-teal-400" />
            <span>PostgreSQL RLS</span>
          </div>
          <span className="text-slate-700">•</span>
          <div className="flex items-center space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>RBAC Security</span>
          </div>
        </div>
      </div>
    </div>
  );
};

