import React, { useState } from 'react';
import { 
  Sparkles, 
  Monitor, 
  Check, 
  Sun, 
  Moon, 
  Palette,
  Search
} from 'lucide-react';
import { THEMES, ThemeDefinition } from '../themeConfig';
import { useThemeStore } from '../store/useThemeStore';

export const ThemePickerView: React.FC = () => {
  const { currentThemeId, isOsDefault, setTheme, setOsDefault } = useThemeStore();
  const [filterType, setFilterType] = useState<'all' | 'light' | 'dark'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const lightThemesCount = THEMES.filter(t => t.type === 'light').length;
  const darkThemesCount = THEMES.filter(t => t.type === 'dark').length;

  const filteredThemes = THEMES.filter(t => {
    const matchesFilter = 
      filterType === 'all' ? true :
      filterType === 'light' ? t.type === 'light' :
      t.type === 'dark';

    const matchesSearch = t.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="space-y-6 font-sans animate-fade-in">
      {/* Header Section matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <div 
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-md"
            style={{
              backgroundColor: 'var(--theme-primary, #6366f1)',
              color: '#ffffff'
            }}
          >
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-xl font-bold tracking-tight">Mode & Gaya Tampilan</h2>
              <span 
                className="text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.1)',
                  color: 'var(--theme-text-muted, #94a3b8)',
                }}
              >
                35 Koleksi Tema
              </span>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--theme-text-muted, #94a3b8)' }}>
              Pilih mode dasar atau jelajahi koleksi tema warna di bawah untuk mengubah nuansa aplikasi secara instan.
            </p>
          </div>
        </div>

        {/* Filter Pills matching screenshot */}
        <div 
          className="flex items-center p-1 rounded-2xl border self-start sm:self-auto"
          style={{
            backgroundColor: 'rgba(0, 0, 0, 0.2)',
            borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.1))'
          }}
        >
          <button
            type="button"
            onClick={() => setFilterType('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              filterType === 'all'
                ? 'shadow-sm text-white'
                : 'opacity-70 hover:opacity-100'
            }`}
            style={{
              backgroundColor: filterType === 'all' ? 'var(--theme-primary, #6366f1)' : 'transparent',
            }}
          >
            Semua ({THEMES.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('light')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              filterType === 'light'
                ? 'shadow-sm text-white'
                : 'opacity-70 hover:opacity-100'
            }`}
            style={{
              backgroundColor: filterType === 'light' ? 'var(--theme-primary, #6366f1)' : 'transparent',
            }}
          >
            Light ({lightThemesCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterType('dark')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              filterType === 'dark'
                ? 'shadow-sm text-white'
                : 'opacity-70 hover:opacity-100'
            }`}
            style={{
              backgroundColor: filterType === 'dark' ? 'var(--theme-primary, #6366f1)' : 'transparent',
            }}
          >
            Dark ({darkThemesCount})
          </button>
        </div>
      </div>

      {/* OS Default Banner Card matching screenshot */}
      <div 
        className="p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all glass-panel"
        style={{
          borderColor: isOsDefault ? 'var(--theme-primary, #6366f1)' : 'var(--theme-border, rgba(255, 255, 255, 0.1))',
        }}
      >
        <div className="flex items-center space-x-3.5">
          <div 
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: 'rgba(56, 189, 248, 0.15)',
              borderColor: 'rgba(56, 189, 248, 0.3)',
              color: '#38bdf8'
            }}
          >
            <Monitor className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h4 className="text-sm font-bold">Ikuti Sistem Operasi (OS Default)</h4>
              {isOsDefault && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  Sedang Aktif
                </span>
              )}
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--theme-text-muted, #94a3b8)' }}>
              Menyesuaikan mode Light / Dark otomatis sesuai pengaturan perangkat Anda.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={setOsDefault}
          className="px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer shrink-0 border"
          style={{
            backgroundColor: isOsDefault ? 'var(--theme-primary, #6366f1)' : 'transparent',
            color: isOsDefault ? '#ffffff' : 'var(--theme-text, #ffffff)',
            borderColor: 'var(--theme-border, rgba(255, 255, 255, 0.2))',
          }}
        >
          {isOsDefault ? 'Sedang Diterapkan' : 'Terapkan'}
        </button>
      </div>

      {/* Search Input Filter */}
      <div className="relative">
        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
        <input
          type="text"
          placeholder="Cari tema warna (misal: Valentine, Cyberpunk, Emerald, Dracula, dll)..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 rounded-xl text-xs border focus:outline-none transition-all glass-panel"
        />
      </div>

      {/* 35 Theme Cards Grid (5 cols on lg, 3 on md, 2 on sm) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {filteredThemes.map((theme) => {
          const isSelected = !isOsDefault && currentThemeId === theme.id;

          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => setTheme(theme.id)}
              className={`p-4 rounded-2xl text-left transition-all relative group flex flex-col justify-between cursor-pointer border shadow-sm ${
                isSelected 
                  ? 'ring-2 shadow-xl scale-[1.03]' 
                  : 'hover:scale-[1.02] hover:shadow-md'
              }`}
              style={{
                backgroundColor: theme.colors.bg,
                color: theme.colors.text,
                borderColor: isSelected ? theme.colors.primary : 'rgba(0, 0, 0, 0.12)',
                boxShadow: isSelected ? `0 0 0 2px ${theme.colors.primary}` : undefined,
              }}
            >
              {/* Card Header: Theme Name + Badge + Checkmark */}
              <div className="flex items-center justify-between w-full mb-4">
                <div className="flex items-center space-x-1.5 truncate">
                  <span className="font-bold text-xs truncate">
                    {theme.name}
                  </span>
                  <span 
                    className="text-[9px] px-1.5 py-0.2 rounded-full font-mono font-medium opacity-75 border"
                    style={{
                      backgroundColor: theme.type === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
                      borderColor: 'rgba(128, 128, 128, 0.2)',
                      color: theme.colors.text,
                    }}
                  >
                    {theme.type}
                  </span>
                </div>

                {/* Checkmark badge when selected (Like Valentine in user's image) */}
                {isSelected && (
                  <span 
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 shadow-sm"
                    style={{
                      backgroundColor: theme.colors.primary,
                      color: '#ffffff',
                    }}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </div>

              {/* 4 Swatches [A] [A] [A] [A] matching user's screenshot */}
              <div className="grid grid-cols-4 gap-1.5 w-full mt-auto pt-2">
                {/* Primary */}
                <div 
                  className="h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shadow-sm transition-transform group-hover:scale-105"
                  style={{ 
                    backgroundColor: theme.colors.primary,
                    color: theme.type === 'light' && ['#ffffff', '#fafafa'].includes(theme.colors.primary) ? '#000000' : '#ffffff',
                  }}
                  title={`Primary: ${theme.colors.primary}`}
                >
                  A
                </div>

                {/* Secondary */}
                <div 
                  className="h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shadow-sm transition-transform group-hover:scale-105"
                  style={{ 
                    backgroundColor: theme.colors.secondary,
                    color: '#ffffff',
                  }}
                  title={`Secondary: ${theme.colors.secondary}`}
                >
                  A
                </div>

                {/* Accent */}
                <div 
                  className="h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shadow-sm transition-transform group-hover:scale-105"
                  style={{ 
                    backgroundColor: theme.colors.accent,
                    color: '#ffffff',
                  }}
                  title={`Accent: ${theme.colors.accent}`}
                >
                  A
                </div>

                {/* Neutral */}
                <div 
                  className="h-8 rounded-lg flex items-center justify-center text-[11px] font-bold shadow-sm transition-transform group-hover:scale-105"
                  style={{ 
                    backgroundColor: theme.colors.neutral,
                    color: '#ffffff',
                  }}
                  title={`Neutral: ${theme.colors.neutral}`}
                >
                  A
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

