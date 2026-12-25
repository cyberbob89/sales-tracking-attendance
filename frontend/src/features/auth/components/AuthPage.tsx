import React, { useState } from 'react';
import { LoginForm } from './LoginForm';
import { RegisterForm } from './RegisterForm';

export const AuthPage: React.FC = () => {
  const [activeView, setActiveView] = useState<'login' | 'register'>('login');

  return (
    <div className="min-h-screen bg-[var(--theme-bg,#0f172a)] text-[var(--theme-text,#f8fafc)] flex flex-col justify-center items-center p-4 relative font-sans">
      {/* Main Container */}
      <div className="w-full max-w-md z-10 space-y-6">
        {/* Toggle Pills */}
        <div className="flex items-center justify-center space-x-1 p-1 bg-zinc-900/90 border border-zinc-800 rounded-lg w-fit mx-auto">
          <button
            onClick={() => setActiveView('login')}
            className={`px-5 py-2 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'login'
                ? 'bg-teal-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Masuk
          </button>
          <button
            onClick={() => setActiveView('register')}
            className={`px-5 py-2 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              activeView === 'register'
                ? 'bg-teal-600 text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Daftar Akun
          </button>
        </div>

        {/* Form Card */}
        {activeView === 'login' ? (
          <LoginForm onSwitchToRegister={() => setActiveView('register')} />
        ) : (
          <RegisterForm onSwitchToLogin={() => setActiveView('login')} />
        )}
      </div>
    </div>
  );
};

