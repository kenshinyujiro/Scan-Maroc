import React, { useMemo, useState } from 'react';
import { Check, Compass, Copy, Crosshair, Download, Grid3X3, LocateFixed, Navigation } from 'lucide-react';
import type { Language } from '../types/geospatial';
import { triggerFileDownload } from '../services/exportService';
import {
  buildStakeoutCsv,
  computeLandmarkOffset,
  type StakeoutCell,
  type StakeoutGridModel,
} from '../utils/submeterPrecision';

interface StakeoutGridPanelProps {
  lang: Language;
  grid: StakeoutGridModel;
  selectedCellId: string;
  onSelectCell: (cell: StakeoutCell) => void;
  showOnMap: boolean;
  onToggleShowOnMap: () => void;
  onFlyToCell: (lat: number, lon: number) => void;
}

function cellHeatColor(intensity: number, isPeak: boolean, isSelected: boolean): string {
  if (isSelected) return 'rgba(34, 211, 238, 0.85)';
  if (isPeak) return 'rgba(212, 164, 58, 0.9)';
  if (intensity >= 0.78) return 'rgba(245, 158, 11, 0.72)';
  if (intensity >= 0.55) return 'rgba(14, 165, 233, 0.52)';
  if (intensity >= 0.3) return 'rgba(15, 118, 110, 0.38)';
  return 'rgba(15, 23, 42, 0.78)';
}

export const StakeoutGridPanel: React.FC<StakeoutGridPanelProps> = ({
  lang,
  grid,
  selectedCellId,
  onSelectCell,
  showOnMap,
  onToggleShowOnMap,
  onFlyToCell,
}) => {
  const isAr = lang === 'ar';
  const [copied, setCopied] = useState(false);

  // Default landmark offset ~12m South-West so operator immediately sees a working tape-measure vector
  const [landmarkInput, setLandmarkInput] = useState<string>(
    `${(grid.centerLat - 0.000108).toFixed(6)}, ${(grid.centerLon - 0.000095).toFixed(6)}`,
  );
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const selectedCell = useMemo(
    () => grid.cells.find((c) => c.id === selectedCellId) ?? grid.cells.find((c) => c.isPeak) ?? grid.cells[0],
    [grid, selectedCellId],
  );

  const parsedLandmark = useMemo<[number, number] | null>(() => {
    const parts = landmarkInput
      .trim()
      .split(/[,\s;]+/)
      .map(Number);
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      if (Math.abs(parts[0]) <= 90 && Math.abs(parts[1]) <= 180) {
        return [parts[0], parts[1]];
      }
    }
    return null;
  }, [landmarkInput]);

  const landmarkOffset = useMemo(() => {
    if (!parsedLandmark || !selectedCell) return null;
    return computeLandmarkOffset(
      parsedLandmark[0],
      parsedLandmark[1],
      selectedCell.lat,
      selectedCell.lon,
    );
  }, [parsedLandmark, selectedCell]);

  const handleCopyCellCoords = async () => {
    if (!selectedCell) return;
    try {
      await navigator.clipboard.writeText(
        `${selectedCell.lat.toFixed(7)}, ${selectedCell.lon.toFixed(7)}`,
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted sandbox
    }
  };

  const handleUseDeviceGps = () => {
    if (!navigator.geolocation) {
      setGeoStatus(isAr ? 'متصفحك لا يدعم GPS المباشر' : 'Géolocalisation non disponible.');
      return;
    }
    setGeoStatus(isAr ? 'جاري التقاط موقع GPS...' : 'Acquisition GPS...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLandmarkInput(
          `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`,
        );
        setGeoStatus(
          isAr
            ? `تم الالتقاط (±${Math.round(pos.coords.accuracy)} م)`
            : `Fix acquis (±${Math.round(pos.coords.accuracy)} m)`,
        );
      },
      () => {
        setGeoStatus(
          isAr
            ? 'تعذر قراءة GPS — أدخل إحداثية علامة ثابتة يدوياً'
            : 'GPS indisponible — saisissez un repère fixe manuellement.',
        );
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const handleExportCsv = () => {
    const csv = buildStakeoutCsv(grid);
    triggerFileDownload(
      csv,
      `atlassat_stakeout_1m2_${grid.targetId}.csv`,
      'text/csv;charset=utf-8',
    );
  };

  return (
    <section
      data-testid="stakeout-grid-panel"
      className="bg-[#070A10] border border-[#D4A43A]/40 rounded-sm p-3 space-y-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-[#F0CC73] flex items-center gap-1.5">
            <Grid3X3 className="w-3.5 h-3.5 text-[#D4A43A] shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? `شبكة التوجيه الميداني 1m × 1m · الهدف ${grid.targetId}`
                : `Grille d’Implantation 1m × 1m · Cible ${grid.targetId}`}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isAr
              ? `100 مربع (10م × 10م) · كل مربع = 1 م² · البؤرة: ${grid.peakCellId}`
              : `100 cases (10m × 10m) · 1 m²/case · Pic : ${grid.peakCellId}`}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="stakeout-toggle-map-btn"
            aria-pressed={showOnMap}
            onClick={onToggleShowOnMap}
            className={`px-2 py-1 text-[10.5px] font-medium rounded-sm border transition-colors cursor-pointer whitespace-nowrap ${
              showOnMap
                ? 'bg-[#D4A43A] text-[#05070B] border-[#D4A43A] font-semibold'
                : 'bg-[#05070B] text-slate-200 border-[#1E2A3D] hover:border-[#D4A43A]/60'
            }`}
          >
            {isAr ? (showOnMap ? 'مفعّلة بالخريطة' : 'عرض على الخريطة') : showOnMap ? 'Active carte' : 'Sur carte'}
          </button>
          <button
            type="button"
            data-testid="stakeout-export-csv-btn"
            onClick={handleExportCsv}
            aria-label={isAr ? 'تصدير CSV للشبكة 1م²' : 'Exporter CSV 1m²'}
            className="p-1.5 bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-sm text-[#F0CC73] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 10x10 Interactive 1m² Matrix */}
      <div className="space-y-1">
        <div dir="ltr" className="grid grid-cols-10 gap-0.5 bg-[#05070B] p-1 border border-[#1E2A3D] rounded-sm">
          {grid.cells.map((cell) => {
            const isSel = selectedCell?.id === cell.id;
            return (
              <button
                key={cell.id}
                type="button"
                data-testid={`stakeout-cell-${cell.id}`}
                onClick={() => onSelectCell(cell)}
                title={`${cell.id} · ${(cell.intensity * 100).toFixed(0)}% · ${cell.lat.toFixed(6)}, ${cell.lon.toFixed(6)}`}
                style={{
                  backgroundColor: cellHeatColor(cell.intensity, cell.isPeak, isSel),
                }}
                className={`h-6 rounded-[1px] text-[9px] font-mono tabular-nums flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white ${
                  isSel
                    ? 'text-[#05070B] font-bold ring-1 ring-white scale-105 z-10'
                    : cell.isPeak
                      ? 'text-[#05070B] font-bold'
                      : 'text-slate-200/85 hover:ring-1 hover:ring-[#D4A43A]'
                }`}
              >
                {cell.id}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
          <span>N ↑ (A1..A10)</span>
          <span>1 {isAr ? 'مربع' : 'case'} = 1.0 m²</span>
          <span>S ↓ (J1..J10)</span>
        </div>
      </div>

      {/* Selected 1m² Cell Sub-Meter Coordinates */}
      {selectedCell && (
        <div
          data-testid="stakeout-selected-readout"
          className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2.5 space-y-2"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-cyan-300">{selectedCell.id}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-mono tabular-nums">
                {(selectedCell.intensity * 100).toFixed(0)}%
              </span>
              {selectedCell.isPeak && (
                <>
                  <span className="text-slate-600">·</span>
                  <span className="text-[#F0CC73] font-semibold">
                    {isAr ? 'ذروة 1م²' : 'Pic 1m²'}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onFlyToCell(selectedCell.lat, selectedCell.lon)}
                className="px-2 py-1 text-[10.5px] bg-[#0A0E15] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-sm text-cyan-300 flex items-center gap-1 cursor-pointer"
              >
                <Crosshair className="w-3 h-3" aria-hidden="true" />
                <span>{isAr ? 'زوم 19×' : 'Zoom 19×'}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyCellCoords}
                aria-label={isAr ? 'نسخ الإحداثية' : 'Copier'}
                className="p-1 bg-[#0A0E15] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-sm text-slate-300 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              </button>
            </div>
          </div>

          <div dir="ltr" className="font-mono text-[11px] text-slate-100 tabular-nums flex items-center justify-between gap-2">
            <span>
              {selectedCell.lat.toFixed(7)}, {selectedCell.lon.toFixed(7)}
            </span>
            <span className="text-slate-400">
              ΔN {selectedCell.offsetNorthM >= 0 ? '+' : ''}
              {selectedCell.offsetNorthM.toFixed(1)}m / ΔE {selectedCell.offsetEastM >= 0 ? '+' : ''}
              {selectedCell.offsetEastM.toFixed(1)}m
            </span>
          </div>
        </div>
      )}

      {/* Landmark / Tape-Measure Stakeout Calculator */}
      <div className="pt-2 border-t border-[#1A2333] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="stakeout-landmark-input"
            className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5"
          >
            <Navigation className="w-3 h-3 text-[#D4A43A]" aria-hidden="true" />
            <span>
              {isAr
                ? 'التوجيه بالمتر من علامة ثابتة أو GPS'
                : 'Mesure au mètre depuis repère fixe / GPS'}
            </span>
          </label>
          <button
            type="button"
            onClick={handleUseDeviceGps}
            className="text-[10.5px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <LocateFixed className="w-3 h-3" aria-hidden="true" />
            <span>{isAr ? 'موقعي GPS' : 'Mon GPS'}</span>
          </button>
        </div>

        <input
          id="stakeout-landmark-input"
          data-testid="stakeout-landmark-input"
          type="text"
          dir="ltr"
          value={landmarkInput}
          onChange={(e) => setLandmarkInput(e.target.value)}
          placeholder="34.073290, -5.554800"
          className="w-full bg-[#05070B] border border-[#223047] rounded-sm px-2.5 py-1.5 text-xs font-mono text-slate-100 focus-visible:outline-none focus-visible:border-[#D4A43A]"
        />

        {geoStatus && <p className="text-[10.5px] text-slate-400">{geoStatus}</p>}

        {landmarkOffset && (
          <div
            data-testid="stakeout-landmark-vector"
            className="grid grid-cols-3 gap-1.5 text-[11px] bg-[#05070B] border border-[#1E2A3D] rounded-sm p-2"
          >
            <div>
              <div className="text-[10px] text-slate-400">{isAr ? 'المسافة' : 'Distance'}</div>
              <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                {landmarkOffset.distanceM.toFixed(2)} m
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 flex items-center gap-1">
                <Compass className="w-2.5 h-2.5" aria-hidden="true" />
                <span>{isAr ? 'الاتجاه' : 'Azimut'}</span>
              </div>
              <div dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums">
                {landmarkOffset.bearingDeg.toFixed(1)}° {isAr ? landmarkOffset.cardinalAr : landmarkOffset.cardinalFr}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{isAr ? 'الخطوات (~0.75م)' : 'Pas (~0.75m)'}</div>
              <div dir="ltr" className="font-mono font-semibold text-slate-200 tabular-nums">
                {landmarkOffset.pacesEst.toFixed(1)}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
