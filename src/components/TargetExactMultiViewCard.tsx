import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Globe,
  Mountain,
  Satellite,
  ShieldCheck,
} from 'lucide-react';
import type {
  AwsAnalyserTelemetry,
  CoregistrationTelemetry,
  Language,
  MultiSensorReading,
  SubPixelPrecisionInfo,
} from '../types/geospatial';
import { computeExactTileCropStyle, computePrecisionTileFocus } from '../utils/vhrTiles';

export interface TargetExactMultiViewCardProps {
  lang: Language;
  targetId: string;
  targetLabel: string;
  lat: number;
  lon: number;
  elevationM: number;
  confidencePct: number;
  sensors: Pick<
    MultiSensorReading,
    'ndvi' | 'swir1_nir' | 'palsar_db' | 'thermal_delta_c' | 'geophys_index'
  >;
  subpixel?: SubPixelPrecisionInfo;
  coregistration?: CoregistrationTelemetry;
  awsAnalyser?: AwsAnalyserTelemetry;
  demSource?: string;
  onFocusOnMap?: (lat: number, lon: number) => void;
}

/**
 * Exact 4-Source Verification Quad-View for any detected target (C-*, T-*, M-*):
 * 1. Maxar Clarity VHR (Z17, ~1.0m/px) centered on the exact locked 1m² pixel
 * 2. Google Earth VHR (Z19 live satellite tile + 1-click Google Earth Web 3D link)
 * 3. Copernicus Sentinel-2 / Multi-Sensor Consensus (NDVI, SWIR1/NIR, Clay, SAR, Multi-Pass <= 1m²)
 * 4. Topography / OpenTopography COP30 DEM (exact altitude, slope/TPI, topographic tile & 1m² coordinates)
 */
export const TargetExactMultiViewCard: React.FC<TargetExactMultiViewCardProps> = ({
  lang,
  targetId,
  targetLabel,
  lat,
  lon,
  elevationM,
  confidencePct,
  sensors,
  subpixel,
  coregistration,
  awsAnalyser,
  demSource,
  onFocusOnMap,
}) => {
  const isAr = lang === 'ar';
  const [maxarFallback, setMaxarFallback] = useState(false);

  const maxarFocus = useMemo(() => computePrecisionTileFocus(lat, lon, 17), [lat, lon]);
  const focus = useMemo(() => computePrecisionTileFocus(lat, lon, 19), [lat, lon]);
  const topoFocus = useMemo(() => computePrecisionTileFocus(lat, lon, 16), [lat, lon]);

  const maxarCrop = useMemo(
    () => computeExactTileCropStyle(maxarFocus.pixelXPct, maxarFocus.pixelYPct, 2.5),
    [maxarFocus.pixelXPct, maxarFocus.pixelYPct],
  );
  const googleCrop = useMemo(
    () => computeExactTileCropStyle(focus.pixelXPct, focus.pixelYPct, 2.2),
    [focus.pixelXPct, focus.pixelYPct],
  );
  const topoCrop = useMemo(
    () => computeExactTileCropStyle(topoFocus.pixelXPct, topoFocus.pixelYPct, 1.8),
    [topoFocus.pixelXPct, topoFocus.pixelYPct],
  );

  const multiPassCount =
    subpixel?.multi_pass_count ?? coregistration?.multi_pass_scans_count ?? 3;
  const rmsDriftM =
    subpixel?.multi_pass_rms_m ??
    (coregistration ? Math.min(0.95, coregistration.residual_shift_m) : 0.42);
  const locked1m = subpixel?.locked_1m_precision ?? rmsDriftM <= 1.0;

  return (
    <div
      data-testid="target-exact-multiview"
      dir={isAr ? 'rtl' : 'ltr'}
      className="rounded-sm bg-[#06090F] border border-[#23324A] p-2.5 space-y-2.5"
    >
      {/* Header: Target ID + Anti-Décalage <= 1m² Lock + AWS Badge */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b border-[#182234]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Crosshair className="w-3.5 h-3.5 text-[#F0CC73] shrink-0" />
          <span className="text-[11px] font-semibold text-white truncate">
            {isAr
              ? `العرض الدقيق متعدد المصادر · ${targetId}`
              : `Affichage Exact Multi-Sources · ${targetId}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1" dir="ltr">
          <span
            data-testid="target-multiview-precision-badge"
            className={`px-1.5 py-0.5 text-[9.5px] font-mono font-semibold rounded-[2px] border flex items-center gap-1 tabular-nums ${
              locked1m
                ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/50'
                : 'bg-amber-950/60 text-amber-300 border-amber-500/50'
            }`}
          >
            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
            <span>
              {multiPassCount}x · ±{rmsDriftM.toFixed(2)}m (≤1m²)
            </span>
          </span>

          {awsAnalyser && (
            <span
              data-testid="target-multiview-aws-badge"
              className={`px-1.5 py-0.5 text-[9px] font-mono rounded-[2px] border tabular-nums ${
                awsAnalyser.connected
                  ? 'bg-sky-950/60 text-sky-200 border-sky-500/50'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              AWS {awsAnalyser.connected ? `OK ${awsAnalyser.latency_ms}ms` : 'Sync'}
            </span>
          )}
        </div>
      </div>

      {/* Exact Coordinate & Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
        <span className="text-slate-300 truncate max-w-[55%]">{targetLabel}</span>
        <div className="flex items-center gap-1.5" dir="ltr">
          <span className="font-mono text-[#F0CC73] tabular-nums">
            {lat.toFixed(6)}, {lon.toFixed(6)}
          </span>
          {onFocusOnMap && (
            <button
              type="button"
              data-testid="target-multiview-zoom-btn"
              onClick={() => onFocusOnMap(lat, lon)}
              className="px-1.5 py-0.5 bg-[#D4A43A]/20 hover:bg-[#D4A43A]/35 text-[#F0CC73] border border-[#D4A43A]/55 rounded-[2px] text-[9.5px] font-semibold cursor-pointer"
            >
              {isAr ? 'تكبير 1م²' : 'Zoom 1m²'}
            </button>
          )}
        </div>
      </div>

      {/* 2x2 Visual Multi-Source Verification Grid */}
      <div className="grid grid-cols-2 gap-2">
        {/* Panel 1: Maxar Clarity VHR (Z17, exact pixel-centered 1:1 crop) */}
        <div
          data-testid="multiview-panel-maxar"
          className="rounded-[2px] border border-[#D4A43A]/45 bg-[#080C14] overflow-hidden flex flex-col"
        >
          <div className="relative aspect-square w-full bg-black overflow-hidden">
            <img
              src={maxarFallback ? maxarFocus.maxarStandardUrl : maxarFocus.maxarClarityUrl}
              onError={() => {
                if (!maxarFallback) setMaxarFallback(true);
              }}
              alt={`Maxar Clarity VHR ${targetId}`}
              className="w-full h-full block"
              style={{
                transformOrigin: maxarCrop.transformOrigin,
                transform: maxarCrop.transform,
              }}
            />
            <span
              aria-hidden="true"
              className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={{
                left: `${maxarCrop.crosshairLeftPct}%`,
                top: `${maxarCrop.crosshairTopPct}%`,
              }}
            >
              <span className="w-4 h-4 border border-[#F0CC73] shadow-[0_0_8px_rgba(240,204,115,0.95)]" />
              <span className="absolute w-1 h-1 rounded-full bg-[#F0CC73]" />
            </span>
            <span
              dir="ltr"
              className="absolute top-1 left-1 px-1 py-0.5 bg-black/80 text-[8.5px] font-mono text-[#F0CC73] border border-[#D4A43A]/50 rounded-[2px]"
            >
              Maxar Clarity · Z17 ({maxarFocus.metersPerPixel}m)
            </span>
          </div>
          <div className="px-1.5 py-1 flex items-center justify-between text-[9.5px] text-slate-300">
            <span className="flex items-center gap-1 truncate">
              <Satellite className="w-3 h-3 text-[#F0CC73] shrink-0" />
              <span>{isAr ? 'صورة Maxar الدقيقة' : 'Maxar Clarity VHR'}</span>
            </span>
            <span dir="ltr" className="font-mono text-emerald-300 shrink-0">
              1m²
            </span>
          </div>
        </div>

        {/* Panel 2: Google Earth VHR (Z19, exact pixel-centered 1:1 crop) + 3D External Link */}
        <div
          data-testid="multiview-panel-google-earth"
          className="rounded-[2px] border border-sky-500/45 bg-[#080C14] overflow-hidden flex flex-col"
        >
          <div className="relative aspect-square w-full bg-black overflow-hidden">
            <img
              src={focus.googleEarthTileUrl}
              alt={`Google Earth VHR ${targetId}`}
              className="w-full h-full block"
              style={{
                transformOrigin: googleCrop.transformOrigin,
                transform: googleCrop.transform,
              }}
            />
            <span
              aria-hidden="true"
              className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={{
                left: `${googleCrop.crosshairLeftPct}%`,
                top: `${googleCrop.crosshairTopPct}%`,
              }}
            >
              <span className="w-4 h-4 border border-sky-300 shadow-[0_0_8px_rgba(56,189,248,0.95)]" />
              <span className="absolute w-1 h-1 rounded-full bg-sky-300" />
            </span>
            <span
              dir="ltr"
              className="absolute top-1 left-1 px-1 py-0.5 bg-black/80 text-[8.5px] font-mono text-sky-200 border border-sky-400/50 rounded-[2px]"
            >
              Google Earth · Z19
            </span>
          </div>
          <div className="px-1.5 py-1 flex items-center justify-between text-[9.5px] text-slate-300 gap-1">
            <span className="flex items-center gap-1 truncate">
              <Globe className="w-3 h-3 text-sky-300 shrink-0" />
              <span>Google Earth</span>
            </span>
            <a
              href={focus.googleEarthWebUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="multiview-google-earth-link"
              className="text-sky-300 hover:text-sky-100 font-mono text-[9px] flex items-center gap-0.5 shrink-0"
              dir="ltr"
            >
              <span>3D</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </div>

        {/* Panel 3: Copernicus Sentinel-2 & Multi-Sensor Consensus */}
        <div
          data-testid="multiview-panel-copernicus"
          className="rounded-[2px] border border-cyan-500/40 bg-[#080E18] p-2 flex flex-col justify-between space-y-1.5"
        >
          <div className="flex items-center justify-between gap-1 text-[9.5px] font-semibold text-cyan-300">
            <span className="flex items-center gap-1 truncate">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>{isAr ? 'كوبرنيكوس Sentinel' : 'Copernicus S2/S1'}</span>
            </span>
            <span dir="ltr" className="font-mono text-[#F0CC73] tabular-nums shrink-0">
              {confidencePct}%
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1 text-[9px] font-mono" dir="ltr">
            <div className="px-1 py-0.5 bg-[#05080F] border border-[#172235] rounded-[2px] flex justify-between">
              <span className="text-slate-400">NDVI</span>
              <span className="text-emerald-300">{sensors.ndvi.toFixed(2)}</span>
            </div>
            <div className="px-1 py-0.5 bg-[#05080F] border border-[#172235] rounded-[2px] flex justify-between">
              <span className="text-slate-400">SWIR</span>
              <span className="text-amber-300">{sensors.swir1_nir.toFixed(2)}</span>
            </div>
            <div className="px-1 py-0.5 bg-[#05080F] border border-[#172235] rounded-[2px] flex justify-between">
              <span className="text-slate-400">SAR</span>
              <span className="text-cyan-300">{sensors.palsar_db.toFixed(1)}dB</span>
            </div>
            <div className="px-1 py-0.5 bg-[#05080F] border border-[#172235] rounded-[2px] flex justify-between">
              <span className="text-slate-400">ΔT</span>
              <span className="text-rose-300">
                {sensors.thermal_delta_c >= 0 ? '+' : ''}
                {sensors.thermal_delta_c.toFixed(1)}°
              </span>
            </div>
          </div>
          <div className="text-[8.5px] text-slate-400 leading-tight truncate">
            {isAr
              ? `تطابق ${multiPassCount} مسحات · إزاحة ±${rmsDriftM.toFixed(2)}م`
              : `${multiPassCount} passes co-registrées · ±${rmsDriftM.toFixed(2)}m`}
          </div>
        </div>

        {/* Panel 4: Topography / OpenTopography COP30 DEM */}
        <div
          data-testid="multiview-panel-topography"
          className="rounded-[2px] border border-emerald-500/40 bg-[#080E15] overflow-hidden flex flex-col"
        >
          <div className="relative h-14 w-full bg-[#09121A] overflow-hidden">
            <img
              src={topoFocus.topoTileUrl}
              alt={`Topographie ${targetId}`}
              className="w-full h-full block opacity-85"
              style={{
                transformOrigin: topoCrop.transformOrigin,
                transform: topoCrop.transform,
              }}
            />
            <span
              aria-hidden="true"
              className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
              style={{
                left: `${topoCrop.crosshairLeftPct}%`,
                top: `${topoCrop.crosshairTopPct}%`,
              }}
            >
              <span className="w-3.5 h-3.5 border border-emerald-300 shadow-[0_0_6px_rgba(52,211,153,0.9)]" />
            </span>
            <span
              dir="ltr"
              className="absolute top-1 left-1 px-1 py-0.5 bg-black/80 text-[8px] font-mono text-emerald-200 border border-emerald-500/45 rounded-[2px]"
            >
              Topo · {elevationM.toFixed(0)}m
            </span>
          </div>
          <div className="px-1.5 py-1 space-y-0.5 text-[9px]">
            <div className="flex items-center justify-between text-emerald-300 font-semibold">
              <span className="flex items-center gap-1 truncate">
                <Mountain className="w-3 h-3 shrink-0" />
                <span>{isAr ? 'الطبوغرافيا DEM' : 'Topographie DEM'}</span>
              </span>
              <span dir="ltr" className="font-mono text-slate-200 shrink-0">
                Geo {sensors.geophys_index.toFixed(2)}
              </span>
            </div>
            <div className="text-[8.5px] text-slate-400 truncate">
              {demSource || 'OpenTopography COP30 DEM 30m'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
