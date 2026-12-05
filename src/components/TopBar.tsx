import React from 'react';
import { BookOpen, LogOut } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser } from '../services/apiClient';
import type { Language } from '../types/geospatial';
import { MoroccanEmblem } from './MoroccanEmblem';

export type WorkspaceId = 'scan' | 'documents' | 'heritage';

interface TopBarProps {
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  activeWorkspace: WorkspaceId;
  onWorkspaceChange: (workspace: WorkspaceId) => void;
  onOpenMethodology: () => void;
  onRecenterMorocco: () => void;
  hasResult: boolean;
  onToggleResults?: () => void;
  resultsVisible?: boolean;
  docCandidatesCount?: number;
  authUser: AuthUser | null;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  onLanguageChange,
  activeWorkspace,
  onWorkspaceChange,
  onOpenMethodology,
  onRecenterMorocco,
  hasResult,
  onToggleResults,
  resultsVisible,
  docCandidatesCount = 0,
  authUser,
  onLogout,
}) => {
  const t = TRANSLATIONS[lang];

  return (
    <header className="h-14 shrink-0 bg-[#0B0F17] border-b border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-4 z-30">
      {/* Zone 1: Moroccan Coat of Arms Emblem + Brand Wordmark */}
      <a
        href="#scan"
        onClick={(e) => {
          e.preventDefault();
          onWorkspaceChange('scan');
          onRecenterMorocco();
        }}
        className="flex items-center gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded"
      >
        <MoroccanEmblem size="sm" alt={t.brand} />
        <span className="text-sm sm:text-base font-semibold tracking-tight text-slate-100 group-hover:text-amber-300 transition-colors">
          {t.brand}
        </span>
      </a>

      {/* Zone 2: Clean 3-Workspace Navigation Tabs */}
      <nav
        aria-label={t.brand}
        className="flex items-center gap-3 sm:gap-5 text-xs sm:text-sm font-medium text-slate-400 min-w-0 overflow-x-auto"
      >
        <button
          type="button"
          data-testid="nav-workspace-scan"
          aria-pressed={activeWorkspace === 'scan'}
          onClick={() => onWorkspaceChange('scan')}
          className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-t ${
            activeWorkspace === 'scan'
              ? 'border-cyan-400 text-cyan-300 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.navMapWorkspace}
        </button>

        <button
          type="button"
          data-testid="nav-workspace-documents"
          aria-pressed={activeWorkspace === 'documents'}
          onClick={() => onWorkspaceChange('documents')}
          className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-t ${
            activeWorkspace === 'documents'
              ? 'border-amber-400 text-amber-300 font-semibold'
              : 'border-transparent text-slate-300 hover:text-amber-200'
          }`}
        >
          {t.navDocumentsWorkspace}
          {docCandidatesCount > 0 ? ` (${docCandidatesCount})` : ''}
        </button>

        <button
          type="button"
          data-testid="nav-workspace-heritage"
          aria-pressed={activeWorkspace === 'heritage'}
          onClick={() => onWorkspaceChange('heritage')}
          className={`py-2 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-t ${
            activeWorkspace === 'heritage'
              ? 'border-emerald-400 text-emerald-300 font-semibold'
              : 'border-transparent text-slate-300 hover:text-emerald-200'
          }`}
        >
          {t.navHeritageWorkspace}
        </button>
      </nav>

      {/* Zone 3: Language Switcher, Methodology & Sign Out */}
      <div className="flex items-center gap-2 shrink-0">
        {activeWorkspace === 'scan' && hasResult && onToggleResults && (
          <button
            type="button"
            onClick={onToggleResults}
            className="hidden xl:inline-flex px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-[#07090E] border border-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {resultsVisible ? t.navToggleResultsHide : t.navToggleResultsShow}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMethodology}
          title={t.navMethodology}
          aria-label={t.navMethodology}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-100 bg-[#07090E] border border-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="hidden lg:inline">{t.navMethodology}</span>
        </button>

        <div
          role="group"
          aria-label="Language switcher"
          dir="ltr"
          className="flex items-center bg-[#07090E] border border-slate-700/80 rounded-md p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onLanguageChange('fr')}
            aria-pressed={lang === 'fr'}
            data-testid="lang-btn-fr"
            className={`px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-500 ${
              lang === 'fr'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Français
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ar')}
            aria-pressed={lang === 'ar'}
            data-testid="lang-btn-ar"
            className={`px-2 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-500 ${
              lang === 'ar'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            العربية
          </button>
        </div>

        <button
          type="button"
          data-testid="logout-btn"
          onClick={onLogout}
          title={authUser?.email ? `${t.authSignOutBtn} (${authUser.email})` : t.authSignOutBtn}
          className="px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#131A26] hover:bg-rose-950/60 hover:text-rose-200 hover:border-rose-800/70 border border-slate-700/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">{t.authSignOutBtn}</span>
        </button>
      </div>
    </header>
  );
};
