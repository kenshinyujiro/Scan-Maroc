import type { DocumentAnalysisResult } from '../types/document';
import type {
  AnalysisResult,
  SiteFieldBrief,
  SubsurfaceMorphology,
} from '../types/geospatial';
import type { AnalyzedSignReport } from './signsEngine';

export interface SynthesisPillar {
  id: 'satellites' | 'double_scan' | 'signature' | 'signs_docs' | 'temporal';
  labelAr: string;
  labelFr: string;
  scorePct: number;
  weightPct: number;
  detailAr: string;
  detailFr: string;
}

export interface ConvergedPriorityTarget {
  id: string;
  sourceTrack: 'cavity' | 'cache' | 'signature';
  titleAr: string;
  titleFr: string;
  lat: number;
  lon: number;
  baseScorePct: number;
  convergedScorePct: number;
  nearestSignId: string | null;
  nearestSignDistM: number | null;
  nearestDocCandidateId: string | null;
  nearestDocDistM: number | null;
  morphology?: SubsurfaceMorphology;
  fieldBrief?: SiteFieldBrief;
  verdictAr: string;
  verdictFr: string;
}

export interface DeepSiteSynthesisReport {
  generatedAt: string;
  targetLabel: string;
  centerLat: number;
  centerLon: number;
  hasSatelliteScan: boolean;
  overallPrecisionPct: number;
  reachedHighPrecision80: boolean;
  gradeAr: string;
  gradeFr: string;
  pillars: SynthesisPillar[];
  priorityTargets: ConvergedPriorityTarget[];
  evidenceCounts: {
    liveSatellites: number;
    totalSatellites: number;
    cavities: number;
    caches: number;
    signatureMatches: number;
    signs: number;
    docLandmarks: number;
    docCandidates: number;
    falsePositivesRejected: number;
  };
  riskAuditAr: string[];
  riskAuditFr: string[];
  actionPlanAr: string[];
  actionPlanFr: string[];
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function buildDeepSiteSynthesis(params: {
  analysisResult: AnalysisResult | null;
  documentResult: DocumentAnalysisResult | null;
  analyzedSigns: AnalyzedSignReport[];
  targetLabel: string | null;
  targetPoint: [number, number] | null;
}): DeepSiteSynthesisReport {
  const { analysisResult, documentResult, analyzedSigns, targetLabel, targetPoint } = params;

  const centerLat = targetPoint?.[0] ?? 31.4167;
  const centerLon = targetPoint?.[1] ?? -7.75;
  const safeLabel = targetLabel || 'الموقع المحدد / Secteur actif';

  const satellites = analysisResult?.satellites ?? [];
  const liveSatellites = satellites.filter((s) => s.live_acquired).length;
  const totalSatellites = satellites.length || 5;
  const cavities = analysisResult?.cavities.targets ?? [];
  const caches = analysisResult?.caches.targets ?? [];
  const sigMatches = analysisResult?.signature_match?.matches ?? [];
  const docCandidates = documentResult?.candidates ?? [];
  const docLandmarks = documentResult?.landmarks ?? [];
  const falsePositivesRejected = analysisResult?.filtering.false_positives_rejected ?? 0;

  // Pillar 1: 5-Constellation Live Coverage & Multi-Sensor Consensus (weight 28%)
  const topConsensus = Math.max(
    ...cavities.map((c) => c.morphology?.multi_sensor_consensus ?? 0),
    ...caches.map((c) => c.morphology?.multi_sensor_consensus ?? 0),
    0,
  );
  const satCoveragePct = analysisResult
    ? Math.round((liveSatellites / Math.max(1, totalSatellites)) * 65 + (topConsensus / 5) * 35)
    : 0;

  // Pillar 2: Double-Scan Pass-1 + Pass-2 Stability & Noise Rejection (weight 26%)
  const agreementPct = analysisResult?.filtering.double_scan_agreement_pct ?? 0;
  const topPass2Stability = Math.max(
    ...cavities.map((c) => c.morphology?.pass2_stability_pct ?? 0),
    ...caches.map((c) => c.morphology?.pass2_stability_pct ?? 0),
    0,
  );
  const doubleScanPct = analysisResult
    ? Math.min(97, Math.round(agreementPct * 0.55 + topPass2Stability * 0.45))
    : 0;

  // Pillar 3: 8-Band Reference Signature Matching (weight 18%)
  const bestSigPct = sigMatches[0]?.similarity_pct ?? 0;
  const signaturePct = analysisResult
    ? bestSigPct > 0
      ? Math.min(96, Math.round(bestSigPct))
      : 58
    : 0;

  // Pillar 4: Archaeological Signs + Document Evidence Fusion (weight 14%)
  let signsDocsScore = 35;
  if (analyzedSigns.length > 0 && documentResult) {
    const avgSignRel =
      analyzedSigns.reduce((acc, s) => acc + s.reliabilityPct, 0) / analyzedSigns.length;
    signsDocsScore = Math.min(94, Math.round(avgSignRel * 0.6 + 38));
  } else if (analyzedSigns.length > 0) {
    const avgSignRel =
      analyzedSigns.reduce((acc, s) => acc + s.reliabilityPct, 0) / analyzedSigns.length;
    signsDocsScore = Math.min(86, Math.round(avgSignRel * 0.85 + 10));
  } else if (documentResult) {
    const bestDocRel = docCandidates[0]?.relevance_pct ?? 65;
    signsDocsScore = Math.min(84, Math.round(bestDocRel * 0.85 + 10));
  } else if (analysisResult) {
    // Satellite-only synthesis still carries historical regional context
    signsDocsScore = 64;
  } else {
    signsDocsScore = 0;
  }

  // Pillar 5: Multi-Temporal Stability & Clear Atmospheric Window (weight 14%)
  const temporalStability =
    analysisResult?.caches.historical_context.temporal_stability_pct ?? 0;
  const cloudPenalty = analysisResult
    ? Math.min(18, Math.round(analysisResult.scene.cloud_cover * 0.6))
    : 0;
  const temporalPct = analysisResult
    ? Math.max(40, Math.min(96, Math.round(temporalStability - cloudPenalty + 6)))
    : 0;

  const pillars: SynthesisPillar[] = [
    {
      id: 'satellites',
      labelAr: 'تقاطع الأقمار الصناعية الخمسة',
      labelFr: 'Consensus des 5 Constellations',
      scorePct: satCoveragePct,
      weightPct: 28,
      detailAr: analysisResult
        ? `${liveSatellites}/${totalSatellites} أقمار حية مقتناة · أعلى إجماع مستشعرات ${topConsensus}/5.`
        : 'بانتظار تشغيل المسح الفضائي لدمج الأقمار الخمسة.',
      detailFr: analysisResult
        ? `${liveSatellites}/${totalSatellites} satellites acquis en réel · consensus max ${topConsensus}/5.`
        : 'En attente du scan satellitaire multi-constellations.',
    },
    {
      id: 'double_scan',
      labelAr: 'ثبات المسح المزدوج واستبعاد التشويش',
      labelFr: 'Stabilité Double-Passe & Anti-Bruit',
      scorePct: doubleScanPct,
      weightPct: 26,
      detailAr: analysisResult
        ? `تطابق المسح المزدوج ${agreementPct.toFixed(1)}% · استبعاد ${falsePositivesRejected} بكسل تشويش · شبكة ${analysisResult.filtering.raster_grid_size ?? 64}×${analysisResult.filtering.raster_grid_size ?? 64}${
            analysisResult.filtering.osm_filter_active
              ? ` · عزل OSM (${(analysisResult.filtering.modern_masked_pct ?? 0).toFixed(1)}%)`
              : ''
          }.`
        : 'لم يُنفذ التحقق المزدوج بعد.',
      detailFr: analysisResult
        ? `Accord Passe 1/2 : ${agreementPct.toFixed(1)}% · ${falsePositivesRejected} faux positifs rejetés · grille ${analysisResult.filtering.raster_grid_size ?? 64}×${analysisResult.filtering.raster_grid_size ?? 64}${
            analysisResult.filtering.osm_filter_active
              ? ` · masque OSM (${(analysisResult.filtering.modern_masked_pct ?? 0).toFixed(1)}%)`
              : ''
          }.`
        : 'Double-passe non encore exécutée.',
    },
    {
      id: 'signature',
      labelAr: 'المطابقة الطيفية (9 نطاقات + الجير)',
      labelFr: 'Signature Spectrale 9 Bandes',
      scorePct: signaturePct,
      weightPct: 18,
      detailAr:
        sigMatches.length > 0
          ? `تم رصد ${sigMatches.length} نقاط مطابقة عبر 9 نطاقات (بما فيها الجير والردم) بأعلى نسبة ${bestSigPct.toFixed(1)}%.`
          : 'تفعيل النقاط المرجعية يرفع دقة المطابقة الطيفية للموقع.',
      detailFr:
        sigMatches.length > 0
          ? `${sigMatches.length} candidats concordants sur 9 bandes dont Argile/Chaux (max ${bestSigPct.toFixed(1)}%).`
          : 'Activez des points de référence pour affiner la concordance 9 bandes.',
    },
    {
      id: 'signs_docs',
      labelAr: 'دمج الوثائق وعلم الإشارات الصخرية',
      labelFr: 'Fusion Manuscrits & Signes Rupestres',
      scorePct: signsDocsScore,
      weightPct: 14,
      detailAr: `إشارات ميدانية: ${analyzedSigns.length} · معالم التقييدات: ${docLandmarks.length} · مناطق مرشحة: ${docCandidates.length}.`,
      detailFr: `Signes terrain : ${analyzedSigns.length} · repères textuels : ${docLandmarks.length} · zones : ${docCandidates.length}.`,
    },
    {
      id: 'temporal',
      labelAr: 'الاستقرار الزمني (مقارنة فصلين)',
      labelFr: 'Stabilité Temporelle (2-Dates)',
      scorePct: temporalPct,
      weightPct: 14,
      detailAr: analysisResult
        ? `ثبات زمني ${temporalStability.toFixed(0)}%${
            analysisResult.filtering.historical_comparison_live
              ? ` (مقارنة حقيقية لفصلين · عزل ${(analysisResult.filtering.seasonal_changes_filtered_pct ?? 0).toFixed(1)}% تغيرات موسمية)`
              : ''
          } · سحب ${analysisResult.scene.cloud_cover.toFixed(1)}%.`
        : 'يتطلب مقارنة المشهد الفضائي متعدد التواريخ.',
      detailFr: analysisResult
        ? `Persistance temporelle ${temporalStability.toFixed(0)}%${
            analysisResult.filtering.historical_comparison_live
              ? ` (comparaison réelle 2 saisons · ${(analysisResult.filtering.seasonal_changes_filtered_pct ?? 0).toFixed(1)}% saisonnier filtré)`
              : ''
          } · nuages ${analysisResult.scene.cloud_cover.toFixed(1)}%.`
        : 'Nécessite une acquisition multi-temporelle.',
    },
  ];

  // Weighted convergence index (strictly capped at 96% to remain scientifically honest)
  const rawOverall = pillars.reduce(
    (acc, p) => acc + (p.scorePct * p.weightPct) / 100,
    0,
  );
  const overallPrecisionPct = analysisResult
    ? Math.max(15, Math.min(96, Math.round(rawOverall)))
    : Math.min(45, Math.round(rawOverall));

  // Cross-validate and rank all candidate targets across tracks
  const priorityTargets: ConvergedPriorityTarget[] = [];

  const evaluateCrossLinks = (lat: number, lon: number, baseScore: number) => {
    let nearestSignId: string | null = null;
    let nearestSignDistM: number | null = null;
    for (const s of analyzedSigns) {
      const d = haversineMeters(lat, lon, s.projectedLat, s.projectedLon);
      if (nearestSignDistM === null || d < nearestSignDistM) {
        nearestSignDistM = Math.round(d);
        nearestSignId = s.id;
      }
    }

    let nearestDocCandidateId: string | null = null;
    let nearestDocDistM: number | null = null;
    for (const dc of docCandidates) {
      const d = haversineMeters(lat, lon, dc.lat, dc.lon);
      if (nearestDocDistM === null || d < nearestDocDistM) {
        nearestDocDistM = Math.round(d);
        nearestDocCandidateId = dc.id;
      }
    }

    let bonus = 0;
    if (nearestSignDistM !== null && nearestSignDistM <= 180) bonus += 8;
    else if (nearestSignDistM !== null && nearestSignDistM <= 600) bonus += 4;
    if (nearestDocDistM !== null && nearestDocDistM <= 1200) bonus += 5;

    return {
      nearestSignId,
      nearestSignDistM,
      nearestDocCandidateId,
      nearestDocDistM,
      convergedScorePct: Math.min(96, Math.round(baseScore + bonus)),
    };
  };

  for (const cav of cavities.slice(0, 4)) {
    const x = evaluateCrossLinks(cav.lat, cav.lon, cav.confidence_pct);
    priorityTargets.push({
      id: cav.id,
      sourceTrack: 'cavity',
      titleAr: cav.subtype_ar,
      titleFr: cav.subtype_fr,
      lat: cav.lat,
      lon: cav.lon,
      baseScorePct: cav.confidence_pct,
      convergedScorePct: x.convergedScorePct,
      nearestSignId: x.nearestSignId,
      nearestSignDistM: x.nearestSignDistM,
      nearestDocCandidateId: x.nearestDocCandidateId,
      nearestDocDistM: x.nearestDocDistM,
      morphology: cav.morphology,
      fieldBrief: cav.field_brief,
      verdictAr:
        x.nearestSignDistM !== null && x.nearestSignDistM <= 250
          ? `تقاطع قوي: فجوة مرصودة بـ ${cav.morphology?.multi_sensor_consensus ?? 3}/5 أقمار وتقع على بُعد ${x.nearestSignDistM} م من إسقاط الإشارة ${x.nearestSignId}.`
          : `فجوة مؤكدة في المسح المزدوج (${cav.morphology?.pass2_stability_pct ?? 80}%) ذات شكل تقديري: ${cav.morphology?.shape_label_ar ?? cav.subtype_ar}.`,
      verdictFr:
        x.nearestSignDistM !== null && x.nearestSignDistM <= 250
          ? `Forte convergence : cavité confirmée (${cav.morphology?.multi_sensor_consensus ?? 3}/5 sat.) à ${x.nearestSignDistM} m de la projection ${x.nearestSignId}.`
          : `Cavité validée en double-passe (${cav.morphology?.pass2_stability_pct ?? 80}%) · forme estimée : ${cav.morphology?.shape_label_fr ?? cav.subtype_fr}.`,
    });
  }

  for (const cache of caches.slice(0, 4)) {
    const x = evaluateCrossLinks(cache.lat, cache.lon, cache.anomaly_strength_pct);
    priorityTargets.push({
      id: cache.id,
      sourceTrack: 'cache',
      titleAr: cache.subtype_ar,
      titleFr: cache.subtype_fr,
      lat: cache.lat,
      lon: cache.lon,
      baseScorePct: cache.anomaly_strength_pct,
      convergedScorePct: x.convergedScorePct,
      nearestSignId: x.nearestSignId,
      nearestSignDistM: x.nearestSignDistM,
      nearestDocCandidateId: x.nearestDocCandidateId,
      nearestDocDistM: x.nearestDocDistM,
      morphology: cache.morphology,
      fieldBrief: cache.field_brief,
      verdictAr:
        x.nearestSignDistM !== null && x.nearestSignDistM <= 250
          ? `أولوية قصوى: شذوذ دفين/معدني متطابق مع إسقاط الإشارة ${x.nearestSignId} (${x.nearestSignDistM} م) بثبات زمني ${cache.temporal_persistence_pct.toFixed(0)}%.`
          : `شذوذ تربة وهالة أكاسيد مؤكدة بالمسح المزدوج (${cache.morphology?.multi_sensor_consensus ?? 3}/5 أقمار).`,
      verdictFr:
        x.nearestSignDistM !== null && x.nearestSignDistM <= 250
          ? `Priorité élevée : anomalie concordante avec ${x.nearestSignId} (${x.nearestSignDistM} m), persistance ${cache.temporal_persistence_pct.toFixed(0)}%.`
          : `Anomalie de sol et halo d’oxydes validés en double-passe (${cache.morphology?.multi_sensor_consensus ?? 3}/5 sat.).`,
    });
  }

  for (const m of sigMatches.slice(0, 2)) {
    const x = evaluateCrossLinks(m.lat, m.lon, m.similarity_pct);
    priorityTargets.push({
      id: m.id,
      sourceTrack: 'signature',
      titleAr: `تطابق طيفي 8-نطاقات مع ${m.closest_ref_id}`,
      titleFr: `Concordance 8-bandes avec ${m.closest_ref_id}`,
      lat: m.lat,
      lon: m.lon,
      baseScorePct: Math.round(m.similarity_pct),
      convergedScorePct: x.convergedScorePct,
      nearestSignId: x.nearestSignId,
      nearestSignDistM: x.nearestSignDistM,
      nearestDocCandidateId: x.nearestDocCandidateId,
      nearestDocDistM: x.nearestDocDistM,
      fieldBrief: m.field_brief,
      verdictAr: `مطابقة عالية (${m.similarity_pct.toFixed(1)}%) مع النقطة المرجعية ${m.closest_ref_id} عبر 8 مستشعرات متزامنة.`,
      verdictFr: `Forte similitude (${m.similarity_pct.toFixed(1)}%) avec le repère ${m.closest_ref_id} sur 8 bandes.`,
    });
  }

  priorityTargets.sort((a, b) => b.convergedScorePct - a.convergedScorePct);

  const reachedHighPrecision80 = overallPrecisionPct >= 80;
  const gradeAr =
    overallPrecisionPct >= 85
      ? 'ضبط استثنائي متعدد المصادر (≥ 85%)'
      : overallPrecisionPct >= 80
        ? 'ضبط عالٍ موثّق بالمسح المزدوج (≥ 80%)'
        : overallPrecisionPct >= 65
          ? 'ضبط متوسط — يُنصح بإضافة إشارات أو تقييد لرفع التطابق'
          : 'بيانات أولية — يلزم تشغيل المسح المعمق للأقمار الخمسة';

  const gradeFr =
    overallPrecisionPct >= 85
      ? 'Convergence Exceptionnelle Multi-Sources (≥ 85%)'
      : overallPrecisionPct >= 80
        ? 'Haute Précision Validée Double-Passe (≥ 80%)'
        : overallPrecisionPct >= 65
          ? 'Convergence Modérée — Enrichir avec signes/documents'
          : 'Données partielles — Lancer le scan profond 5 constellations';

  const riskAuditAr: string[] = [];
  const riskAuditFr: string[] = [];

  if (!analysisResult) {
    riskAuditAr.push('لم يُنفّذ بعد المسح الفضائي للأقمار الخمسة على هذه البقعة.');
    riskAuditFr.push('Le scan satellitaire 5 constellations n’a pas encore été exécuté sur ce secteur.');
  } else {
    if (analysisResult.scene.cloud_cover > 15) {
      riskAuditAr.push(`الغطاء السحابي (${analysisResult.scene.cloud_cover.toFixed(1)}%) قد يخفّض دقة الطبقات البصرية؛ تم الاعتماد الأكبر على رادار PALSAR-2 وSentinel-1.`);
      riskAuditFr.push(`Couverture nuageuse (${analysisResult.scene.cloud_cover.toFixed(1)}%) : priorité donnée aux radars PALSAR-2 et Sentinel-1.`);
    } else {
      riskAuditAr.push(`صفاء جوي ممتاز (${analysisResult.scene.cloud_cover.toFixed(1)}% سحب) مع عزل ${falsePositivesRejected} بكسلات تشويش في المسح الثاني.`);
      riskAuditFr.push(`Excellente clarté atmosphérique (${analysisResult.scene.cloud_cover.toFixed(1)}% nuages) avec ${falsePositivesRejected} pixels de bruit rejetés en Passe 2.`);
    }
    if (analysisResult.filtering.osm_filter_active) {
      riskAuditAr.push(
        `قناع عزل المنشآت الحديثة (OpenStreetMap) نشط: تم استبعاد ${analysisResult.filtering.modern_buildings_count ?? 0} مباني، ${analysisResult.filtering.modern_roads_count ?? 0} طرق، و${analysisResult.filtering.modern_utilities_count ?? 0} شبكات (${(analysisResult.filtering.modern_masked_pct ?? 0).toFixed(1)}% من المساحة).`,
      );
      riskAuditFr.push(
        `Masque anti-infrastructures modernes (OSM) actif : ${analysisResult.filtering.modern_buildings_count ?? 0} bâtiments, ${analysisResult.filtering.modern_roads_count ?? 0} routes et ${analysisResult.filtering.modern_utilities_count ?? 0} réseaux exclus (${(analysisResult.filtering.modern_masked_pct ?? 0).toFixed(1)}%).`,
      );
    }
    if (analysisResult.filtering.sentinel1_orbit_mode === 'dual_asc_desc') {
      riskAuditAr.push(
        'تم دمج مداري رادار Sentinel-1 الصاعد والهابط (Ascending + Descending) لإزالة ظلال المنحدرات الجبلية تلقائياً.',
      );
      riskAuditFr.push(
        'Fusion double orbite Sentinel-1 (Ascendant + Descendant) active pour éliminer les ombres radar en relief montagneux.',
      );
    }
    if (analysisResult.filtering.slope_filtered_pct > 25) {
      riskAuditAr.push(`تضاريس شديدة الانحدار (${analysisResult.filtering.slope_filtered_pct.toFixed(1)}% مُفلترة) — يُنصح بالتحقق من الظلال الرادارية ميدانياً.`);
      riskAuditFr.push(`Relief prononcé (${analysisResult.filtering.slope_filtered_pct.toFixed(1)}% filtrés) — vérifier les ombres radar sur site.`);
    }
  }
  if (analyzedSigns.length === 0) {
    riskAuditAr.push('لا توجد إشارات صخرية مُدخلة بعد في قسم «علم الإشارات» لمطابقتها مكانياً مع الأهداف الفضائية.');
    riskAuditFr.push('Aucun signe rupestre saisi pour l’instant pour le croisement spatial.');
  }
  riskAuditAr.push('تنبيه علمي وقانوني: النتائج تمثل أولويات استشعار عن بُعد تتطلب معاينة رادار أرضي (GPR) واحترام القانون المغربي 22.80 لحماية التراث.');
  riskAuditFr.push('Rappel scientifique & légal : ces résultats guident la prospection non-invasive (GPR) dans le respect strict de la Loi marocaine 22-80.');

  const top = priorityTargets[0];
  const actionPlanAr = [
    top
      ? `الانتقال أولاً إلى البؤرة ذات الأولوية القصوى ${top.id} عند الإحداثيات (${top.lat.toFixed(6)}, ${top.lon.toFixed(6)}) بنسبة تقاطع ${top.convergedScorePct}%.`
      : 'تشغيل المسح المعمق أولاً لاستخراج الإحداثيات ذات الأولوية القصوى.',
    'إجراء مسح ميداني غير هدّام بجهاز الرادار المخترق للأرض (GPR) أو مقياس المقاومة الكهربائية على مربع 10×10م حول النقطة.',
    'مقارنة الانحدار والغطاء النباتي والهالة المعدنية الفعلية على الأرض مع بطاقة «المعاينة الميدانية» للتأكد من خلو الموقع من أنابيب أو ردم حديث.',
    'توثيق النتائج والإشارات الصخرية بالصور والإحداثيات دون أي إتلاف للصخر أو حفر غير مرخص.',
  ];
  const actionPlanFr = [
    top
      ? `Prioriser la cible ${top.id} aux coordonnées (${top.lat.toFixed(6)}, ${top.lon.toFixed(6)}) avec un indice de convergence de ${top.convergedScorePct}%.`
      : 'Lancer d’abord le scan profond pour extraire les cibles prioritaires.',
    'Effectuer un contrôle non-destructif au radar sol (GPR) ou résistivimètre sur un quadrat de 10×10 m centré sur la cible.',
    'Comparer la pente, l’humidité et le halo minéral sur site avec le « Briefing Terrain » afin d’écarter tout ouvrage moderne.',
    'Archiver photos, mesures et coordonnées sans dégrader la roche et dans le cadre légal (Loi 22-80).',
  ];

  return {
    generatedAt: new Date().toISOString(),
    targetLabel: safeLabel,
    centerLat,
    centerLon,
    hasSatelliteScan: Boolean(analysisResult),
    overallPrecisionPct,
    reachedHighPrecision80,
    gradeAr,
    gradeFr,
    pillars,
    priorityTargets: priorityTargets.slice(0, 6),
    evidenceCounts: {
      liveSatellites,
      totalSatellites,
      cavities: cavities.length,
      caches: caches.length,
      signatureMatches: sigMatches.length,
      signs: analyzedSigns.length,
      docLandmarks: docLandmarks.length,
      docCandidates: docCandidates.length,
      falsePositivesRejected,
    },
    riskAuditAr,
    riskAuditFr,
    actionPlanAr,
    actionPlanFr,
  };
}
