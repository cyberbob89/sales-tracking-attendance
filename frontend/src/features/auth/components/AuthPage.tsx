import React, { useState } from 'react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';
import { ShieldCheck, Database, Layers, Sparkles } from 'lucide-react';

export const AuthPage: React.FC = () => {
  const [activeView, setActiveView] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans">
      {/* Decorative Background Elements */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-teal-600/10 rounded-full blur-3xl pointer-events-none" />
      
      {/* Grid Pattern overlay */}
      <div 
        className="absolute inset-0 opacity-[0.03] pointer-events-none" 
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #fff 1px, transparent 0)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Main Container */}
      <div className="w-full max-w-md z-10 space-y-6">
        {/* Toggle Pills */}
        <div className="flex items-center justify-center space-x-1 p-1 bg-slate-900/80 border border-slate-800 rounded-2xl w-fit mx-auto backdrop-blur-md">
          <button
            onClick={() => setActiveView('login')}
            className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'login'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Masuk (Login)
          </button>
          <button
            onClick={() => setActiveView('register')}
            className={`px-5 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'register'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/40'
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

