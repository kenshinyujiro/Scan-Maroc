import React, { useEffect } from 'react';
import {
  BookOpen,
  Compass,
  Database,
  Download,
  LogOut,
  ScrollText,
  Sparkles,
  X,
} from 'lucide-react';
import type { AuthUser } from '../services/apiClient';
import type { Language } from '../types/geospatial';
import type { WorkspaceId } from './TopBar';

interface AndroidBottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  lang: Language;
  testId?: string;
  children: React.ReactNode;
}

export const AndroidBottomSheet: React.FC<AndroidBottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  lang,
  testId,
  children,
}) => {
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid={testId}
      dir={isAr ? 'rtl' : 'ltr'}
      className="lg:hidden fixed inset-0 z-[1220] flex flex-col justify-end bg-black/70 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-xl mx-auto max-h-[86dvh] bg-[#0A0E15] border-t sm:border-x border-[#D4A43A]/50 rounded-t-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle & sticky sheet header */}
        <div className="shrink-0 bg-[#070A10] border-b border-[#1A2333] px-4 pt-2.5 pb-3">
          <div className="flex justify-center mb-2">
            <span className="w-10 h-1 rounded-full bg-slate-600/80" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-100 truncate">{title}</h2>
              {subtitle && (
                <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>
              )}
            </div>
            <button
              type="button"
              data-testid={testId ? `${testId}-close` : 'android-sheet-close'}
              onClick={onClose}
              aria-label={isAr ? 'إغلاق' : 'Fermer'}
              className="p-1.5 rounded-full bg-[#131A26] hover:bg-[#1E2A3D] text-slate-300 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Sheet Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain pb-safe">
          {children}
        </div>
      </div>
    </div>
  );
};

interface AndroidMoreToolsSheetProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  activeWorkspace: WorkspaceId;
  onLanguageChange: (lang: Language) => void;
  onSelectWorkspace: (ws: WorkspaceId) => void;
  onOpenFieldCompass: () => void;
  onOpenCloudArchive: () => void;
  onOpenMethodology: () => void;
  onOpenInstallAndroid: () => void;
  isAppInstalled: boolean;
  authUser: AuthUser | null;
  onLogout: () => void;
}

export const AndroidMoreToolsSheet: React.FC<AndroidMoreToolsSheetProps> = ({
  open,
  onClose,
  lang,
  activeWorkspace,
  onLanguageChange,
  onSelectWorkspace,
  onOpenFieldCompass,
  onOpenCloudArchive,
  onOpenMethodology,
  onOpenInstallAndroid,
  isAppInstalled,
  authUser,
  onLogout,
}) => {
  const isAr = lang === 'ar';

  return (
    <AndroidBottomSheet
      open={open}
      onClose={onClose}
      lang={lang}
      testId="android-more-sheet"
      title={isAr ? 'أدوات الميدان والمنصة' : 'Outils & Modules Terrain'}
      subtitle={
        authUser?.email
          ? authUser.email
          : isAr
            ? 'جميع أدوات التحليل متوفرة على هاتفك'
            : 'Tous les modules AtlasSat sur votre téléphone'
      }
    >
      <div className="p-4 space-y-4 pb-8">
        {/* Primary Workspaces & Field Tools Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="android-more-deep-btn"
            onClick={() => {
              onSelectWorkspace('deep_analysis');
              onClose();
            }}
            className={`p-3 rounded-xl border text-start flex flex-col gap-2 cursor-pointer transition-colors ${
              activeWorkspace === 'deep_analysis'
                ? 'bg-emerald-950/50 border-emerald-500/60 text-emerald-200'
                : 'bg-[#0E141F] border-[#1E2A3D] text-slate-200 hover:border-emerald-500/40'
            }`}
          >
            <Sparkles className="w-5 h-5 text-emerald-400" />
            <div>
              <div className="text-xs font-semibold">
                {isAr ? 'التحليل المعمق' : 'Synthèse Profonde'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {isAr ? 'تقاطع الذكاء والأقمار' : 'Multi-IA & convergence'}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="android-more-heritage-btn"
            onClick={() => {
              onSelectWorkspace('heritage');
              onClose();
            }}
            className={`p-3 rounded-xl border text-start flex flex-col gap-2 cursor-pointer transition-colors ${
              activeWorkspace === 'heritage'
                ? 'bg-[#1A1408] border-[#D4A43A]/65 text-[#F0CC73]'
                : 'bg-[#0E141F] border-[#1E2A3D] text-slate-200 hover:border-[#D4A43A]/40'
            }`}
          >
            <ScrollText className="w-5 h-5 text-[#F0CC73]" />
            <div>
              <div className="text-xs font-semibold">
                {isAr ? 'الدراسات التراثية' : 'Études Patrimoniales'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {isAr ? 'الجفر والأوفاق والتراث' : 'Archives & protocoles'}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="android-more-compass-btn"
            onClick={() => {
              onClose();
              onOpenFieldCompass();
            }}
            className="p-3 rounded-xl border bg-[#121009] border-[#D4A43A]/45 text-slate-100 hover:bg-[#1B160B] text-start flex flex-col gap-2 cursor-pointer transition-colors"
          >
            <Compass className="w-5 h-5 text-[#F0CC73]" />
            <div>
              <div className="text-xs font-semibold">
                {isAr ? 'البوصلة الميدانية GPS' : 'GPS & Boussole Live'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {isAr ? 'توجيه مباشر نحو الهدف' : 'Guidage terrain au mètre'}
              </div>
            </div>
          </button>

          <button
            type="button"
            data-testid="android-more-cloud-btn"
            onClick={() => {
              onClose();
              onOpenCloudArchive();
            }}
            className="p-3 rounded-xl border bg-[#0A1320] border-cyan-500/40 text-slate-100 hover:bg-[#112035] text-start flex flex-col gap-2 cursor-pointer transition-colors"
          >
            <Database className="w-5 h-5 text-cyan-300" />
            <div>
              <div className="text-xs font-semibold">
                {isAr ? 'الأرشيف السحابي' : 'Archive Cloud'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {isAr ? 'حفظ KML / GPX / PDF' : 'Sauvegarde KML/GPX/PDF'}
              </div>
            </div>
          </button>
        </div>

        {/* Install Android App Highlight Card */}
        {!isAppInstalled && (
          <button
            type="button"
            data-testid="android-more-install-btn"
            onClick={() => {
              onClose();
              onOpenInstallAndroid();
            }}
            className="w-full p-3.5 rounded-xl bg-gradient-to-r from-[#1A1408] to-[#0E1726] border border-[#D4A43A]/60 flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 text-start min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#D4A43A]/20 border border-[#D4A43A]/50 flex items-center justify-center shrink-0">
                <Download className="w-4 h-4 text-[#F0CC73]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F0CC73]">
                  {isAr ? 'تثبيت كتطبيق أندرويد على الهاتف' : 'Installer l’application sur Android'}
                </div>
                <div className="text-[10.5px] text-slate-300 truncate">
                  {isAr
                    ? 'شاشة كاملة + خرائط أوفلاين + أيقونة في الهاتف'
                    : 'Plein écran, icône Android & cartes hors-ligne'}
                </div>
              </div>
            </div>
            <span className="px-2.5 py-1 text-[10.5px] font-semibold bg-[#D4A43A] text-[#05070B] rounded-md shrink-0">
              {isAr ? 'تثبيت' : 'Installer'}
            </span>
          </button>
        )}

        {/* Language, Methodology & Sign Out */}
        <div className="space-y-2 pt-1 border-t border-[#1A2333]">
          <div className="flex items-center justify-between gap-2 px-1 py-1">
            <span className="text-xs text-slate-400">
              {isAr ? 'لغة التطبيق' : 'Langue de l’application'}
            </span>
            <div dir="ltr" className="flex items-center bg-[#05070B] border border-[#1E2A3D] rounded-md p-0.5">
              <button
                type="button"
                onClick={() => onLanguageChange('fr')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                  lang === 'fr'
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Français
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('ar')}
                className={`px-3 py-1 text-xs font-medium rounded cursor-pointer ${
                  lang === 'ar'
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                العربية
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenMethodology();
              }}
              className="py-2.5 px-3 rounded-lg bg-[#0E141F] border border-[#1E2A3D] text-xs font-medium text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#D4A43A]" />
              <span>{isAr ? 'المنهجية العلمية' : 'Méthodologie'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="py-2.5 px-3 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs font-medium text-rose-200 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{isAr ? 'تسجيل الخروج' : 'Déconnexion'}</span>
            </button>
          </div>
        </div>
      </div>
    </AndroidBottomSheet>
  );
};
