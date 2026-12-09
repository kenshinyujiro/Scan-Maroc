import React from 'react';
import { BookOpen, Compass, Database, LogOut } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { AuthUser } from '../services/apiClient';
import type { Language } from '../types/geospatial';
import { MoroccanEmblem } from './MoroccanEmblem';
import { PWAInstallButton } from './PWAInstallButton';

export type WorkspaceId = 'scan' | 'documents' | 'heritage' | 'deep_analysis';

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
  copernicusConnected?: boolean;
  copernicusDetail?: string;
  onOpenCloudArchive?: () => void;
  onOpenFieldCompass?: () => void;
  onOpenInstallGuide?: () => void;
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
  copernicusConnected = false,
  copernicusDetail,
  onOpenCloudArchive,
  onOpenFieldCompass,
  onOpenInstallGuide,
  authUser,
  onLogout,
}) => {
  const t = TRANSLATIONS[lang];

  return (
    <header className="relative h-13 sm:h-14 shrink-0 bg-[#070A10] border-b border-[#1A2333] px-2.5 sm:px-4 flex items-center justify-between gap-2 sm:gap-3 z-30">
      {/* Sovereign subtle top gold rule */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px gold-hairline" />

      {/* Zone 1: Moroccan Coat of Arms Emblem + Command Wordmark */}
      <a
        href="#scan"
        onClick={(e) => {
          e.preventDefault();
          onWorkspaceChange('scan');
          onRecenterMorocco();
        }}
        className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] rounded-sm min-w-0"
      >
        <MoroccanEmblem size="sm" alt={t.brand} />
        <span className="font-display text-[13.5px] sm:text-[16px] font-semibold tracking-wide text-slate-100 group-hover:text-[#F0CC73] transition-colors truncate">
          {t.brand}
        </span>
      </a>

      {/* Zone 2: Clean 4-Workspace Command Navigation (Desktop lg+; mobile uses AndroidBottomNav) */}
      <nav
        aria-label={t.brand}
        className="hidden lg:flex items-center gap-2.5 lg:gap-3 xl:gap-3.5 text-xs font-medium text-slate-400 min-w-0 overflow-x-auto"
      >
        <button
          type="button"
          data-testid="nav-workspace-scan"
          aria-pressed={activeWorkspace === 'scan'}
          onClick={() => onWorkspaceChange('scan')}
          className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
            activeWorkspace === 'scan'
              ? 'border-[#D4A43A] text-slate-50 font-semibold'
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
          className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
            activeWorkspace === 'documents'
              ? 'border-[#D4A43A] text-[#F0CC73] font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-100'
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
          className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
            activeWorkspace === 'heritage'
              ? 'border-[#D4A43A] text-slate-50 font-semibold'
              : 'border-transparent text-slate-400 hover:text-slate-100'
          }`}
        >
          {t.navHeritageWorkspace}
        </button>

        <button
          type="button"
          data-testid="nav-workspace-deep"
          aria-pressed={activeWorkspace === 'deep_analysis'}
          onClick={() => onWorkspaceChange('deep_analysis')}
          className={`h-14 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
            activeWorkspace === 'deep_analysis'
              ? 'border-emerald-400 text-emerald-300 font-semibold'
              : 'border-transparent text-slate-400 hover:text-emerald-200'
          }`}
        >
          {lang === 'ar' ? 'التحليل المعمق' : 'Synthèse Profonde'}
        </button>
      </nav>

      {/* Zone 3: Precision Controls, Language Switcher & Sign Out */}
      <div className="flex items-center gap-1.5 shrink-0">
        {copernicusConnected && (
          <div
            data-testid="copernicus-api-badge"
            dir="ltr"
            title={copernicusDetail || 'Sentinel-2 L2A + Sentinel-1 RTC (Copernicus CDSE)'}
            className="hidden xl:inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-mono font-medium text-emerald-300 bg-emerald-950/50 border border-emerald-500/45 rounded-[2px] whitespace-nowrap shrink-0"
          >
            <span className="w-1.5 h-1.5 rounded-[1px] bg-emerald-400 shrink-0" aria-hidden="true" />
            <span className="hidden 2xl:inline">Copernicus API: Connected</span>
            <span className="2xl:hidden">Copernicus</span>
          </div>
        )}

        {activeWorkspace === 'scan' && hasResult && onToggleResults && (
          <button
            type="button"
            onClick={onToggleResults}
            className="hidden 2xl:inline-flex px-2 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 bg-[#05070B] border border-[#1E2A3D] hover:border-[#2F415E] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {resultsVisible ? t.navToggleResultsHide : t.navToggleResultsShow}
          </button>
        )}

        {onOpenFieldCompass && (
          <button
            type="button"
            data-testid="open-field-compass-btn"
            onClick={onOpenFieldCompass}
            title={lang === 'ar' ? 'الموجّه الميداني الحي (GPS + البوصلة)' : 'GPS & Boussole Terrain'}
            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-[#F0CC73] hover:text-white bg-[#141008] hover:bg-[#1E180B] border border-[#D4A43A]/45 rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">GPS</span>
          </button>
        )}

        {onOpenCloudArchive && (
          <button
            type="button"
            data-testid="open-cloud-archive-btn"
            onClick={onOpenCloudArchive}
            title={
              lang === 'ar'
                ? 'الأرشيف السحابي · KML/GPX/PDF · AWS Lambda'
                : 'Archive Cloud · KML/GPX/PDF · AWS Lambda'
            }
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-cyan-200 hover:text-white bg-[#0A1320] hover:bg-[#112035] border border-cyan-500/40 rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">{lang === 'ar' ? 'الأرشيف' : 'Cloud'}</span>
          </button>
        )}

        <PWAInstallButton lang={lang} onOpenInstallGuide={onOpenInstallGuide} />

        <button
          type="button"
          onClick={onOpenMethodology}
          title={t.navMethodology}
          aria-label={t.navMethodology}
          className="hidden md:inline-flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium text-slate-300 hover:text-slate-50 bg-[#05070B] border border-[#1E2A3D] hover:border-[#2F415E] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#D4A43A] shrink-0" aria-hidden="true" />
          <span className="hidden 2xl:inline">{t.navMethodology}</span>
        </button>

        <div
          role="group"
          aria-label="Language switcher"
          dir="ltr"
          className="flex items-center bg-[#05070B] border border-[#1E2A3D] rounded-sm p-0.5 shrink-0"
        >
          <button
            type="button"
            onClick={() => onLanguageChange('fr')}
            aria-pressed={lang === 'fr'}
            data-testid="lang-btn-fr"
            className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A43A] ${
              lang === 'fr'
                ? 'bg-[#D4A43A]/18 text-[#F0CC73] border border-[#D4A43A]/55'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="sm:hidden">FR</span>
            <span className="hidden sm:inline">Français</span>
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('ar')}
            aria-pressed={lang === 'ar'}
            data-testid="lang-btn-ar"
            className={`px-1.5 sm:px-2 py-1 text-[11px] sm:text-xs font-medium rounded-[2px] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#D4A43A] ${
              lang === 'ar'
                ? 'bg-[#D4A43A]/18 text-[#F0CC73] border border-[#D4A43A]/55'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <span className="sm:hidden">AR</span>
            <span className="hidden sm:inline">العربية</span>
          </button>
        </div>

        <button
          type="button"
          data-testid="logout-btn"
          onClick={onLogout}
          title={authUser?.email ? `${t.authSignOutBtn} (${authUser.email})` : t.authSignOutBtn}
          className="hidden sm:flex px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0D131E] hover:bg-rose-950/60 hover:text-rose-200 hover:border-rose-800/70 border border-[#1E2A3D] rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">{t.authSignOutBtn}</span>
        </button>
      </div>
    </header>
  );
};
