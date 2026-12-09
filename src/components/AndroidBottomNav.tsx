import React from 'react';
import {
  FileText,
  Grid2x2,
  Map as MapIcon,
  Radar,
  SlidersHorizontal,
} from 'lucide-react';
import type { Language } from '../types/geospatial';
import type { WorkspaceId } from './TopBar';

export type MobileSheetId = 'none' | 'controls' | 'results' | 'more';

interface AndroidBottomNavProps {
  lang: Language;
  activeWorkspace: WorkspaceId;
  mobileSheet: MobileSheetId;
  targetsCount: number;
  docCandidatesCount: number;
  hasAnalysisResult: boolean;
  onSelectMap: () => void;
  onOpenControls: () => void;
  onOpenResults: () => void;
  onSelectDocuments: () => void;
  onOpenMore: () => void;
}

export const AndroidBottomNav: React.FC<AndroidBottomNavProps> = ({
  lang,
  activeWorkspace,
  mobileSheet,
  targetsCount,
  docCandidatesCount,
  hasAnalysisResult,
  onSelectMap,
  onOpenControls,
  onOpenResults,
  onSelectDocuments,
  onOpenMore,
}) => {
  const isAr = lang === 'ar';

  const isMapActive = activeWorkspace === 'scan' && mobileSheet === 'none';
  const isControlsActive = activeWorkspace === 'scan' && mobileSheet === 'controls';
  const isResultsActive = activeWorkspace === 'scan' && mobileSheet === 'results';
  const isDocsActive = activeWorkspace === 'documents' && mobileSheet === 'none';
  const isMoreActive =
    mobileSheet === 'more' ||
    activeWorkspace === 'heritage' ||
    activeWorkspace === 'deep_analysis';

  const items: Array<{
    id: string;
    testId: string;
    label: string;
    active: boolean;
    badge?: number;
    badgeTone?: 'gold' | 'cyan';
    Icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
  }> = [
    {
      id: 'map',
      testId: 'android-nav-map',
      label: isAr ? 'الخريطة' : 'Carte',
      active: isMapActive,
      Icon: MapIcon,
      onClick: onSelectMap,
    },
    {
      id: 'controls',
      testId: 'android-nav-controls',
      label: isAr ? 'إعدادات' : 'Scan',
      active: isControlsActive,
      Icon: SlidersHorizontal,
      onClick: onOpenControls,
    },
    {
      id: 'results',
      testId: 'android-nav-results',
      label: isAr ? 'النتائج' : 'Cibles',
      active: isResultsActive,
      badge: hasAnalysisResult && targetsCount > 0 ? targetsCount : undefined,
      badgeTone: 'gold',
      Icon: Radar,
      onClick: onOpenResults,
    },
    {
      id: 'documents',
      testId: 'android-nav-documents',
      label: isAr ? 'الوثائق' : 'Textes',
      active: isDocsActive,
      badge: docCandidatesCount > 0 ? docCandidatesCount : undefined,
      badgeTone: 'cyan',
      Icon: FileText,
      onClick: onSelectDocuments,
    },
    {
      id: 'more',
      testId: 'android-nav-more',
      label: isAr ? 'المزيد' : 'Plus',
      active: isMoreActive,
      Icon: Grid2x2,
      onClick: onOpenMore,
    },
  ];

  return (
    <nav
      aria-label={isAr ? 'التنقل السفلي لتطبيق أندرويد' : 'Navigation mobile Android'}
      data-testid="android-bottom-nav"
      dir={isAr ? 'rtl' : 'ltr'}
      className="lg:hidden fixed inset-x-0 bottom-0 z-[1150] bg-[#070A10]/98 backdrop-blur-md border-t border-[#1E2A3D] pb-safe shadow-[0_-6px_24px_rgba(0,0,0,0.65)]"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map(({ id, testId, label, active, badge, badgeTone, Icon, onClick }) => (
          <button
            key={id}
            type="button"
            data-testid={testId}
            aria-pressed={active}
            onClick={onClick}
            className={`relative flex flex-col items-center justify-center gap-1 px-1 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A43A] ${
              active ? 'text-[#F0CC73]' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {/* Active Material indicator pill */}
            <span
              aria-hidden="true"
              className={`absolute top-0 inset-x-3 h-[2.5px] rounded-b-full transition-opacity ${
                active ? 'bg-[#D4A43A] opacity-100' : 'opacity-0'
              }`}
            />

            <span
              className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${
                active ? 'bg-[#D4A43A]/18' : 'bg-transparent'
              }`}
            >
              <Icon className="w-[19px] h-[19px] shrink-0" />
              {typeof badge === 'number' && badge > 0 && (
                <span
                  dir="ltr"
                  className={`absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9.5px] font-mono font-bold flex items-center justify-center tabular-nums ${
                    badgeTone === 'gold'
                      ? 'bg-[#D4A43A] text-[#05070B]'
                      : 'bg-cyan-400 text-[#05070B]'
                  }`}
                >
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
            </span>

            <span
              className={`text-[10.5px] leading-none truncate max-w-full ${
                active ? 'font-semibold text-[#F0CC73]' : 'font-medium'
              }`}
            >
              {label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
