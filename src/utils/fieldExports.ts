import type { AnalysisResult, Language } from '../types/geospatial.ts';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a valid Google Earth KML 2.2 document containing the scan bounding polygon,
 * all confirmed Cavity targets (C-*), entrance waypoints, Gold/Silver Cache targets (T-*),
 * and Signature Match points (S-*).
 */
export function buildScanKml(result: AnalysisResult, lang: Language = 'ar'): string {
  const isAr = lang === 'ar';
  const region =
    (isAr
      ? result.caches.historical_context?.region_name_ar
      : result.caches.historical_context?.region_name_fr) || 'AtlasSat Maroc';
  const [west, south, east, north] = result.bbox;

  const cavityPlacemarks = result.cavities.targets.map((c) => {
    const depth = c.morphology
      ? `${c.morphology.est_depth_min_m.toFixed(1)}-${c.morphology.est_depth_max_m.toFixed(1)}m`
      : '1.5-3.0m';
    const desc = [
      `${isAr ? 'النوع' : 'Type'}: ${isAr ? c.subtype_ar : c.subtype_fr}`,
      `${isAr ? 'الثقة' : 'Confiance'}: ${c.confidence_pct.toFixed(1)}% (Z=${c.z_score})`,
      `${isAr ? 'العمق التقديري' : 'Profondeur'}: ${depth}`,
      `PALSAR-2: ${c.sensors.palsar_db.toFixed(1)} dB | TPI: ${(c.sensors.tpi_m ?? 0).toFixed(2)}m`,
      c.entrance_analysis
        ? `${isAr ? 'المدخل المرجح' : 'Entrée probable'}: ${c.entrance_analysis.door_lat.toFixed(6)}, ${c.entrance_analysis.door_lon.toFixed(6)} (${c.entrance_analysis.door_azimuth_deg}°)`
        : '',
    ]
      .filter(Boolean)
      .join('\n');

    return `      <Placemark>
        <name>${escapeXml(`${c.id} · ${c.confidence_pct.toFixed(0)}%`)}</name>
        <styleUrl>#cavityStyle</styleUrl>
        <description>${escapeXml(desc)}</description>
        <Point><coordinates>${c.lon.toFixed(6)},${c.lat.toFixed(6)},${c.elevation_m.toFixed(1)}</coordinates></Point>
      </Placemark>`;
  });

  const cachePlacemarks = result.caches.targets.map((t) => {
    const pm = t.precious_metals;
    const depth = t.morphology
      ? `${t.morphology.est_depth_min_m.toFixed(1)}-${t.morphology.est_depth_max_m.toFixed(1)}m`
      : '1.4-2.8m';
    const desc = [
      `${isAr ? 'التصنيف' : 'Classe'}: ${pm ? (isAr ? pm.label_ar : pm.label_fr) : isAr ? t.subtype_ar : t.subtype_fr}`,
      pm
        ? `Au: ${pm.gold_score_pct}% | Ag: ${pm.silver_score_pct}% | Iron Risk: ${pm.iron_false_positive_risk_pct}% | Margin: ±${pm.estimated_error_margin_pct}%`
        : '',
      `${isAr ? 'العمق التقديري' : 'Profondeur'}: ${depth}`,
      pm ? (isAr ? pm.xtrem_gold_silver_protocol_ar : pm.xtrem_gold_silver_protocol_fr) : '',
    ]
      .filter(Boolean)
      .join('\n');

    return `      <Placemark>
        <name>${escapeXml(`${t.id}${pm ? ` · Au ${pm.gold_score_pct}% / Ag ${pm.silver_score_pct}%` : ''}`)}</name>
        <styleUrl>#cacheStyle</styleUrl>
        <description>${escapeXml(desc)}</description>
        <Point><coordinates>${t.lon.toFixed(6)},${t.lat.toFixed(6)},${t.sensors.elevation_m.toFixed(1)}</coordinates></Point>
      </Placemark>`;
  });

  const matchPlacemarks = (result.signature_match?.matches ?? []).map((m) => {
    return `      <Placemark>
        <name>${escapeXml(`${m.id} · ${m.similarity_pct.toFixed(0)}% (${m.closest_ref_id})`)}</name>
        <styleUrl>#matchStyle</styleUrl>
        <description>${escapeXml(isAr ? m.explanation_ar : m.explanation_fr)}</description>
        <Point><coordinates>${m.lon.toFixed(6)},${m.lat.toFixed(6)},${m.elevation_m.toFixed(1)}</coordinates></Point>
      </Placemark>`;
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>${escapeXml(`AtlasSat Maroc — ${region}`)}</name>
    <description>${escapeXml(`Precision: ${result.precision_mode} | Anti-Decalage: ±${(result.filtering.coregistration?.residual_shift_m ?? 0.45).toFixed(2)}m`)}</description>
    <Style id="zonePoly">
      <LineStyle><color>ff3aa4d4</color><width>2.5</width></LineStyle>
      <PolyStyle><color>223aa4d4</color></PolyStyle>
    </Style>
    <Style id="cavityStyle">
      <IconStyle><color>ff0b9ef5</color><scale>1.1</scale></IconStyle>
    </Style>
    <Style id="cacheStyle">
      <IconStyle><color>ff51c4f5</color><scale>1.2</scale></IconStyle>
    </Style>
    <Style id="matchStyle">
      <IconStyle><color>ff81b910</color><scale>1.0</scale></IconStyle>
    </Style>
    <Placemark>
      <name>${escapeXml(isAr ? 'نطاق المسح الفضائي' : 'Zone de Scan')}</name>
      <styleUrl>#zonePoly</styleUrl>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>
              ${west.toFixed(6)},${south.toFixed(6)},0
              ${east.toFixed(6)},${south.toFixed(6)},0
              ${east.toFixed(6)},${north.toFixed(6)},0
              ${west.toFixed(6)},${north.toFixed(6)},0
              ${west.toFixed(6)},${south.toFixed(6)},0
            </coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
    <Folder>
      <name>${escapeXml(isAr ? 'القسم أ — الفراغات والمطامير' : 'Volet A — Cavités & Silos')}</name>
${cavityPlacemarks.join('\n')}
    </Folder>
    <Folder>
      <name>${escapeXml(isAr ? 'القسم ب — الدفائن (الذهب والفضة)' : 'Volet B — Caches Or & Argent')}</name>
${cachePlacemarks.join('\n')}
    </Folder>
    <Folder>
      <name>${escapeXml(isAr ? 'القسم ج — مطابقة البصمة' : 'Volet C — Empreintes')}</name>
${matchPlacemarks.join('\n')}
    </Folder>
  </Document>
</kml>`;
}

/**
 * Generates a standard GPX 1.1 file compatible with Garmin / handheld GPS devices and mobile field apps.
 */
export function buildScanGpx(result: AnalysisResult, lang: Language = 'ar'): string {
  const isAr = lang === 'ar';
  const nowIso = new Date().toISOString();
  const wpts: string[] = [];

  for (const c of result.cavities.targets) {
    wpts.push(`  <wpt lat="${c.lat.toFixed(6)}" lon="${c.lon.toFixed(6)}">
    <ele>${c.elevation_m.toFixed(1)}</ele>
    <name>${escapeXml(c.id)}</name>
    <desc>${escapeXml(`${isAr ? c.subtype_ar : c.subtype_fr} | ${c.confidence_pct.toFixed(1)}%`)}</desc>
    <type>Cavity</type>
  </wpt>`);
    if (c.entrance_analysis) {
      wpts.push(`  <wpt lat="${c.entrance_analysis.door_lat.toFixed(6)}" lon="${c.entrance_analysis.door_lon.toFixed(6)}">
    <ele>${c.elevation_m.toFixed(1)}</ele>
    <name>${escapeXml(`${c.id}-DOOR`)}</name>
    <desc>${escapeXml(`${isAr ? 'مدخل محتمل' : 'Entrée'} ${c.entrance_analysis.door_azimuth_deg}°`)}</desc>
    <type>Entrance</type>
  </wpt>`);
    }
  }

  for (const t of result.caches.targets) {
    const pm = t.precious_metals;
    wpts.push(`  <wpt lat="${t.lat.toFixed(6)}" lon="${t.lon.toFixed(6)}">
    <ele>${t.sensors.elevation_m.toFixed(1)}</ele>
    <name>${escapeXml(t.id)}</name>
    <desc>${escapeXml(pm ? `Au ${pm.gold_score_pct}% Ag ${pm.silver_score_pct}% | ±${pm.estimated_error_margin_pct}% | ${isAr ? pm.label_ar : pm.label_fr}` : isAr ? t.subtype_ar : t.subtype_fr)}</desc>
    <type>PreciousMetalCache</type>
  </wpt>`);
  }

  for (const m of result.signature_match?.matches ?? []) {
    wpts.push(`  <wpt lat="${m.lat.toFixed(6)}" lon="${m.lon.toFixed(6)}">
    <ele>${m.elevation_m.toFixed(1)}</ele>
    <name>${escapeXml(m.id)}</name>
    <desc>${escapeXml(`${m.similarity_pct.toFixed(1)}% (${m.closest_ref_id})`)}</desc>
    <type>SignatureMatch</type>
  </wpt>`);
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="AtlasSat Maroc" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata>
    <name>${escapeXml(isAr ? 'أطلس سات المغرب — نقاط الميدان' : 'AtlasSat Maroc — Waypoints Terrain')}</name>
    <time>${nowIso}</time>
  </metadata>
${wpts.join('\n')}
</gpx>`;
}

/**
 * Generates a clean, self-contained printable HTML field dossier for PDF export via browser print dialog.
 */
export function buildPrintableDossierHtml(result: AnalysisResult, lang: Language = 'ar'): string {
  const isAr = lang === 'ar';
  const dir = isAr ? 'rtl' : 'ltr';
  const region =
    (isAr
      ? result.caches.historical_context?.region_name_ar
      : result.caches.historical_context?.region_name_fr) || 'Maroc';
  const centerLat = ((result.bbox[1] + result.bbox[3]) / 2).toFixed(6);
  const centerLon = ((result.bbox[0] + result.bbox[2]) / 2).toFixed(6);
  const coreg = result.filtering.coregistration;

  const cacheRows = result.caches.targets
    .map((t) => {
      const pm = t.precious_metals;
      const c5 = t.field_brief?.multispectral_metrics?.convergence_5;
      return `<tr>
        <td><strong>${escapeHtml(t.id)}</strong></td>
        <td dir="ltr">${t.lat.toFixed(6)}, ${t.lon.toFixed(6)}</td>
        <td>${pm ? `Au ${pm.gold_score_pct}% / Ag ${pm.silver_score_pct}%` : `${t.anomaly_strength_pct}%`}</td>
        <td>${pm ? `${pm.iron_false_positive_risk_pct}%` : '—'}</td>
        <td>${c5 ? `${c5.grade} (${c5.indicators_converged}/5)` : '—'}</td>
        <td>${t.morphology ? `${t.morphology.est_depth_min_m.toFixed(1)}–${t.morphology.est_depth_max_m.toFixed(1)}m` : '—'}</td>
        <td>${escapeHtml(pm ? (isAr ? pm.xtrem_gold_silver_protocol_ar : pm.xtrem_gold_silver_protocol_fr) : '')}</td>
      </tr>`;
    })
    .join('\n');

  const cavityRows = result.cavities.targets
    .map((c) => {
      return `<tr>
        <td><strong>${escapeHtml(c.id)}</strong></td>
        <td dir="ltr">${c.lat.toFixed(6)}, ${c.lon.toFixed(6)}</td>
        <td>${escapeHtml(isAr ? c.subtype_ar : c.subtype_fr)}</td>
        <td>${c.confidence_pct.toFixed(1)}%</td>
        <td>${c.morphology ? `${c.morphology.est_depth_min_m.toFixed(1)}–${c.morphology.est_depth_max_m.toFixed(1)}m` : '—'}</td>
        <td dir="ltr">${c.entrance_analysis ? `${c.entrance_analysis.door_lat.toFixed(6)}, ${c.entrance_analysis.door_lon.toFixed(6)} (${c.entrance_analysis.door_azimuth_deg}°)` : '—'}</td>
      </tr>`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(`AtlasSat Maroc — ${region}`)}</title>
  <style>
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #0f172a; margin: 24px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 6px; color: #1e293b; border-bottom: 2px solid #b45309; padding-bottom: 8px; }
    h2 { font-size: 14px; margin: 18px 0 8px; color: #92400e; text-transform: uppercase; }
    .meta { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px; font-size: 12px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-bottom: 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: start; vertical-align: top; }
    th { background: #0f172a; color: #f8fafc; }
    .note { background: #fffbeb; border: 1px solid #f59e0b; padding: 10px; font-size: 11px; margin-top: 12px; }
    @media print { body { margin: 12px; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(isAr ? `تقرير الميدان العلمي — أطلس سات المغرب (${region})` : `Dossier Terrain Scientifique — AtlasSat Maroc (${region})`)}</h1>
  <div class="meta">
    <div><strong>${isAr ? 'المركز GPS:' : 'Centre GPS :'}</strong> <span dir="ltr">${centerLat}, ${centerLon}</span></div>
    <div><strong>${isAr ? 'الدقة والتصحيح:' : 'Précision & Calage :'}</strong> ${escapeHtml(result.precision_mode)} · ±${(coreg?.residual_shift_m ?? 0.45).toFixed(2)}m</div>
    <div><strong>${isAr ? 'تاريخ التقرير:' : 'Date :'}</strong> <span dir="ltr">${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC</span></div>
  </div>

  <h2>${isAr ? 'القسم ب — أهداف الدفائن (الذهب Au والفضة Ag) وبروتوكول XP Xtrem Hunter' : 'Volet B — Caches Or (Au) & Argent (Ag) & Protocole XP Xtrem Hunter'}</h2>
  <table>
    <thead>
      <tr>
        <th>ID</th>
        <th>GPS</th>
        <th>Au / Ag</th>
        <th>${isAr ? 'خطر حديد' : 'Risque Fer'}</th>
        <th>Z-Score 5x</th>
        <th>${isAr ? 'العمق' : 'Prof.'}</th>
        <th>${isAr ? 'ضبط XP Xtrem Hunter' : 'Réglage XP Xtrem Hunter'}</th>
      </tr>
    </thead>
    <tbody>${cacheRows || `<tr><td colspan="7">${isAr ? 'لا توجد بؤر دفائن مؤكدة' : 'Aucune cache confirmée'}</td></tr>`}</tbody>
  </table>

  <h2>${isAr ? 'القسم أ — الفراغات والمطامير والمداخل المرجحة' : 'Volet A — Cavités, Silos & Entrées Probables'}</h2>
  <table>
    <thead>
      <tr>
        <th>ID</th>
        <th>GPS</th>
        <th>${isAr ? 'التصنيف' : 'Type'}</th>
        <th>${isAr ? 'الثقة' : 'Confiance'}</th>
        <th>${isAr ? 'العمق' : 'Prof.'}</th>
        <th>${isAr ? 'إحداثيات المدخل' : 'Coordonnées Entrée'}</th>
      </tr>
    </thead>
    <tbody>${cavityRows || `<tr><td colspan="6">${isAr ? 'لا توجد فراغات مؤكدة' : 'Aucune cavité confirmée'}</td></tr>`}</tbody>
  </table>

  <div class="note">
    <strong>${isAr ? 'ملاحظة علمية ميدانية:' : 'Note scientifique terrain :'}</strong>
    ${escapeHtml(isAr ? result.disclaimer_ar : result.disclaimer_fr)}
  </div>
</body>
</html>`;
}

export function triggerTextDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Prints the formatted PDF dossier using a hidden same-origin iframe (avoids window.open popup blocks inside iframes).
 */
export function printHtmlDossier(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const docRef = iframe.contentWindow?.document;
  if (!docRef) {
    document.body.removeChild(iframe);
    return;
  }
  docRef.open();
  docRef.write(html);
  docRef.close();
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) document.body.removeChild(iframe);
      }, 1500);
    }
  }, 250);
}
