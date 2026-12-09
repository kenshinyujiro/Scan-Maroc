import React, { useState } from 'react';
import { Check, Compass, Copy, DoorOpen, MapPin, ShieldCheck } from 'lucide-react';
import type { CavityTarget, Language } from '../types/geospatial';

interface CavityEntrancePanelProps {
  lang: Language;
  cavity: CavityTarget;
  onFocusEntrance: (lat: number, lon: number, zoom?: number) => void;
}

export const CavityEntrancePanel: React.FC<CavityEntrancePanelProps> = ({
  lang,
  cavity,
  onFocusEntrance,
}) => {
  const isAr = lang === 'ar';
  const [copiedDoor, setCopiedDoor] = useState(false);
  const entrance = cavity.entrance_analysis;

  if (!entrance) {
    return (
      <div className="bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 text-xs text-slate-400">
        {isAr
          ? 'بيانات تحليل الأبواب والمداخل غير متوفرة لهذا الهدف — أعد المسح للحصول على خريطة القطاعات الثمانية.'
          : 'Données d’analyse d’entrée indisponibles — relancez le scan pour obtenir le radar 8 secteurs.'}
      </div>
    );
  }

  const cx = 86;
  const cy = 86;
  const maxR = 62;

  const polygonPoints = entrance.sectors
    .map((sec) => {
      const rad = ((sec.azimuth_deg - 90) * Math.PI) / 180;
      const r = Math.max(12, (sec.score_pct / 100) * maxR);
      const x = cx + Math.cos(rad) * r;
      const y = cy + Math.sin(rad) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const doorRad = ((entrance.door_azimuth_deg - 90) * Math.PI) / 180;
  const doorTipX = cx + Math.cos(doorRad) * (maxR + 4);
  const doorTipY = cy + Math.sin(doorRad) * (maxR + 4);

  const handleCopyDoorGps = () => {
    const txt = `${entrance.door_lat.toFixed(6)}, ${entrance.door_lon.toFixed(6)}`;
    navigator.clipboard?.writeText(txt).catch(() => {});
    setCopiedDoor(true);
    window.setTimeout(() => setCopiedDoor(false), 2000);
  };

  return (
    <div
      data-testid={`cavity-entrance-panel-${cavity.id}`}
      className="bg-[#05070B] border border-[#D4A43A]/55 rounded-sm p-3 space-y-3"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[#1A2333] pb-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F0CC73]">
          <DoorOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? `كشف الباب والمدخل المحتمل (${cavity.id})`
              : `Détection Porte & Accès (${cavity.id})`}
          </span>
        </div>
        <span
          dir="ltr"
          className={`font-mono text-xs font-bold px-1.5 py-0.5 rounded-[2px] border tabular-nums ${
            entrance.confidence_pct >= 80
              ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
              : 'bg-[#D4A43A]/15 border-[#D4A43A]/50 text-[#F0CC73]'
          }`}
        >
          {entrance.confidence_pct}%
        </span>
      </div>

      {/* Interactive 8-Sector Entrance Compass Radar + Key Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
        <div className="sm:col-span-5 flex justify-center bg-[#070A10] border border-[#1A2333] rounded-sm p-2">
          <svg
            viewBox="0 0 172 172"
            className="w-36 h-36 block"
            role="img"
            aria-label={
              isAr
                ? `رادار القطاعات الثمانية لكشف مدخل ${cavity.id}`
                : `Radar 8 secteurs d’entrée pour ${cavity.id}`
            }
          >
            {/* Concentric range rings */}
            {[20, 40, 62].map((r) => (
              <circle
                key={r}
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="#1E2A3D"
                strokeWidth="0.8"
                strokeDasharray={r === 62 ? undefined : '2 2'}
              />
            ))}

            {/* 8 Cardinal spokes + labels */}
            {entrance.sectors.map((sec) => {
              const rad = ((sec.azimuth_deg - 90) * Math.PI) / 180;
              const x2 = cx + Math.cos(rad) * maxR;
              const y2 = cy + Math.sin(rad) * maxR;
              const lx = cx + Math.cos(rad) * (maxR + 14);
              const ly = cy + Math.sin(rad) * (maxR + 14);
              const isBest = sec.azimuth_deg === entrance.door_azimuth_deg;
              return (
                <g key={sec.azimuth_deg}>
                  <line
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke="#1E2A3D"
                    strokeWidth="0.7"
                  />
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor="middle"
                    fill={isBest ? '#34D399' : '#64748B'}
                    fontSize={isBest ? '9.5' : '8'}
                    fontWeight={isBest ? '700' : '500'}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {sec.cardinal_fr}
                  </text>
                </g>
              );
            })}

            {/* Sector Probability Envelope */}
            <polygon
              points={polygonPoints}
              fill="rgba(212, 164, 58, 0.22)"
              stroke="#F0CC73"
              strokeWidth="1.4"
            />

            {/* Cavity Center Circle */}
            <circle cx={cx} cy={cy} r="5" fill="#0A0E15" stroke="#F0CC73" strokeWidth="1.5" />

            {/* Winning Doorway Vector Arrow */}
            <line
              x1={cx}
              y1={cy}
              x2={doorTipX}
              y2={doorTipY}
              stroke="#34D399"
              strokeWidth="2.2"
            />
            <circle cx={doorTipX} cy={doorTipY} r="4.5" fill="#34D399" />
          </svg>
        </div>

        <div className="sm:col-span-7 space-y-2 text-[11px]">
          <div className="bg-[#0A0E15] border border-emerald-500/40 rounded-sm p-2">
            <div className="text-[10px] text-slate-400">
              {isAr ? 'طبيعة المدخل المرصود' : 'Type d’accès probable'}
            </div>
            <div className="font-semibold text-emerald-300 mt-0.5">
              {isAr ? entrance.entry_type_ar : entrance.entry_type_fr}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5">
              <div className="text-[9.5px] text-slate-400">
                {isAr ? 'اتجاه الباب' : 'Azimut'}
              </div>
              <div className="font-mono font-semibold text-[#F0CC73] flex items-center gap-1 tabular-nums">
                <Compass className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>
                  {entrance.door_azimuth_deg}°{' '}
                  {isAr ? entrance.door_cardinal_ar : entrance.door_cardinal_fr}
                </span>
              </div>
            </div>
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5">
              <div className="text-[9.5px] text-slate-400">
                {isAr ? 'المسافة من المركز' : 'Distance'}
              </div>
              <div dir="ltr" className="font-mono font-semibold text-slate-100 tabular-nums">
                {entrance.door_distance_m.toFixed(1)} m
              </div>
            </div>
            <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5">
              <div className="text-[9.5px] text-slate-400">
                {isAr ? 'سمك الغلق/الردم' : 'Scellement'}
              </div>
              <div dir="ltr" className="font-mono font-semibold text-cyan-300 tabular-nums">
                ~{entrance.seal_thickness_m.toFixed(1)} m
              </div>
            </div>
          </div>

          {/* Exact Doorway GPS Coordinates */}
          <div className="bg-[#0A0E15] border border-[#1E2A3D] rounded-sm px-2 py-1.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[9.5px] text-slate-400">
                {isAr ? 'إحداثيات نقطة المدخل الدقيقة' : 'GPS exact du point d’entrée'}
              </div>
              <div dir="ltr" className="font-mono text-[11px] text-emerald-300 font-semibold tabular-nums">
                {entrance.door_lat.toFixed(6)}, {entrance.door_lon.toFixed(6)}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyDoorGps}
              className="px-2 py-1 bg-[#05070B] hover:bg-[#131B2A] border border-[#1E2A3D] rounded-[2px] text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedDoor ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span>{isAr ? 'نُسخ' : 'OK'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>{isAr ? 'نسخ' : 'Copier'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Field Approach Guidance */}
      <p className="text-[11px] text-slate-300 leading-relaxed bg-[#070A10] border border-[#1A2333] rounded-sm p-2.5">
        {isAr ? entrance.guidance_ar : entrance.guidance_fr}
      </p>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-[10px] text-slate-400 flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
          <span>
            {isAr
              ? 'تأكد ميدانياً بمحيط 360° بالأسياخ + قراءة الميل والجير'
              : 'Recouper sur place (tour 360° baguettes + pente & chaux)'}
          </span>
        </span>
        <button
          type="button"
          data-testid={`focus-entrance-btn-${cavity.id}`}
          onClick={() => onFocusEntrance(entrance.door_lat, entrance.door_lon, 20)}
          className="px-2.5 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/60 text-emerald-200 rounded-sm text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{isAr ? 'تحديد المدخل على الخريطة' : 'Zoom sur l’entrée'}</span>
        </button>
      </div>
    </div>
  );
};
