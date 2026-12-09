import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Compass,
  Eye,
  Layers,
  Radio,
  ShieldCheck,
  Thermometer,
} from 'lucide-react';
import type {
  EntranceAnalysis,
  Language,
  SiteFieldBrief,
  SubsurfaceMorphology,
  SubsurfaceShapeKind,
} from '../types/geospatial';

interface SubsurfaceProfileCardProps {
  lang: Language;
  targetId: string;
  accent: 'gold' | 'cyan' | 'emerald';
  morphology?: SubsurfaceMorphology;
  fieldBrief?: SiteFieldBrief;
  entranceAnalysis?: EntranceAnalysis;
}

function buildSurfacePolyline(samples: number[]): string {
  const safe = samples.length >= 2 ? samples : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const minX = 36;
  const maxX = 304;
  const baseY = 30;
  return safe
    .map((val, idx) => {
      const x = minX + (idx / (safe.length - 1)) * (maxX - minX);
      const y = baseY - Math.max(-1, Math.min(1, val)) * 10;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

function buildSubsurfaceEnvelopePolygon(samples: number[], depthNorm: number): string {
  const safe = samples.length >= 2 ? samples : [0, 0.2, 0.5, 0.8, 1, 0.8, 0.5, 0.2, 0];
  const minX = 56;
  const maxX = 284;
  const topY = 44 + depthNorm * 22;
  const bottomMax = 114;
  const topPts = safe.map((val, idx) => {
    const x = minX + (idx / (safe.length - 1)) * (maxX - minX);
    const y = topY - Math.max(0, Math.min(1, val)) * 7;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const botPts = [...safe]
    .reverse()
    .map((val, revIdx) => {
      const idx = safe.length - 1 - revIdx;
      const x = minX + (idx / (safe.length - 1)) * (maxX - minX);
      const y = Math.min(bottomMax, topY + 12 + Math.max(0, Math.min(1, val)) * 34);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
  return [...topPts, ...botPts].join(' ');
}

function renderShapeGlyph(
  kind: SubsurfaceShapeKind,
  stroke: string,
  fill: string,
  centerY: number,
) {
  switch (kind) {
    case 'circular_cavity':
      return (
        <g>
          <path
            d={`M 134 ${centerY + 16} C 134 ${centerY - 22}, 206 ${centerY - 22}, 206 ${centerY + 16} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <ellipse
            cx="170"
            cy={centerY + 16}
            rx="36"
            ry="5"
            fill="none"
            stroke={stroke}
            strokeWidth="1"
            strokeDasharray="3 2"
          />
        </g>
      );
    case 'linear_gallery':
      return (
        <g>
          <rect
            x="92"
            y={centerY - 9}
            width="156"
            height="22"
            rx="6"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <line
            x1="104"
            y1={centerY + 2}
            x2="236"
            y2={centerY + 2}
            stroke={stroke}
            strokeWidth="0.9"
            strokeDasharray="4 3"
          />
        </g>
      );
    case 'rectangular_chamber':
      return (
        <g>
          <polygon
            points={`126,${centerY - 12} 214,${centerY - 12} 222,${centerY + 16} 118,${centerY + 16}`}
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
          />
          <line
            x1="126"
            y1={centerY - 12}
            x2="214"
            y2={centerY + 16}
            stroke={stroke}
            strokeWidth="0.6"
            strokeOpacity="0.45"
          />
        </g>
      );
    case 'compact_deposit':
      return (
        <g>
          <ellipse
            cx="170"
            cy={centerY + 2}
            rx="34"
            ry="17"
            fill="none"
            stroke={stroke}
            strokeWidth="0.9"
            strokeDasharray="2 2"
            strokeOpacity="0.65"
          />
          <ellipse
            cx="170"
            cy={centerY + 2}
            rx="20"
            ry="10"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.8"
          />
        </g>
      );
    case 'layered_backfill':
    default:
      return (
        <g>
          <path
            d={`M 118 ${centerY - 14} L 222 ${centerY - 14} L 208 ${centerY + 18} L 132 ${centerY + 18} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
          />
          <line
            x1="124"
            y1={centerY - 3}
            x2="216"
            y2={centerY - 3}
            stroke={stroke}
            strokeWidth="0.9"
            strokeDasharray="3 2"
          />
          <line
            x1="129"
            y1={centerY + 7}
            x2="211"
            y2={centerY + 7}
            stroke={stroke}
            strokeWidth="0.9"
            strokeDasharray="3 2"
          />
        </g>
      );
  }
}

export const SubsurfaceProfileCard: React.FC<SubsurfaceProfileCardProps> = ({
  lang,
  targetId,
  accent,
  morphology,
  fieldBrief,
  entranceAnalysis,
}) => {
  const [viewMode, setViewMode] = useState<'cross_section' | 'plan_view'>('cross_section');
  const [fieldTab, setFieldTab] = useState<'overview' | 'spectral' | 'protocol'>('overview');
  if (!morphology && !fieldBrief) return null;

  const isAr = lang === 'ar';
  const strokeColor =
    accent === 'gold' ? '#F0CC73' : accent === 'cyan' ? '#22D3EE' : '#34D399';
  const fillColor =
    accent === 'gold'
      ? 'rgba(212,164,58,0.22)'
      : accent === 'cyan'
        ? 'rgba(34,211,238,0.20)'
        : 'rgba(52,211,153,0.20)';
  const accentText =
    accent === 'gold'
      ? 'text-[#F0CC73]'
      : accent === 'cyan'
        ? 'text-cyan-300'
        : 'text-emerald-300';
  const accentBorder =
    accent === 'gold'
      ? 'border-[#D4A43A]/40'
      : accent === 'cyan'
        ? 'border-cyan-500/40'
        : 'border-emerald-500/40';

  const avgDepth = morphology
    ? (morphology.est_depth_min_m + morphology.est_depth_max_m) / 2
    : 2.5;
  const depthNorm = Math.max(0.1, Math.min(1, avgDepth / 7.5));
  const glyphCenterY = 58 + depthNorm * 28;

  return (
    <div
      data-testid={`subsurface-profile-${targetId}`}
      className={`bg-[#05070B] border ${accentBorder} rounded-sm p-2.5 space-y-2.5`}
    >
      {morphology && (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className={`text-[10.5px] font-semibold flex items-center gap-1.5 ${accentText}`}>
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'المقطع التقريبي تحت الأرض'
                  : 'Profil Souterrain Estimé'}
              </span>
            </div>
            <span
              dir="ltr"
              className="text-[10px] font-mono text-slate-300 bg-[#0A0E15] border border-[#1E2A3D] px-1.5 py-0.5 rounded-[2px] tabular-nums"
            >
              {morphology.multi_sensor_consensus}/5 SAT · {morphology.pass2_stability_pct}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="text-[11px] font-medium text-slate-100 truncate">
              {isAr ? morphology.shape_label_ar : morphology.shape_label_fr}
            </div>
            <div className="flex items-center gap-0.5 bg-[#0A0E15] border border-[#1E2A3D] rounded-[2px] p-0.5 shrink-0 text-[9.5px]">
              <button
                type="button"
                data-testid={`subsurface-mode-cross-${targetId}`}
                onClick={() => setViewMode('cross_section')}
                className={`px-1.5 py-0.5 rounded-[2px] cursor-pointer ${
                  viewMode === 'cross_section'
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73] font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isAr ? 'مقطع عمودي' : 'Coupe'}
              </button>
              <button
                type="button"
                data-testid={`subsurface-mode-plan-${targetId}`}
                onClick={() => setViewMode('plan_view')}
                className={`px-1.5 py-0.5 rounded-[2px] cursor-pointer ${
                  viewMode === 'plan_view'
                    ? 'bg-cyan-500/20 text-cyan-200 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {isAr ? 'صورة أفقية تحت الأرض' : 'Plan Souterrain'}
              </button>
            </div>
          </div>

          {/* Tactical Subsurface Cross-Section or Top-Down Underground Plan SVG */}
          <div className="bg-[#070A10] border border-[#1A2333] rounded-sm p-1.5">
            {viewMode === 'cross_section' ? (
              <svg
                viewBox="0 0 320 128"
                className="w-full h-28 block"
                role="img"
                aria-label={
                  isAr
                    ? `مقطع تقريبي تحت الأرض للهدف ${targetId}`
                    : `Coupe souterraine estimée pour ${targetId}`
                }
              >
                {/* Subsurface strata background */}
                <rect x="34" y="30" width="272" height="24" fill="#0F1522" />
                <rect x="34" y="54" width="272" height="34" fill="#0B101A" />
                <rect x="34" y="88" width="272" height="32" fill="#080B12" />

                {/* Depth grid & labels */}
                {[
                  { y: 30, label: '0m' },
                  { y: 54, label: '-2m' },
                  { y: 84, label: '-4m' },
                  { y: 114, label: '-6m' },
                ].map((row) => (
                  <g key={row.label}>
                    <line
                      x1="34"
                      y1={row.y}
                      x2="306"
                      y2={row.y}
                      stroke="#1E2A3D"
                      strokeWidth="0.7"
                      strokeDasharray="2 3"
                    />
                    <text
                      x="30"
                      y={row.y + 3}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="8.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {row.label}
                    </text>
                  </g>
                ))}

                {/* Subsurface anomaly envelope from real cross-section */}
                <polygon
                  points={buildSubsurfaceEnvelopePolygon(
                    morphology.cross_section_subsurface,
                    depthNorm,
                  )}
                  fill={fillColor}
                  fillOpacity="0.45"
                  stroke={strokeColor}
                  strokeWidth="0.7"
                  strokeOpacity="0.45"
                />

                {/* Ground surface profile */}
                <polyline
                  points={buildSurfacePolyline(morphology.cross_section_surface)}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="1.4"
                />

                {/* Center vertical nadir axis */}
                <line
                  x1="170"
                  y1="14"
                  x2="170"
                  y2="120"
                  stroke={strokeColor}
                  strokeWidth="0.7"
                  strokeOpacity="0.4"
                  strokeDasharray="2 2"
                />

                {/* Inferred geometric silhouette */}
                {renderShapeGlyph(morphology.shape_kind, strokeColor, fillColor, glyphCenterY)}

                {/* Target nadir tag */}
                <text
                  x="170"
                  y="11"
                  textAnchor="middle"
                  fill={strokeColor}
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {targetId} · {morphology.est_depth_min_m.toFixed(1)}–{morphology.est_depth_max_m.toFixed(1)}m
                </text>
              </svg>
            ) : (
              <svg
                viewBox="0 0 320 128"
                className="w-full h-28 block"
                role="img"
                aria-label={
                  isAr
                    ? `مسقط أفقي تحت الأرض للهدف ${targetId}`
                    : `Plan souterrain estimé pour ${targetId}`
                }
              >
                {/* Underground Tomography Radar Grid */}
                <rect x="8" y="8" width="304" height="112" fill="#06090F" stroke="#1A2333" strokeWidth="1" />
                {[64, 112, 160, 208, 256].map((x) => (
                  <line key={x} x1={x} y1="8" x2={x} y2="120" stroke="#131C2B" strokeWidth="0.7" />
                ))}
                {[36, 64, 92].map((y) => (
                  <line key={y} x1="8" y1={y} x2="312" y2={y} stroke="#131C2B" strokeWidth="0.7" />
                ))}

                {/* North compass indicator */}
                <text x="20" y="21" fill="#94A3B8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                  N ↑
                </text>

                {/* Halo / disturbed backfill thermal ring */}
                <ellipse
                  cx="160"
                  cy="64"
                  rx="62"
                  ry="40"
                  fill={fillColor}
                  fillOpacity="0.35"
                  stroke={strokeColor}
                  strokeWidth="0.9"
                  strokeDasharray="3 3"
                  transform={`rotate(${morphology.orientation_deg} 160 64)`}
                />

                {/* Core Underground Structure Plan Footprint */}
                {morphology.shape_kind === 'circular_cavity' ||
                morphology.shape_kind === 'compact_deposit' ? (
                  <circle
                    cx="160"
                    cy="64"
                    r={morphology.shape_kind === 'circular_cavity' ? 32 : 20}
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="1.8"
                  />
                ) : (
                  <rect
                    x={morphology.shape_kind === 'linear_gallery' ? 105 : 122}
                    y={morphology.shape_kind === 'linear_gallery' ? 49 : 42}
                    width={morphology.shape_kind === 'linear_gallery' ? 110 : 76}
                    height={morphology.shape_kind === 'linear_gallery' ? 30 : 44}
                    rx="4"
                    fill={fillColor}
                    stroke={strokeColor}
                    strokeWidth="1.8"
                    transform={`rotate(${morphology.orientation_deg} 160 64)`}
                  />
                )}

                {/* Doorway Vector if entranceAnalysis available */}
                {entranceAnalysis && (() => {
                  const rad = ((entranceAnalysis.door_azimuth_deg - 90) * Math.PI) / 180;
                  const dx = 160 + Math.cos(rad) * 52;
                  const dy = 64 + Math.sin(rad) * 44;
                  return (
                    <g>
                      <line
                        x1="160"
                        y1="64"
                        x2={dx}
                        y2={dy}
                        stroke="#34D399"
                        strokeWidth="2"
                        strokeDasharray="4 2"
                      />
                      <circle cx={dx} cy={dy} r="5" fill="#34D399" />
                      <text
                        x={dx + (dx >= 160 ? 8 : -8)}
                        y={dy + 3}
                        textAnchor={dx >= 160 ? 'start' : 'end'}
                        fill="#34D399"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        DOOR {entranceAnalysis.door_azimuth_deg}°
                      </text>
                    </g>
                  );
                })()}

                <text
                  x="304"
                  y="21"
                  textAnchor="end"
                  fill={strokeColor}
                  fontSize="8.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {morphology.est_width_m.toFixed(1)}×{morphology.est_length_m.toFixed(1)}m · {morphology.orientation_deg}°
                </text>
              </svg>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
              <div className="text-slate-400">
                {isAr ? 'العمق التقديري' : 'Profondeur'}
              </div>
              <div dir="ltr" className={`font-mono font-semibold tabular-nums ${accentText}`}>
                {morphology.est_depth_min_m.toFixed(1)}–{morphology.est_depth_max_m.toFixed(1)} m
              </div>
            </div>
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
              <div className="text-slate-400">
                {isAr ? 'الأبعاد التقريبية' : 'Emprise'}
              </div>
              <div dir="ltr" className="font-mono font-semibold text-slate-100 tabular-nums">
                {morphology.est_width_m.toFixed(1)}×{morphology.est_length_m.toFixed(1)} m
              </div>
            </div>
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
              <div className="text-slate-400">
                {isAr ? 'المحور الهندسي' : 'Axe / Azimut'}
              </div>
              <div dir="ltr" className="font-mono font-semibold text-slate-100 flex items-center gap-1 tabular-nums">
                <Compass className="w-3 h-3 text-[#D4A43A] shrink-0" aria-hidden="true" />
                <span>{morphology.orientation_deg}°</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Immersive Detailed On-Site Field Analysis Dossier */}
      {fieldBrief && (
        <div
          data-testid={`field-brief-${targetId}`}
          className="pt-2 border-t border-[#1A2333] space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-[10.5px] font-semibold text-slate-200 flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#D4A43A] shrink-0" aria-hidden="true" />
              <span>
                {isAr
                  ? 'التحليل الميداني المفصل ومتعدد الأطياف'
                  : 'Analyse Terrain Détaillée & Multispectrale'}
              </span>
            </div>
            <span
              dir="ltr"
              className="text-[10px] font-mono text-cyan-300 flex items-center gap-1 tabular-nums"
            >
              <Thermometer className="w-3 h-3 shrink-0" aria-hidden="true" />
              {fieldBrief.ground_temp_c.toFixed(1)}°C
            </span>
          </div>

          {/* 3-Tab Field Dossier Switcher */}
          {(fieldBrief.multispectral_metrics || fieldBrief.verification_steps_ar) && (
            <div className="grid grid-cols-3 gap-1 bg-[#080C14] border border-[#1E2A3D] rounded-sm p-0.5 text-[9.5px] font-semibold">
              <button
                type="button"
                data-testid={`field-tab-overview-${targetId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFieldTab('overview');
                }}
                className={`py-1 px-1 rounded-[2px] transition-colors cursor-pointer ${
                  fieldTab === 'overview'
                    ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/45'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {isAr ? 'ملخص الموقع' : 'In-Situ'}
              </button>
              <button
                type="button"
                data-testid={`field-tab-spectral-${targetId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFieldTab('spectral');
                }}
                className={`py-1 px-1 rounded-[2px] transition-colors cursor-pointer ${
                  fieldTab === 'spectral'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/45'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {isAr ? 'الأطياف والطبقات' : 'Spectres & Sol'}
              </button>
              <button
                type="button"
                data-testid={`field-tab-protocol-${targetId}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setFieldTab('protocol');
                }}
                className={`py-1 px-1 rounded-[2px] transition-colors cursor-pointer ${
                  fieldTab === 'protocol'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/45'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                {isAr ? 'خطة الميدان' : 'Protocole'}
              </button>
            </div>
          )}

          {/* TAB 1: Site Overview */}
          {fieldTab === 'overview' && (
            <div className="space-y-1.5" data-testid={`field-panel-overview-${targetId}`}>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
                  <div className="text-slate-500">{isAr ? 'طبيعة الأرض' : 'Terrain'}</div>
                  <div className="text-slate-200 font-medium truncate">
                    {isAr ? fieldBrief.terrain_class_ar : fieldBrief.terrain_class_fr}
                  </div>
                </div>
                <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
                  <div className="text-slate-500">{isAr ? 'الانحدار والاتجاه' : 'Pente & Exposition'}</div>
                  <div className="text-slate-200 font-medium truncate">
                    {isAr ? fieldBrief.slope_aspect_ar : fieldBrief.slope_aspect_fr}
                  </div>
                </div>
                <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
                  <div className="text-slate-500">{isAr ? 'الغطاء النباتي' : 'Végétation'}</div>
                  <div className="text-slate-200 font-medium truncate">
                    {isAr ? fieldBrief.vegetation_ar : fieldBrief.vegetation_fr}
                  </div>
                </div>
                <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1">
                  <div className="text-slate-500">{isAr ? 'رطوبة التربة' : 'Humidité Sol'}</div>
                  <div className="text-slate-200 font-medium truncate">
                    {isAr ? fieldBrief.soil_moisture_ar : fieldBrief.soil_moisture_fr}
                  </div>
                </div>
              </div>

              <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5 text-[10px] flex items-center justify-between gap-2">
                <span className="text-slate-500 shrink-0">
                  {isAr ? 'الهالة المعدنية' : 'Halo Minéral'}
                </span>
                <span className="text-[#F0CC73] font-medium text-end">
                  {isAr ? fieldBrief.mineral_halo_ar : fieldBrief.mineral_halo_fr}
                </span>
              </div>

              {fieldBrief.mineralization_level && (
                <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5 text-[10px] flex items-center justify-between gap-2">
                  <span className="text-slate-500 shrink-0">
                    {isAr ? 'مستوى التمعدن' : 'Minéralisation'}
                  </span>
                  <span
                    className={`font-semibold text-end ${
                      fieldBrief.mineralization_level === 'high'
                        ? 'text-rose-300'
                        : fieldBrief.mineralization_level === 'moderate'
                          ? 'text-amber-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {isAr ? fieldBrief.mineralization_label_ar : fieldBrief.mineralization_label_fr}
                  </span>
                </div>
              )}

              <p className="text-[11px] text-slate-300 leading-relaxed bg-[#070A10] border border-[#1A2333] rounded-sm p-2">
                {isAr ? fieldBrief.on_site_summary_ar : fieldBrief.on_site_summary_fr}
              </p>
            </div>
          )}

          {/* TAB 2: Multispectral Breakdown & Subsurface Soil Stratigraphy */}
          {fieldTab === 'spectral' && (
            <div className="space-y-2" data-testid={`field-panel-spectral-${targetId}`}>
              {fieldBrief.multispectral_metrics && (
                <div className="bg-[#070A10] border border-cyan-500/30 rounded-sm p-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-semibold text-cyan-300">
                      {isAr ? 'تطابق النطاقات الطيفية' : 'Cohérence Multi-Domaines'}
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/40 px-1.5 py-0.5 rounded-[2px] tabular-nums"
                    >
                      {fieldBrief.multispectral_metrics.domains_agreeing}/6 ·{' '}
                      {fieldBrief.multispectral_metrics.spectral_coherence_pct.toFixed(0)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9.5px]">
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'اضطراب التربة BSI' : 'BSI Remblai'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-amber-200 tabular-nums">
                        {fieldBrief.multispectral_metrics.bsi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.bsi.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'رطوبة NDMI' : 'NDMI Humid.'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.ndmi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.ndmi.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'نبات SAVI' : 'SAVI Crop.'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-emerald-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.savi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.savi.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'الجير/الطين' : 'Chaux/Argile'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-[#F0CC73] tabular-nums">
                        {fieldBrief.multispectral_metrics.clay_carbonate.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'أكاسيد الحديد' : 'Oxydes Fer'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-orange-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.ferric_oxide.toFixed(2)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1">
                      <div className="text-slate-500">{isAr ? 'تراص NDBI' : 'NDBI Bâti'}</div>
                      <div dir="ltr" className="font-mono font-semibold text-slate-200 tabular-nums">
                        {fieldBrief.multispectral_metrics.ndbi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.ndbi.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {fieldBrief.multispectral_metrics?.convergence_5 && (
                <div
                  data-testid={`convergence-5-panel-${targetId}`}
                  className="bg-[#070A10] border border-[#D4A43A]/40 rounded-sm p-2 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-semibold text-[#F0CC73]">
                      {isAr
                        ? 'بوابة التطابق الخماسي Z-Score'
                        : 'Convergence 5 Indicateurs (Z-Score)'}
                    </span>
                    <span
                      dir="ltr"
                      className={`font-mono font-bold px-1.5 py-0.5 rounded-[2px] border tabular-nums ${
                        fieldBrief.multispectral_metrics.convergence_5.grade === 'A+'
                          ? 'text-emerald-300 bg-emerald-950/60 border-emerald-500/50'
                          : fieldBrief.multispectral_metrics.convergence_5.grade === 'A'
                            ? 'text-[#F0CC73] bg-[#D4A43A]/15 border-[#D4A43A]/50'
                            : 'text-slate-300 bg-slate-900 border-slate-600/50'
                      }`}
                    >
                      {fieldBrief.multispectral_metrics.convergence_5.grade} ·{' '}
                      {fieldBrief.multispectral_metrics.convergence_5.indicators_converged}/5 (
                      {fieldBrief.multispectral_metrics.convergence_5.convergence_score_pct}%)
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1 text-[9px] text-center">
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1 py-1">
                      <div className="text-slate-500">Z-NDMI</div>
                      <div dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.z_ndmi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.z_ndmi.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1 py-1">
                      <div className="text-slate-500">Z-NDVI</div>
                      <div dir="ltr" className="font-mono font-semibold text-emerald-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.z_ndvi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.z_ndvi.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1 py-1">
                      <div className="text-slate-500">B11/B12</div>
                      <div dir="ltr" className="font-mono font-semibold text-amber-200 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.z_mineral_b11_b12 >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.z_mineral_b11_b12.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1 py-1">
                      <div className="text-slate-500">VV/VH</div>
                      <div dir="ltr" className="font-mono font-semibold text-sky-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.z_vv_vh >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.z_vv_vh.toFixed(1)}
                      </div>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1 py-1">
                      <div className="text-slate-500">Z-TPI</div>
                      <div dir="ltr" className="font-mono font-semibold text-rose-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.z_tpi >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.z_tpi.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1 text-[9.5px]">
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1 flex items-center justify-between gap-1">
                      <span className="text-slate-500">SAR VV/VH</span>
                      <span dir="ltr" className="font-mono font-semibold text-sky-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.vv_vh_db >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.vv_vh_db.toFixed(2)} dB
                      </span>
                    </div>
                    <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-1.5 py-1 flex items-center justify-between gap-1">
                      <span className="text-slate-500">DEM TPI</span>
                      <span dir="ltr" className="font-mono font-semibold text-rose-300 tabular-nums">
                        {fieldBrief.multispectral_metrics.convergence_5.tpi_m >= 0 ? '+' : ''}
                        {fieldBrief.multispectral_metrics.convergence_5.tpi_m.toFixed(2)} m
                      </span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-300 leading-relaxed">
                    {fieldBrief.multispectral_metrics.convergence_5.strict_high_probability
                      ? isAr
                        ? 'تطابق صارم عالي الاحتمال بين الرطوبة (NDMI) والتضاريس الدقيقة (TPI) ونسبة الرادار (VV/VH) ومؤشر الردم (B11/B12).'
                        : 'Convergence stricte haute probabilité confirmée entre humidité (NDMI), micro-dépression (TPI), polarisation SAR (VV/VH) et remblai (B11/B12).'
                      : isAr
                        ? 'تطابق جزئي متعدد المؤشرات؛ يُنصح بالتحقق الميداني بجهاز XP Xtrem Hunter قبل الحفر.'
                        : 'Convergence multi-indicateurs partielle ; vérification terrain recommandée au XP Xtrem Hunter avant sondage.'}
                  </p>
                </div>
              )}

              {fieldBrief.soil_layers && fieldBrief.soil_layers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-semibold text-slate-300">
                    {isAr ? 'التدرج الطباقي المتوقع تحت الأرض' : 'Stratigraphie Estimée du Sous-Sol'}
                  </div>
                  {fieldBrief.soil_layers.map((layer, idx) => (
                    <div
                      key={`${targetId}-layer-${idx}`}
                      className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5 flex items-start justify-between gap-2 text-[10px]"
                    >
                      <span
                        dir="ltr"
                        className="font-mono text-[9.5px] font-semibold text-[#F0CC73] shrink-0 mt-0.5 tabular-nums"
                      >
                        {layer.depth_range_m}
                      </span>
                      <span className="text-slate-200 leading-snug flex-1">
                        {isAr ? layer.material_ar : layer.material_fr}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: Actionable On-Site Field Verification Protocol */}
          {fieldTab === 'protocol' && (
            <div className="space-y-1.5 text-[10px]" data-testid={`field-panel-protocol-${targetId}`}>
              {fieldBrief.best_scan_window_ar && (
                <div className="bg-[#0A0E15] border border-cyan-500/35 rounded-sm p-2 space-y-0.5">
                  <div className="text-cyan-300 font-semibold flex items-center gap-1.5">
                    <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'أفضل توقيت للمعاينة الميدانية' : 'Fenêtre Optimale Terrain'}</span>
                  </div>
                  <p className="text-slate-200 leading-relaxed">
                    {isAr ? fieldBrief.best_scan_window_ar : fieldBrief.best_scan_window_fr}
                  </p>
                </div>
              )}

              {fieldBrief.xtrem_quick_preset_ar && (
                <div className="bg-[#0A0E15] border border-[#D4A43A]/45 rounded-sm p-2 space-y-0.5">
                  <div className="text-[#F0CC73] font-semibold flex items-center gap-1.5">
                    <Radio className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'ضبط سريع لجهاز XP Xtrem Hunter' : 'Préréglage XP Xtrem Hunter'}</span>
                  </div>
                  <p className="text-slate-100 font-mono text-[9.5px] leading-relaxed">
                    {isAr ? fieldBrief.xtrem_quick_preset_ar : fieldBrief.xtrem_quick_preset_fr}
                  </p>
                </div>
              )}

              {fieldBrief.false_positive_risk_ar && (
                <div className="bg-amber-950/35 border border-amber-500/40 rounded-sm p-2 flex items-start gap-1.5 text-amber-200 leading-relaxed">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {isAr ? fieldBrief.false_positive_risk_ar : fieldBrief.false_positive_risk_fr}
                  </span>
                </div>
              )}

              {(isAr ? fieldBrief.verification_steps_ar : fieldBrief.verification_steps_fr)?.length ? (
                <div className="bg-[#070A10] border border-[#1A2333] rounded-sm p-2 space-y-1.5">
                  <div className="text-emerald-300 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{isAr ? 'خطوات التحقق الميداني في النقطة' : 'Protocole de Vérification sur Site'}</span>
                  </div>
                  <ul className="space-y-1 text-slate-300 leading-relaxed">
                    {(isAr ? fieldBrief.verification_steps_ar! : fieldBrief.verification_steps_fr!).map(
                      (step, idx) => (
                        <li key={`${targetId}-step-${idx}`}>{step}</li>
                      ),
                    )}
                  </ul>
                </div>
              ) : null}
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[9.5px] text-slate-400">
            <ShieldCheck className="w-3 h-3 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {isAr
                ? 'تقدير جيوفيزيائي متعدد الأطياف (5 أقمار) — يتطلب تأكيداً ميدانياً بالأسياخ والأجهزة.'
                : 'Fusion multispectrale 5 satellites — confirmation terrain aux instruments requise.'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
