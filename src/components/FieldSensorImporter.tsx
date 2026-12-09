import React, { useRef, useState } from 'react';
import { AlertCircle, Crosshair, Image as ImageIcon, Layers, Trash2, Upload } from 'lucide-react';
import type { Language } from '../types/geospatial';
import {
  generateSampleFieldCsv,
  parseFieldSurveyText,
  type FieldSensorKind,
  type ImportedFieldDataset,
} from '../utils/submeterPrecision';

export interface DroneOverlayData {
  fileName: string;
  dataUrl: string;
  bounds: [[number, number], [number, number]];
  opacity: number;
}

interface FieldSensorImporterProps {
  lang: Language;
  anchorLat: number;
  anchorLon: number;
  baseElevationM: number;
  activeBounds: [[number, number], [number, number]];
  fieldDataset: ImportedFieldDataset | null;
  onFieldDatasetChange: (dataset: ImportedFieldDataset | null) => void;
  droneOverlay: DroneOverlayData | null;
  onDroneOverlayChange: (overlay: DroneOverlayData | null) => void;
  onFlyToPoint: (lat: number, lon: number) => void;
}

export const FieldSensorImporter: React.FC<FieldSensorImporterProps> = ({
  lang,
  anchorLat,
  anchorLon,
  baseElevationM,
  activeBounds,
  fieldDataset,
  onFieldDatasetChange,
  droneOverlay,
  onDroneOverlayChange,
  onFlyToPoint,
}) => {
  const isAr = lang === 'ar';
  const [sensorKind, setSensorKind] = useState<FieldSensorKind>('gpr');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const surveyInputRef = useRef<HTMLInputElement | null>(null);
  const droneInputRef = useRef<HTMLInputElement | null>(null);

  const sensorLabels: Record<FieldSensorKind, { fr: string; ar: string; unit: string }> = {
    gpr: { fr: 'GPR (Radar Sol)', ar: 'رادار أرضي GPR', unit: 'dB' },
    magnetometer: { fr: 'Magnétomètre', ar: 'مغناطيسي', unit: 'nT' },
    resistivity: { fr: 'Résistivité', ar: 'مقاومة التربة', unit: 'Ω·m' },
    drone_lidar: { fr: 'Drone LiDAR', ar: 'درون LiDAR', unit: 'm' },
  };

  const handleSurveyFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    try {
      const content = await file.text();
      const parsed = parseFieldSurveyText({
        content,
        fileName: file.name,
        sensorKind,
        anchorLat,
        anchorLon,
        baseElevationM,
      });
      onFieldDatasetChange(parsed);
      onFlyToPoint(parsed.peakLat, parsed.peakLon);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur de lecture du fichier terrain.');
    } finally {
      if (surveyInputRef.current) surveyInputRef.current.value = '';
    }
  };

  const handleLoadSample1mGrid = () => {
    setErrorMsg(null);
    try {
      const csv = generateSampleFieldCsv(sensorKind);
      const parsed = parseFieldSurveyText({
        content: csv,
        fileName: `demo_${sensorKind}_1m2.csv`,
        sensorKind,
        anchorLat,
        anchorLon,
        baseElevationM,
      });
      onFieldDatasetChange(parsed);
      onFlyToPoint(parsed.peakLat, parsed.peakLon);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur chargement échantillon.');
    }
  };

  const handleDroneImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    if (!file.type.startsWith('image/')) {
      setErrorMsg(isAr ? 'يرجى اختيار صورة PNG أو JPG للدرون.' : 'Sélectionnez une image PNG ou JPG.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Anchor drone orthomosaic tightly around target 40m x 40m frame or active scan bounds
        const degLat = 20 / 111_320;
        const degLon = 20 / Math.max(10_000, 111_320 * Math.cos((anchorLat * Math.PI) / 180));
        const tightBounds: [[number, number], [number, number]] =
          fieldDataset?.bounds ?? [
            [anchorLat - degLat, anchorLon - degLon],
            [anchorLat + degLat, anchorLon + degLon],
          ];
        onDroneOverlayChange({
          fileName: file.name,
          dataUrl: reader.result,
          bounds: tightBounds ?? activeBounds,
          opacity: 0.8,
        });
        onFlyToPoint(anchorLat, anchorLon);
      }
    };
    reader.readAsDataURL(file);
    if (droneInputRef.current) droneInputRef.current.value = '';
  };

  return (
    <section
      data-testid="field-sensor-importer"
      className="bg-[#070A10] border border-[#1E2A3D] rounded-sm p-3 space-y-2.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold text-cyan-300 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'دمج أجهزة الميدان والدرون (دقة 1m²)'
                : 'Fusion Terrain & Drone (Précision 1m²)'}
            </span>
          </h4>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {isAr
              ? 'ارفع ملف CSV / XYZ / Surfer GRD من جهازك الميداني أو صورة درون لدمجها في 3D Surfer'
              : 'Importez CSV / XYZ / Surfer GRD (GPR, Mag, Résistivité) ou une orthophoto drone dans 3D Surfer'}
          </p>
        </div>
      </div>

      {/* Sensor Type Selector */}
      <div
        role="group"
        aria-label={isAr ? 'نوع الجهاز الميداني' : 'Type de capteur terrain'}
        className="grid grid-cols-2 gap-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm p-1"
      >
        {(Object.keys(sensorLabels) as FieldSensorKind[]).map((kind) => {
          const active = sensorKind === kind;
          return (
            <button
              key={kind}
              type="button"
              onClick={() => setSensorKind(kind)}
              aria-pressed={active}
              className={`px-2 py-1 text-[10.5px] font-medium rounded-[2px] transition-colors cursor-pointer truncate ${
                active
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/50'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              {isAr ? sensorLabels[kind].ar : sensorLabels[kind].fr}
            </button>
          );
        })}
      </div>

      {/* Action Buttons: Upload Survey + Sample 1m² + Drone Image */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <input
          ref={surveyInputRef}
          type="file"
          accept=".csv,.xyz,.txt,.grd"
          onChange={handleSurveyFileChange}
          className="hidden"
          aria-label="Import field survey file"
        />
        <button
          type="button"
          data-testid="upload-field-survey-btn"
          onClick={() => surveyInputRef.current?.click()}
          className="px-2.5 py-1.5 text-[11px] font-medium bg-[#05070B] hover:bg-[#131B2A] border border-[#223047] rounded-sm text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden="true" />
          <span className="truncate">{isAr ? 'رفع CSV / GRD / XYZ' : 'Importer CSV / GRD'}</span>
        </button>

        <button
          type="button"
          data-testid="load-sample-1m-btn"
          onClick={handleLoadSample1mGrid}
          className="px-2.5 py-1.5 text-[11px] font-medium bg-[#D4A43A]/15 hover:bg-[#D4A43A]/25 border border-[#D4A43A]/50 rounded-sm text-[#F0CC73] flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{isAr ? 'مسح تجريبي 1m²' : 'Test GPR 1m²'}</span>
        </button>
      </div>

      {/* Drone Orthomosaic / Thermal Uploader */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <input
          ref={droneInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleDroneImageChange}
          className="hidden"
          aria-label="Import drone orthomosaic image"
        />
        <button
          type="button"
          data-testid="upload-drone-img-btn"
          onClick={() => droneInputRef.current?.click()}
          className="flex-1 px-2.5 py-1.5 text-[11px] font-medium bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-sm text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5 text-[#D4A43A] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {isAr ? 'إسقاط صورة درون / حراري (PNG/JPG)' : 'Superposer Orthophoto Drone (PNG/JPG)'}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div role="alert" className="text-[11px] text-rose-300 flex items-center gap-1.5 bg-rose-950/50 border border-rose-800/60 rounded-sm px-2 py-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Active Imported 1m² Field Dataset Summary */}
      {fieldDataset && (
        <div
          data-testid="active-field-dataset-card"
          className="bg-[#05070B] border border-cyan-500/45 rounded-sm p-2.5 space-y-1.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono font-semibold text-cyan-300 truncate">
              {fieldDataset.fileName}
            </span>
            <button
              type="button"
              data-testid="clear-field-dataset-btn"
              onClick={() => onFieldDatasetChange(null)}
              aria-label={isAr ? 'حذف بيانات الميدان' : 'Supprimer les données terrain'}
              className="text-slate-400 hover:text-rose-300 p-0.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] text-slate-300 font-mono tabular-nums">
            <span className="text-[#F0CC73] font-semibold">
              {fieldDataset.cellSizeM.toFixed(2)} m/px
            </span>
            <span className="text-slate-600">·</span>
            <span>
              {fieldDataset.widthM}m × {fieldDataset.heightM}m
            </span>
            <span className="text-slate-600">·</span>
            <span>
              {fieldDataset.pointCount} pts
            </span>
            <span className="text-slate-600">·</span>
            <span>
              Pic {fieldDataset.peakVal} {sensorLabels[fieldDataset.sensorKind].unit}
            </span>
          </div>
          <div dir="ltr" className="text-[10.5px] font-mono text-slate-400 tabular-nums flex items-center justify-between gap-2">
            <span>
              {fieldDataset.peakLat.toFixed(6)}, {fieldDataset.peakLon.toFixed(6)}
            </span>
            <button
              type="button"
              onClick={() => onFlyToPoint(fieldDataset.peakLat, fieldDataset.peakLon)}
              className="text-cyan-300 hover:underline cursor-pointer"
            >
              {isAr ? 'الانتقال للبؤرة' : 'Centrer pic'}
            </button>
          </div>
        </div>
      )}

      {/* Active Drone Overlay Opacity Control */}
      {droneOverlay && (
        <div
          data-testid="active-drone-overlay-card"
          className="bg-[#05070B] border border-[#D4A43A]/45 rounded-sm p-2 space-y-1.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[#F0CC73] truncate">{droneOverlay.fileName}</span>
            <button
              type="button"
              onClick={() => onDroneOverlayChange(null)}
              aria-label={isAr ? 'إزالة صورة الدرون' : 'Retirer orthophoto'}
              className="text-slate-400 hover:text-rose-300 p-0.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 shrink-0">
              {isAr ? 'الشفافية' : 'Opacité'}
            </span>
            <input
              type="range"
              min={15}
              max={100}
              value={Math.round(droneOverlay.opacity * 100)}
              onChange={(e) =>
                onDroneOverlayChange({
                  ...droneOverlay,
                  opacity: Number(e.target.value) / 100,
                })
              }
              className="flex-1 h-1 bg-slate-800 rounded cursor-pointer"
            />
            <span dir="ltr" className="font-mono text-[10px] text-[#F0CC73] tabular-nums w-8 text-right">
              {Math.round(droneOverlay.opacity * 100)}%
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
