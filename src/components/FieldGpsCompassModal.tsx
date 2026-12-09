import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Compass, Crosshair, Navigation, Radio, X } from 'lucide-react';
import type { AnalysisResult, Language } from '../types/geospatial';
import { computeGeodesicNavigation } from '../utils/fieldNavigation';

export interface FieldWaypointOption {
  id: string;
  label: string;
  lat: number;
  lon: number;
  kind: 'cache' | 'cavity' | 'custom';
  depthLabel?: string;
  goldScorePct?: number;
  silverScorePct?: number;
  xtremHint?: string;
}

interface FieldGpsCompassModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  analysisResult: AnalysisResult | null;
  initialTarget?: FieldWaypointOption | null;
}

export const FieldGpsCompassModal: React.FC<FieldGpsCompassModalProps> = ({
  isOpen,
  onClose,
  lang,
  analysisResult,
  initialTarget,
}) => {
  const isAr = lang === 'ar';

  const waypoints = useMemo<FieldWaypointOption[]>(() => {
    const list: FieldWaypointOption[] = [];
    if (initialTarget) list.push(initialTarget);
    if (analysisResult) {
      for (const t of analysisResult.caches.targets) {
        if (list.some((w) => w.id === t.id)) continue;
        list.push({
          id: t.id,
          label: `${t.id} · ${isAr ? t.precious_metals?.label_ar || t.subtype_ar : t.precious_metals?.label_fr || t.subtype_fr}`,
          lat: t.lat,
          lon: t.lon,
          kind: 'cache',
          depthLabel: t.morphology
            ? `${t.morphology.est_depth_min_m.toFixed(1)}–${t.morphology.est_depth_max_m.toFixed(1)}m`
            : '1.4–2.8m',
          goldScorePct: t.precious_metals?.gold_score_pct,
          silverScorePct: t.precious_metals?.silver_score_pct,
          xtremHint: isAr
            ? t.precious_metals?.xtrem_gold_silver_protocol_ar
            : t.precious_metals?.xtrem_gold_silver_protocol_fr,
        });
      }
      for (const c of analysisResult.cavities.targets) {
        if (list.some((w) => w.id === c.id)) continue;
        list.push({
          id: c.id,
          label: `${c.id} · ${isAr ? c.subtype_ar : c.subtype_fr}`,
          lat: c.lat,
          lon: c.lon,
          kind: 'cavity',
          depthLabel: c.morphology
            ? `${c.morphology.est_depth_min_m.toFixed(1)}–${c.morphology.est_depth_max_m.toFixed(1)}m`
            : '1.6–3.4m',
        });
      }
    }
    return list;
  }, [analysisResult, initialTarget, isAr]);

  const [selectedId, setSelectedId] = useState<string>('');
  const [gpsPos, setGpsPos] = useState<{ lat: number; lon: number; accuracyM: number } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [headingDeg, setHeadingDeg] = useState<number | null>(null);
  const [isTracking, setIsTracking] = useState(false);

  const activeTarget = useMemo(
    () => waypoints.find((w) => w.id === selectedId) ?? waypoints[0] ?? null,
    [waypoints, selectedId],
  );

  useEffect(() => {
    if (isOpen && initialTarget) {
      setSelectedId(initialTarget.id);
    }
  }, [isOpen, initialTarget]);

  useEffect(() => {
    if (!isOpen || !isTracking) return;

    let watchId: number | null = null;
    if ('geolocation' in navigator) {
      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setGpsPos({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            accuracyM: Math.round(pos.coords.accuracy * 10) / 10,
          });
          if (typeof pos.coords.heading === 'number' && Number.isFinite(pos.coords.heading)) {
            setHeadingDeg(Math.round(pos.coords.heading));
          }
          setGpsError(null);
        },
        (err) => {
          setGpsError(err.message);
        },
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 12000 },
      );
    } else {
      setGpsError(isAr ? 'جهازك لا يدعم GPS المباشر' : 'Géolocalisation non supportée');
    }

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        setHeadingDeg(Math.round(webkitHeading));
      } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
        setHeadingDeg(Math.round((360 - ev.alpha) % 360));
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);

    return () => {
      if (watchId !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchId);
      }
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [isOpen, isTracking, isAr]);

  const navVector = useMemo(() => {
    if (!activeTarget || !gpsPos) return null;
    return computeGeodesicNavigation(
      gpsPos.lat,
      gpsPos.lon,
      activeTarget.lat,
      activeTarget.lon,
      headingDeg,
    );
  }, [activeTarget, gpsPos, headingDeg]);

  if (!isOpen) return null;

  const handleSimulateNearby = () => {
    if (!activeTarget) return;
    // Place operator 14m South-West of target for compass calibration check
    setGpsPos({
      lat: Number((activeTarget.lat - 0.00009).toFixed(6)),
      lon: Number((activeTarget.lon - 0.0001).toFixed(6)),
      accuracyM: 1.8,
    });
    setHeadingDeg(20);
    setGpsError(null);
  };

  const arrowRot = navVector ? navVector.relativeTurnDeg : 0;

  return (
    <div
      data-testid="field-gps-compass-modal"
      className="fixed inset-0 z-[1260] bg-black/80 flex items-center justify-center p-4"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-md bg-[#070B12] border border-[#D4A43A]/55 rounded-sm shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-[#0C121D] border-b border-[#1E2A3D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#F0CC73]" />
            <div>
              <div className="text-xs font-bold text-[#F0CC73]">
                {isAr ? 'الموجّه الميداني الحي (GPS + البوصلة أوفلاين)' : 'Navigateur Terrain GPS & Boussole (Hors-Ligne)'}
              </div>
              <div className="text-[10px] text-slate-400">
                {isAr ? 'يعمل بدون أنترنت فوق الهدف بدقة المتر' : 'Guidage métrique sans réseau vers la cible'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {/* Target Selector */}
          {waypoints.length > 0 ? (
            <div className="space-y-1">
              <label className="text-[10.5px] text-slate-400 block">
                {isAr ? 'اختر الهدف للتوجيه المباشر:' : 'Cible de guidage :'}
              </label>
              <select
                value={activeTarget?.id ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full bg-[#0B1018] border border-[#24324A] text-slate-100 text-xs rounded-sm px-2.5 py-1.5"
              >
                {waypoints.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/40 p-2.5 rounded-sm">
              {isAr
                ? 'قم بتحليل منطقة أولاً أو افتح هدفاً من الأرشيف السحابي لتشغيل التوجيه الميداني.'
                : 'Lancez une analyse ou chargez un dossier archivé pour activer le guidage.'}
            </div>
          )}

          {/* Compass Dial */}
          {activeTarget && (
            <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 flex flex-col items-center gap-2">
              <div className="relative w-40 h-40">
                <svg viewBox="0 0 180 180" className="w-full h-full">
                  <circle cx="90" cy="90" r="80" fill="#070B12" stroke="#24324A" strokeWidth="2" />
                  <circle
                    cx="90"
                    cy="90"
                    r="64"
                    fill="none"
                    stroke={navVector?.arrivalZone === 'arrived_1m' ? '#34D399' : '#D4A43A'}
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                    opacity="0.7"
                  />
                  <text x="90" y="22" textAnchor="middle" fill="#F0CC73" fontSize="11" fontWeight="700">
                    N
                  </text>
                  <text x="90" y="166" textAnchor="middle" fill="#64748B" fontSize="10">
                    S
                  </text>
                  <text x="160" y="94" textAnchor="middle" fill="#64748B" fontSize="10">
                    E
                  </text>
                  <text x="20" y="94" textAnchor="middle" fill="#64748B" fontSize="10">
                    W
                  </text>
                  {/* Directional Arrow */}
                  <g transform={`rotate(${arrowRot} 90 90)`}>
                    <polygon
                      points="90,26 102,96 90,84 78,96"
                      fill={navVector?.arrivalZone === 'arrived_1m' ? '#34D399' : '#F5C451'}
                    />
                    <polygon points="90,146 98,96 90,104 82,96" fill="#334155" />
                  </g>
                  <circle cx="90" cy="90" r="6" fill="#0B1018" stroke="#F8FAFC" strokeWidth="2" />
                </svg>
              </div>

              {navVector ? (
                <div className="w-full text-center space-y-1">
                  <div
                    dir="ltr"
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      navVector.arrivalZone === 'arrived_1m'
                        ? 'text-emerald-300'
                        : navVector.arrivalZone === 'close'
                          ? 'text-[#F0CC73]'
                          : 'text-cyan-300'
                    }`}
                  >
                    {navVector.distanceM >= 1000
                      ? `${(navVector.distanceM / 1000).toFixed(2)} km`
                      : `${navVector.distanceM.toFixed(1)} m`}
                  </div>
                  <div className="text-xs text-slate-200 flex items-center justify-center gap-2">
                    <span>
                      {isAr ? navVector.cardinalAr : navVector.cardinalFr} ({navVector.bearingDeg}°)
                    </span>
                    <span className="text-slate-500">·</span>
                    <span dir="ltr" className="font-mono text-[11px] text-slate-400">
                      GPS ±{gpsPos?.accuracyM ?? 0}m
                    </span>
                  </div>
                  {navVector.arrivalZone === 'arrived_1m' && (
                    <div className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-400/50 rounded-sm">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isAr ? 'وصلت لمركز الهدف (1م²) — ابدأ فحص XP Xtrem Hunter' : 'Sur la cible (1m²) — Lancer XP Xtrem Hunter'}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-[11px] text-slate-400 text-center">
                  {isAr
                    ? 'اضغط «تفعيل GPS الحي» لبدء التوجيه المباشر نحو الإحداثية.'
                    : 'Activez le GPS en direct pour démarrer le guidage.'}
                </div>
              )}

              <div className="w-full pt-2 border-t border-[#162032] grid grid-cols-2 gap-2 text-[10px] font-mono" dir="ltr">
                <div className="bg-[#0B1018] px-2 py-1 rounded-[2px] text-slate-300">
                  GPS: {activeTarget.lat.toFixed(6)}, {activeTarget.lon.toFixed(6)}
                </div>
                <div className="bg-[#0B1018] px-2 py-1 rounded-[2px] text-[#F0CC73] text-right">
                  {activeTarget.depthLabel || '1.5–3.0m'}
                  {typeof activeTarget.goldScorePct === 'number'
                    ? ` · Au ${activeTarget.goldScorePct}%`
                    : ''}
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="start-live-gps-btn"
              onClick={() => setIsTracking((prev) => !prev)}
              disabled={!activeTarget}
              className={`py-2 px-3 text-xs font-semibold rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 ${
                isTracking
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B]'
              }`}
            >
              {isTracking ? <Radio className="w-3.5 h-3.5 animate-pulse" /> : <Navigation className="w-3.5 h-3.5" />}
              <span>
                {isTracking
                  ? isAr
                    ? 'GPS نشط (إيقاف)'
                    : 'GPS Actif (Stop)'
                  : isAr
                    ? 'تفعيل GPS الحي'
                    : 'Activer GPS Live'}
              </span>
            </button>

            <button
              type="button"
              data-testid="simulate-gps-calibration-btn"
              onClick={handleSimulateNearby}
              disabled={!activeTarget}
              className="py-2 px-3 text-xs font-medium bg-[#121A28] hover:bg-[#1A263A] text-slate-100 border border-[#2B3C56] rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Crosshair className="w-3.5 h-3.5 text-cyan-300" />
              <span>{isAr ? 'معايرة البوصلة (14م)' : 'Test Boussole (14m)'}</span>
            </button>
          </div>

          {gpsError && (
            <div className="text-[10.5px] text-amber-300 bg-amber-950/30 border border-amber-500/40 rounded-sm p-2">
              {gpsError}
            </div>
          )}

          {activeTarget?.xtremHint && (
            <div className="text-[10.5px] text-slate-300 bg-[#0B1018] border border-[#1E2A3D] rounded-sm p-2 leading-relaxed">
              <span className="text-[#F0CC73] font-semibold">
                {isAr ? 'ضبط XP Xtrem Hunter: ' : 'XP Xtrem Hunter : '}
              </span>
              {activeTarget.xtremHint}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
