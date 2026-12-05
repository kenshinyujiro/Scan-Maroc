import React from 'react';
import { X } from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import type { Language } from '../types/geospatial';

interface MethodologyModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
}

export const MethodologyModal: React.FC<MethodologyModalProps> = ({
  open,
  onClose,
  lang,
}) => {
  if (!open) return null;
  const t = TRANSLATIONS[lang];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="methodology-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-xl bg-[#0B0F17] border border-slate-800 rounded-lg overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <h2 id="methodology-title" className="text-base font-semibold text-slate-100">
            {t.methodologyTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeLabel}
            className="p-1 text-slate-400 hover:text-slate-100 rounded transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs text-slate-300 leading-relaxed max-h-[75vh] overflow-y-auto">
          {lang === 'ar' ? (
            <>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-1">
                  دمج 4 مستشعرات في المسح المزدوج
                </h3>
                <p>
                  يقوم المحرك في <span className="font-mono text-slate-200">المرحلة 1 (Pass 1)</span>{' '}
                  بجلب نطاقات <span className="font-mono text-slate-200">Sentinel-2 L2A (B03, B04, B08, B11, B12, SCL)</span>{' '}
                  ونموذج الارتفاع الرقمي Terrarium DEM، ثم استخلاص رادار{' '}
                  <span className="font-mono text-slate-200">PALSAR L-Band</span>، المشتقات الجيوفيزيائية،
                  والبصمة الحرارية <span className="font-mono text-slate-200">LST</span> مع استبعاد السحب،
                  المياه، المنحدرات الحادة (&gt;28°) والضوضاء المعزولة.
                </p>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-1">
                  التحقق المتقاطع وفصل المسارين (Pass 2)
                </h3>
                <p>
                  في <span className="font-mono text-slate-200">المرحلة 2 (Pass 2)</span> يتم التحقق
                  من استقرار الشذوذات عبر مقارنة مشهد زمني ثانٍ وتطبيق عتبة Z-Score حسب وضع الدقة
                  لفصل قسمين لا يختلطان أبداً :{' '}
                  <span className="text-amber-300 font-semibold">الفراغات والمطامير والجالات والتوفريات (C-*)</span>{' '}
                  مع نموذج 3D تفاعلي، و{' '}
                  <span className="text-cyan-300 font-semibold">الكنوز والدفائن المحتملة المعزولة عن التعدين (T-*)</span>{' '}
                  مع التحليل التاريخي والسياقي.
                </p>
              </div>
              <div className="border-t border-slate-800 pt-3 text-slate-400">
                تظل كل المخرجات مؤشرات استشعار عن بُعد بدقة 10-20 م لتوجيه المعاينة الميدانية والرادار الأرضي (GPR).
              </div>
            </>
          ) : (
            <>
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-1">
                  Fusion 4 Capteurs & Filtrage Pass 1
                </h3>
                <p>
                  En <span className="font-mono text-slate-200">Pass 1</span>, le moteur streame les bandes{' '}
                  <span className="font-mono text-slate-200">Sentinel-2 L2A (B03, B04, B08, B11, B12, SCL)</span>{' '}
                  et le modèle numérique de terrain Terrarium DEM pour calculer les indices spectraux,
                  la rétrodiffusion <span className="font-mono text-slate-200">PALSAR L-Band</span>,
                  les dérivées géophysiques (courbure, linéaments) et l’inertie thermique{' '}
                  <span className="font-mono text-slate-200">LST</span>, tout en filtrant nuages, ombres,
                  eau, pentes &gt;28° et bruit isolé.
                </p>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-400 mb-1">
                  Consensus Multi-Temporel & Séparation Stricte (Pass 2)
                </h3>
                <p>
                  En <span className="font-mono text-slate-200">Pass 2</span>, les candidats sont recoupés
                  entre les 4 capteurs et une seconde date Sentinel-2 pour séparer strictement :{' '}
                  <span className="text-amber-300 font-semibold">Cavités, Matmouras, Galeries & Excavations (C-*)</span>{' '}
                  avec modèle 3D interactif, et{' '}
                  <span className="text-cyan-300 font-semibold">Caches & Dépôts Enfouis hors mines (T-*)</span>{' '}
                  avec analyse historique et contextuelle.
                </p>
              </div>
              <div className="border-t border-slate-800 pt-3 text-slate-400">
                Ces détections constituent des indicateurs de surface/subsurface (10–20 m) destinés à
                orienter la vérification géophysique au sol (GPR, résistivité).
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
