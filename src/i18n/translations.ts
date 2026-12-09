import type { Language, PrecisionMode } from '../types/geospatial';

export interface Translations {
  brand: string;
  navStudyZones: string;
  navMethodology: string;
  navToggleResultsShow: string;
  navToggleResultsHide: string;
  recenterMorocco: string;
  searchSectionTitle: string;
  searchPlaceholder: string;
  searchButton: string;
  searchMinChars: string;
  searchNoResults: string;
  gpsLabel: string;
  gpsPlaceholder: string;
  gpsGoButton: string;
  gpsInvalid: string;
  targetLabelPrefix: string;
  zoneSectionTitle: string;
  zoneDimensionsLabel: string;
  drawnManualOption: string;
  customWidthM: string;
  customHeightM: string;
  referenceSitePrefix: string;
  drawRectButton: string;
  cancelDrawButton: string;
  drawHint: string;
  precisionTitle: string;
  precisionOptions: Record<PrecisionMode, { label: string; desc: string }>;
  layerSectionTitle: string;
  multiSensorBadge: string;
  timeFiltersTitle: string;
  startDateLabel: string;
  endDateLabel: string;
  maxCloudLabel: string;
  basemapOpacityTitle: string;
  basemapSatellite: string;
  basemapOsm: string;
  opacityLabel: string;
  analyzeButton: string;
  analyzingButton: string;
  scanSubLabel: string;
  doubleScanTitle: string;
  pass1Label: string;
  pass1FilteringLabel: string;
  pass2Label: string;
  pass2SynthesisLabel: string;
  mapZoomIn: string;
  mapZoomOut: string;
  mapFitZone: string;
  theoreticalScale: string;
  opacityShort: string;
  resultsTitle: string;
  exportPng: string;
  cloudsLabel: string;
  filterTelemetryTitle: string;
  cloudsFiltered: string;
  slopeFiltered: string;
  waterFiltered: string;
  speckleFiltered: string;
  trackATab: string;
  trackATitle: string;
  trackASubtitle: string;
  trackBTab: string;
  trackBTitle: string;
  trackBSubtitle: string;
  noTargetsFound: string;
  elevationLabel: string;
  distanceLabel: string;
  bearingLabel: string;
  localOffsetLabel: string;
  strengthLabel: string;
  clarityLabel: string;
  persistenceLabel: string;
  copyCoords: string;
  copiedCoords: string;
  view3DTitle: string;
  mode3DRelief: string;
  mode3DThermal: string;
  mode3DPalsar: string;
  drag3DHint: string;
  sensorBreakdownTitle: string;
  historicalContextTitle: string;
  multiTemporalCompare: string;
  settlementContext: string;
  routeContext: string;
  layerMetricsTitle: string;
  minLabel: string;
  meanLabel: string;
  maxLabel: string;
  metadataTitle: string;
  sceneLabel: string;
  acquisitionLabel: string;
  gridCrsLabel: string;
  compareDateLabel: string;
  methodologyTitle: string;
  closeLabel: string;
  mapClickAutoFillHint: string;
  refPointsTitle: string;
  refPointsToggleLabel: string;
  refPointsPlaceholder: string;
  refPointsLoadedBadge: string;
  refPointsFitAllBtn: string;
  refPointsResetBtn: string;
  trackCTab: string;
  trackCTitle: string;
  trackCSubtitle: string;
  refCompositeTitle: string;
  refProfilesTitle: string;
  similarityMatchesTitle: string;
  similarityLabel: string;
  nearestRefLabel: string;
  inZoneLabel: string;
  externalSampleLabel: string;
  surfer3DTitle: string;
  surferContoursLabel: string;
  surferZExagLabel: string;
  surferExpandBtn: string;
  surferModeAnomaly: string;
  surferModeNdvi: string;
  surferModeNdwi: string;
  surferModeSwir: string;
  surferModeThermal: string;
  surferModeGeophys: string;
  surferModePalsar: string;
  surferModeSimilarity: string;
  surferTooltipHint: string;
  navMapWorkspace: string;
  navDocumentsWorkspace: string;
  docSectionTitle: string;
  docSectionSubtitle: string;
  docTitleLabel: string;
  docTitlePlaceholder: string;
  docLanguageLabel: string;
  docLangAuto: string;
  docLangAr: string;
  docLangDarija: string;
  docLangFr: string;
  docLangEn: string;
  docLangBer: string;
  docLangEsOther: string;
  docRegionHintLabel: string;
  docRegionHintPlaceholder: string;
  docTextLabel: string;
  docTextPlaceholder: string;
  docUploadLabel: string;
  docUploadHint: string;
  docRemoveImageBtn: string;
  docImageAttached: string;
  docSamplesLabel: string;
  docAnalyzeBtn: string;
  docAnalyzingBtn: string;
  docClearBtn: string;
  docEmptyTitle: string;
  docEmptyDesc: string;
  docDetectedLangLabel: string;
  docTranslationTitle: string;
  docTranslationArTab: string;
  docTranslationFrTab: string;
  docTranscriptionTitle: string;
  docLandmarksTitle: string;
  docDirectionsTitle: string;
  docCluesTitle: string;
  docSummaryTitle: string;
  docNoItemsExtracted: string;
  docEstimatedRangeLabel: string;
  docCandidatesTitle: string;
  docCandidatesSubtitle: string;
  docApproxMatchTag: string;
  docVerifiedPlaceTag: string;
  docInferredPlaceTag: string;
  docMatchedCluesLabel: string;
  docRadiusLabel: string;
  docViewOnMapBtn: string;
  docViewAndScanBtn: string;
  docReturnToDocsBtn: string;
  docActiveLeadBanner: string;
  authSecurityBadge: string;
  authSubtitle: string;
  authEmailLabel: string;
  authPasswordLabel: string;
  authSignInBtn: string;
  authSigningIn: string;
  authSignOutBtn: string;
  authMissingFields: string;
  authInvalidCredentials: string;
  authShowPassword: string;
  authHidePassword: string;
  authCapabilitiesNote: string;
  authFooterNotice: string;
  navHeritageWorkspace: string;
  exportJson: string;
  exportCsv: string;
  heritageTitle: string;
  heritageSubtitle: string;
  heritageDisclaimer: string;
  heritageTabJafr: string;
  heritageTabAwrad: string;
  heritageTabKachf: string;
  jafrInputLabel: string;
  jafrInputPlaceholder: string;
  jafrSystemLabel: string;
  jafrMaghribi: string;
  jafrMashriqi: string;
  jafrLoadActiveTarget: string;
  jafrLoadDocTitle: string;
  jafrTotalLabel: string;
  jafrRootLabel: string;
  jafrDominantElementLabel: string;
  jafrElementsBreakdown: string;
  jafrLettersTableTitle: string;
  jafrLatinNotice: string;
  jafrEmptyNotice: string;
  wafqOrder3: string;
  wafqOrder4: string;
  wafqMagicSumLabel: string;
  wafqAnchorSourceLabel: string;
  wafqUseJafr: string;
  wafqUseDayDefault: string;
  awradDaySelectLabel: string;
  awradLitanyTitle: string;
  awradRecitationLabel: string;
  awradTarbiTitle: string;
  awradRasdTitle: string;
  awradWafqTitle: string;
  kachfKeyPointsLabel: string;
  elementFire: string;
  elementEarth: string;
  elementAir: string;
  elementWater: string;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  fr: {
    brand: 'AtlasSat Maroc',
    navStudyZones: 'Zones d’étude',
    navMethodology: 'Méthodologie',
    navToggleResultsShow: 'Afficher résultats',
    navToggleResultsHide: 'Masquer résultats',
    recenterMorocco: 'Recentrer Maroc',
    searchSectionTitle: 'Recherche & Position GPS',
    searchPlaceholder: 'Lieu, village, ville (ex: Aghmat, Volubilis)…',
    searchButton: 'Chercher',
    searchMinChars: 'Saisissez au moins 2 caractères.',
    searchNoResults: 'Aucun lieu trouvé pour cette recherche.',
    gpsLabel: 'Coordonnées GPS (Lat, Lon)',
    gpsPlaceholder: 'ex: 31.2108, -7.8700 ou lien Maps',
    gpsGoButton: 'Aller à la position',
    gpsInvalid: 'Format GPS invalide. Ex: 31.2108, -7.8700 ou lien Google Maps.',
    targetLabelPrefix: 'Cible',
    zoneSectionTitle: 'Zone de scan & Dimensions',
    zoneDimensionsLabel: 'Taille autour du point cible',
    drawnManualOption: 'Emprise tracée manuellement',
    customWidthM: 'Largeur (m)',
    customHeightM: 'Hauteur (m)',
    referenceSitePrefix: 'Site',
    drawRectButton: 'Tracer',
    cancelDrawButton: 'Annuler',
    drawHint: 'Cliquez et glissez sur la carte pour tracer votre rectangle.',
    precisionTitle: 'Mode de précision & Double Scan',
    precisionOptions: {
      standard: {
        label: 'Standard',
        desc: 'Seuil 1,40σ · Filtrage rapide nuages/pentes',
      },
      high_precision: {
        label: 'Haute Précision',
        desc: 'Seuil 1,75σ · Consensus 4 capteurs + multi-temporel',
      },
      ultra_forensic: {
        label: 'Ultra Forensique',
        desc: 'Seuil 2,05σ · Filtrage strict bruit/géologie & 3D dense',
      },
    },
    layerSectionTitle: 'Couche multi-capteurs affichée',
    multiSensorBadge: '5 satellites · 12 couches',
    timeFiltersTitle: 'Fenêtre temporelle & Nuages',
    startDateLabel: 'Date de début',
    endDateLabel: 'Date de fin',
    maxCloudLabel: 'Couverture nuageuse max',
    basemapOpacityTitle: 'Fond de carte & Opacité',
    basemapSatellite: 'Satellite',
    basemapOsm: 'OpenStreetMap',
    opacityLabel: 'Opacité de la couche',
    analyzeButton: 'Analyser la zone',
    analyzingButton: 'Double vérification en cours…',
    scanSubLabel: 'Sentinel-2 · PALSAR · Géophysique · Thermique',
    doubleScanTitle: 'Pipeline Double-Vérification (Pass 1 → Pass 2)',
    pass1Label: 'Pass 1 · Acquisition Sentinel-2, DEM, PALSAR & LST',
    pass1FilteringLabel: 'Pass 1 · Filtrage nuages, pentes abruptes, eau & bruit',
    pass2Label: 'Pass 2 · Consensus croisé 4 capteurs & Z-Score',
    pass2SynthesisLabel: 'Pass 2 · Séparation Pistes A/B, Modèle 3D & Historique',
    mapZoomIn: 'Zoom avant',
    mapZoomOut: 'Zoom arrière',
    mapFitZone: 'Ajuster sur la zone',
    theoreticalScale: 'Échelle théorique',
    opacityShort: 'Opacité',
    resultsTitle: 'Analyse Multi-Capteurs Séparée',
    exportPng: 'PNG',
    cloudsLabel: 'Nuages',
    filterTelemetryTitle: 'Filtrage Pass 1 & Consensus Pass 2',
    cloudsFiltered: 'Nuages filtrés',
    slopeFiltered: 'Pentes >28° exclues',
    waterFiltered: 'Eau masquée',
    speckleFiltered: 'Bruit éliminé',
    trackATab: 'Piste A · Cavités & Matmouras',
    trackATitle: 'Cavités, Matmouras, Galeries & Excavations',
    trackASubtitle: 'Vides souterrains, silos (matmouras), galeries (jallat) et excavations (toufriyat)',
    trackBTab: 'Piste B · Caches & Dafā’in',
    trackBTitle: 'Caches & Indices de Dépôts Enfouis (Hors Mines)',
    trackBSubtitle: 'Micro-anomalies localisées distinctes des gisements miniers industriels',
    noTargetsFound: 'Aucune cible confirmée après filtrage strict pour cette piste.',
    elevationLabel: 'Altitude',
    distanceLabel: 'Distance centre',
    bearingLabel: 'Azimut',
    localOffsetLabel: 'Décalage local',
    strengthLabel: 'Intensité',
    clarityLabel: 'Clarté filtrée',
    persistenceLabel: 'Persistance temp.',
    copyCoords: 'Copier',
    copiedCoords: 'Copié',
    view3DTitle: 'Modèle 3D · Relief, Thermique & Anomalie',
    mode3DRelief: 'Relief & Anomalie',
    mode3DThermal: 'Thermique LST',
    mode3DPalsar: 'Radar PALSAR',
    drag3DHint: 'Glisser pour pivoter le modèle 3D',
    sensorBreakdownTitle: 'Signatures multi-capteurs',
    historicalContextTitle: 'Analyse Historique & Contexte Multi-Temporel',
    multiTemporalCompare: 'Référence multi-temporelle',
    settlementContext: 'Contexte d’occupation & terrain',
    routeContext: 'Voies historiques & topographie',
    layerMetricsTitle: 'Statistiques de la couche',
    minLabel: 'Min',
    meanLabel: 'Moyenne',
    maxLabel: 'Max',
    metadataTitle: 'Métadonnées & Sources',
    sceneLabel: 'Scène Sentinel-2',
    acquisitionLabel: 'Acquisition',
    gridCrsLabel: 'Grille / DEM',
    compareDateLabel: 'Comparer une autre date',
    methodologyTitle: 'Méthodologie Multi-Capteurs & Double Vérification',
    closeLabel: 'Fermer',
    mapClickAutoFillHint: 'Cliquer sur la carte ou glisser le marqueur remplit automatiquement ces coordonnées.',
    refPointsTitle: 'Points de Référence & Signature',
    refPointsToggleLabel: 'Activer recherche de similarité',
    refPointsPlaceholder: 'Un point par ligne : 32.9426529, -8.4502090 ou 32,9426529, -8,4502090',
    refPointsLoadedBadge: 'pts actifs',
    refPointsFitAllBtn: 'Englober les points',
    refPointsResetBtn: 'Charger 7 pts',
    trackCTab: 'Piste C · Signature',
    trackCTitle: 'Signature Multi-Points & Réflectances Similaires',
    trackCSubtitle: 'Profil spectral/radar/thermique extrait aux points de référence et zones analogues',
    refCompositeTitle: 'Signature composite des points de référence',
    refProfilesTitle: 'Profils extraits aux points de référence',
    similarityMatchesTitle: 'Candidats à réflexion similaire',
    similarityLabel: 'Similarité',
    nearestRefLabel: 'Réf. proche',
    inZoneLabel: 'Dans zone',
    externalSampleLabel: 'Échantillon externe',
    surfer3DTitle: 'Surfer 3D · Surface & Contours Isolignes',
    surferContoursLabel: 'Contours',
    surferZExagLabel: 'Relief Z',
    surferExpandBtn: 'Agrandir 3D',
    surferModeAnomaly: 'Anomalies',
    surferModeNdvi: 'NDVI',
    surferModeNdwi: 'NDWI',
    surferModeSwir: 'SWIR1/NIR',
    surferModeThermal: 'Thermique',
    surferModeGeophys: 'Géophysique',
    surferModePalsar: 'PALSAR',
    surferModeSimilarity: 'Similarité',
    surferTooltipHint: 'Glisser pour pivoter · Survoler un marqueur pour inspecter',
    navMapWorkspace: 'Scan & 3D Surfer',
    navDocumentsWorkspace: 'Textes & Recherche Maroc',
    docSectionTitle: 'Textes & Documents Historiques (Taqyids)',
    docSectionSubtitle: 'Analyse multilingue, traduction, extraction de repères et cartographie indicative au Maroc',
    docTitleLabel: 'Titre du document / de la note (optionnel)',
    docTitlePlaceholder: 'ex: Taqyid Vallée de l’Ourika · Manuscrit familial',
    docLanguageLabel: 'Langue source',
    docLangAuto: 'Détection automatique (toutes langues)',
    docLangAr: 'Arabe classique',
    docLangDarija: 'Darija marocaine / Arabizi',
    docLangFr: 'Français',
    docLangEn: 'Anglais',
    docLangBer: 'Amazighe / Tamazight',
    docLangEsOther: 'Espagnol / Autre langue',
    docRegionHintLabel: 'Indice de région au Maroc (optionnel)',
    docRegionHintPlaceholder: 'ex: Haouz, Souss, Moyen Atlas, Drâa-Tafilalet, Rif…',
    docTextLabel: 'Texte, tqyid, transcription orale ou extrait',
    docTextPlaceholder: 'Collez ici tout texte dans n’importe quelle langue (arabe, darija, arabizi, français, anglais, amazighe…) décrivant des repères, distances ou lieux au Maroc…',
    docUploadLabel: 'Importer .txt ou image de document',
    docUploadHint: 'Formats pris en charge : .txt, .md, PNG, JPG, WebP (lecture directe)',
    docRemoveImageBtn: 'Retirer le fichier image',
    docImageAttached: 'Image documentaire jointe',
    docSamplesLabel: 'Exemples de démonstration',
    docAnalyzeBtn: 'Analyser et localiser au Maroc',
    docAnalyzingBtn: 'Analyse multilingue & géocodage…',
    docClearBtn: 'Effacer',
    docEmptyTitle: 'Analyse philologique & géospatiale au Maroc',
    docEmptyDesc: 'Collez un texte ou importez une capture de document dans n’importe quelle langue. Le moteur traduit le contenu, extrait les repères topographiques, convertit les unités anciennes et propose des zones candidates au Maroc reliées directement au scanner multi-capteurs.',
    docDetectedLangLabel: 'Langue détectée',
    docTranslationTitle: 'Traduction & Transcription fidèle',
    docTranslationArTab: 'العربية',
    docTranslationFrTab: 'Français',
    docTranscriptionTitle: 'Transcription lue',
    docLandmarksTitle: 'Repères géographiques & terrain',
    docDirectionsTitle: 'Directions, distances & unités anciennes',
    docCluesTitle: 'Indices & symboles mentionnés (analyse textuelle)',
    docSummaryTitle: 'Synthèse d’interprétation textuelle',
    docNoItemsExtracted: 'Aucun élément explicite de cette catégorie relevé dans le texte.',
    docEstimatedRangeLabel: 'Estimation métrique',
    docCandidatesTitle: 'Zones candidates proposées au Maroc',
    docCandidatesSubtitle: 'Correspondances textuelles approximatives pour recherche — jamais une preuve terrain confirmée',
    docApproxMatchTag: 'Estimation textuelle',
    docVerifiedPlaceTag: 'Toponyme géocodé Maroc',
    docInferredPlaceTag: 'Zone régionale inférée',
    docMatchedCluesLabel: 'Indices correspondants',
    docRadiusLabel: 'Rayon suggéré',
    docViewOnMapBtn: 'Voir sur la carte',
    docViewAndScanBtn: 'Carte + Lancer Scan',
    docReturnToDocsBtn: 'Retour aux Documents',
    docActiveLeadBanner: 'Piste documentaire active',
    authSecurityBadge: 'Accès Opérateur Sécurisé · Télédétection Maroc',
    authSubtitle: 'Plateforme d’analyse satellitaire multi-capteurs (Sentinel-2, PALSAR, Thermique), d’archives documentaires et d’études patrimoniales',
    authEmailLabel: 'Identifiant e-mail',
    authPasswordLabel: 'Mot de passe',
    authSignInBtn: 'Accéder à la plateforme',
    authSigningIn: 'Vérification de session…',
    authSignOutBtn: 'Déconnexion',
    authMissingFields: 'Veuillez saisir votre adresse e-mail et votre mot de passe.',
    authInvalidCredentials: 'Identifiants invalides. Vérifiez l’adresse e-mail et le mot de passe.',
    authShowPassword: 'Afficher le mot de passe',
    authHidePassword: 'Masquer le mot de passe',
    authCapabilitiesNote: 'Environnement cloisonné avec persistance de session et séparation stricte entre mesures satellitaires, pistes textuelles et études patrimoniales.',
    authFooterNotice: 'AtlasSat Maroc · Télédétection Sentinel-2 L2A & Études Patrimoniales · Vérification terrain requise',
    navHeritageWorkspace: 'Sciences & Patrimoine',
    exportJson: 'JSON',
    exportCsv: 'CSV',
    heritageTitle: 'Sciences Patrimoniales : Jafr, Awrad & Kachf',
    heritageSubtitle: 'Espace documentaire et culturel dédié aux calculs abjadiques, aux awrad journaliers, aux grilles wafq et aux références classiques (Al-Ghazali)',
    heritageDisclaimer: 'Note méthodologique : Cette section présente des calculs abjadiques, des awrad traditionnels et des concepts issus des manuscrits patrimoniaux à titre strictement culturel et historique ; elle ne constitue ni une preuve empirique ni une mesure géophysique.',
    heritageTabJafr: 'Calcul du Jafr & Lettres',
    heritageTabAwrad: 'Awrad, Tarbi‘ & Wafq du Jour',
    heritageTabKachf: 'Kachf, Rasd & Al-Ghazali',
    jafrInputLabel: 'Nom de lieu, terme ou extrait à analyser',
    jafrInputPlaceholder: 'Ex : أغمات، وليلي، تلوات ou nom en caractères latins…',
    jafrSystemLabel: 'Table Abjad',
    jafrMaghribi: 'Abjad Maghrébin (Maroc)',
    jafrMashriqi: 'Abjad Oriental (Standard)',
    jafrLoadActiveTarget: 'Charger la cible carte',
    jafrLoadDocTitle: 'Charger titre document',
    jafrTotalLabel: 'Valeur Totale (Jumal)',
    jafrRootLabel: 'Racine Numérique (1–9)',
    jafrDominantElementLabel: 'Nature dominante (Taba’i)',
    jafrElementsBreakdown: 'Répartition des 4 éléments',
    jafrLettersTableTitle: 'Décomposition lettre par lettre',
    jafrLatinNotice: 'Correspondance abjadique latine indicative appliquée aux caractères non arabes.',
    jafrEmptyNotice: 'Saisissez un mot ou un toponyme pour afficher le calcul détaillé.',
    wafqOrder3: 'Muthallath 3×3 (Al-Ghazali)',
    wafqOrder4: 'Murabba‘ 4×4',
    wafqMagicSumLabel: 'Constante de ligne/colonne',
    wafqAnchorSourceLabel: 'Base numérique de la grille',
    wafqUseJafr: 'Depuis total Jafr',
    wafqUseDayDefault: 'Clé du jour',
    awradDaySelectLabel: 'Jour de la semaine',
    awradLitanyTitle: 'Wird & Invocations traditionnelles du jour',
    awradRecitationLabel: 'Fréquence indicative',
    awradTarbiTitle: 'Concept traditionnel de Tarbi‘',
    awradRasdTitle: 'Lecture culturelle du « Rasd » & prudence terrain',
    awradWafqTitle: 'Grille de référence Wafq / Tarbi‘',
    kachfKeyPointsLabel: 'Points de repère essentiels',
    elementFire: 'Feu (Nari)',
    elementEarth: 'Terre (Turabi)',
    elementAir: 'Air (Hawa’i)',
    elementWater: 'Eau (Ma’i)',
  },
  ar: {
    brand: 'أطلس سات المغرب',
    navStudyZones: 'مناطق الدراسة',
    navMethodology: 'المنهجية العلمية',
    navToggleResultsShow: 'إظهار النتائج',
    navToggleResultsHide: 'إخفاء النتائج',
    recenterMorocco: 'إعادة التمركز',
    searchSectionTitle: 'البحث والموقع الجغرافي GPS',
    searchPlaceholder: 'ابحث عن مدينة، قرية أو موقع (مثال: أغمات، وليلي)…',
    searchButton: 'بحث',
    searchMinChars: 'أدخل حرفين على الأقل للبحث.',
    searchNoResults: 'لم يتم العثور على أي موقع مطابق.',
    gpsLabel: 'إحداثيات GPS (خط العرض، خط الطول)',
    gpsPlaceholder: 'مثال: 31.2108, -7.8700 أو رابط خرائط جوجل',
    gpsGoButton: 'الانتقال للموقع',
    gpsInvalid: 'صيغة الإحداثيات غير صالحة. مثال: 31.2108, -7.8700',
    targetLabelPrefix: 'الهدف',
    zoneSectionTitle: 'منطقة المسح والمساحة (م²)',
    zoneDimensionsLabel: 'أبعاد المسح حول النقطة المستهدفة',
    drawnManualOption: 'نطاق مرسوم يدوياً على الخريطة',
    customWidthM: 'العرض (متر)',
    customHeightM: 'الارتفاع (متر)',
    referenceSitePrefix: 'موقع',
    drawRectButton: 'رسم نطاق',
    cancelDrawButton: 'إلغاء الرسم',
    drawHint: 'انقر واسحب على الخريطة لتحديد مستطيل المسح.',
    precisionTitle: 'وضع الدقة والمسح المزدوج',
    precisionOptions: {
      standard: {
        label: 'قياسي',
        desc: 'عتبة 1.40σ · تصفية سريعة للسحب والمنحدرات',
      },
      high_precision: {
        label: 'دقة عالية',
        desc: 'عتبة 1.75σ · توافق 4 مستشعرات ومقارنة زمنية',
      },
      ultra_forensic: {
        label: 'تحليل جنائي فائق',
        desc: 'عتبة 2.05σ · عزل صارم للضوضاء الجيولوجية ونموذج 3D',
      },
    },
    layerSectionTitle: 'الطبقة المعروضة على الخريطة',
    multiSensorBadge: '5 أقمار · 12 طبقة',
    timeFiltersTitle: 'النطاق الزمني وتغطية السحب',
    startDateLabel: 'تاريخ البداية',
    endDateLabel: 'تاريخ النهاية',
    maxCloudLabel: 'الحد الأقصى للسحب',
    basemapOpacityTitle: 'خريطة الأساس والشفافية',
    basemapSatellite: 'أقمار صناعية',
    basemapOsm: 'خريطة الشوارع',
    opacityLabel: 'شفافية الطبقة',
    analyzeButton: 'تحليل المنطقة',
    analyzingButton: 'جارٍ التحقق المزدوج…',
    scanSubLabel: 'Sentinel-2 · رادار PALSAR · جيوفيزياء · حراري',
    doubleScanTitle: 'مسار التحقق المزدوج (المرحلة 1 ← المرحلة 2)',
    pass1Label: 'المرحلة 1 · جلب بيانات Sentinel-2 و DEM و PALSAR و LST',
    pass1FilteringLabel: 'المرحلة 1 · تصفية السحب والمنحدرات والمياه والضوضاء',
    pass2Label: 'المرحلة 2 · التحقق المتقاطع للمستشعرات و Z-Score',
    pass2SynthesisLabel: 'المرحلة 2 · فصل المسارين وبناء النموذج الثلاثي الأبعاد والتاريخي',
    mapZoomIn: 'تكبير',
    mapZoomOut: 'تصغير',
    mapFitZone: 'تمركز على النطاق',
    theoreticalScale: 'المقياس النظري',
    opacityShort: 'الشفافية',
    resultsTitle: 'نتائج التحليل متعدد المستشعرات',
    exportPng: 'PNG',
    cloudsLabel: 'سحب',
    filterTelemetryTitle: 'نتائج التصفية والتحقق (Pass 1 & 2)',
    cloudsFiltered: 'سحب مستبعدة',
    slopeFiltered: 'منحدرات >28° مستبعدة',
    waterFiltered: 'مسطحات مائية',
    speckleFiltered: 'ضوضاء معزولة',
    trackATab: 'القسم أ · الفراغات والمطامر',
    trackATitle: 'الفراغات والمطامر والجالات والتوفريات',
    trackASubtitle: 'تجاويف تحت أرضية، مطامير التخزين، سراديب (جالات) وحفريات أثرية (توفريات)',
    trackBTab: 'القسم ب · الكنوز والدفائن',
    trackBTitle: 'الكنوز والدفائن المحتملة (معزولة عن التعدين)',
    trackBSubtitle: 'مؤشرات موضعية دقيقة منفصلة تماماً عن التعدين الصناعي والتكوينات الطبيعية',
    noTargetsFound: 'لم يتم تأكيد أهداف في هذا القسم بعد التصفية الصارمة.',
    elevationLabel: 'الارتفاع',
    distanceLabel: 'المسافة عن المركز',
    bearingLabel: 'الاتجاه',
    localOffsetLabel: 'الإزاحة المحلية',
    strengthLabel: 'قوة الشذوذ',
    clarityLabel: 'نقاء الإشارة',
    persistenceLabel: 'الثبات الزمني',
    copyCoords: 'نسخ',
    copiedCoords: 'تم النسخ',
    view3DTitle: 'عرض ثلاثي الأبعاد · التضاريس والحرارة والشذوذ',
    mode3DRelief: 'التضاريس والشذوذ',
    mode3DThermal: 'البصمة الحرارية',
    mode3DPalsar: 'رادار PALSAR',
    drag3DHint: 'اسحب لتدوير النموذج ثلاثي الأبعاد',
    sensorBreakdownTitle: 'قراءات المستشعرات الأربعة',
    historicalContextTitle: 'التحليل التاريخي والسياق متعدد الأزمنة',
    multiTemporalCompare: 'المقارنة الزمنية',
    settlementContext: 'سياق الاستيطان والتضاريس',
    routeContext: 'المسالك التاريخية والطوبوغرافيا',
    layerMetricsTitle: 'إحصائيات الطبقة النشطة',
    minLabel: 'الأدنى',
    meanLabel: 'المتوسط',
    maxLabel: 'الأقصى',
    metadataTitle: 'البيانات الوصفية والمصادر',
    sceneLabel: 'مشهد Sentinel-2',
    acquisitionLabel: 'تاريخ الالتقاط',
    gridCrsLabel: 'الشبكة / الارتفاع',
    compareDateLabel: 'مقارنة بتاريخ آخر',
    methodologyTitle: 'منهجية دمج المستشعرات والتحقق المزدوج',
    closeLabel: 'إغلاق',
    mapClickAutoFillHint: 'النقر على الخريطة أو تحريك المؤشر يملأ هذه الإحداثيات تلقائياً.',
    refPointsTitle: 'نقاط المرجع ومطابقة البصمة',
    refPointsToggleLabel: 'تفعيل البحث عن الانعكاسات المشابهة',
    refPointsPlaceholder: 'نقطة في كل سطر: 32.9426529, -8.4502090 أو 32,9426529, -8,4502090',
    refPointsLoadedBadge: 'نقاط نشطة',
    refPointsFitAllBtn: 'توسيع النطاق للنقاط',
    refPointsResetBtn: 'تحميل 7 نقاط',
    trackCTab: 'القسم ج · المطابقة',
    trackCTitle: 'بصمة النقاط المرجعية والانعكاسات المشابهة',
    trackCSubtitle: 'استخراج البصمة الطيفية والرادارية والحرارية ومطابقة المواقع المشابهة',
    refCompositeTitle: 'البصمة المركبة لنقاط المرجع',
    refProfilesTitle: 'القراءات المستخرجة عند نقاط المرجع',
    similarityMatchesTitle: 'مواقع ذات انعكاس مشابه',
    similarityLabel: 'التشابه',
    nearestRefLabel: 'أقرب مرجع',
    inZoneLabel: 'داخل النطاق',
    externalSampleLabel: 'عينة خارجية',
    surfer3DTitle: 'عرض Surfer 3D · السطح وخطوط الكنتور',
    surferContoursLabel: 'خطوط الكنتور',
    surferZExagLabel: 'مضاعفة Z',
    surferExpandBtn: 'تكبير 3D',
    surferModeAnomaly: 'الشذوذ',
    surferModeNdvi: 'NDVI',
    surferModeNdwi: 'NDWI',
    surferModeSwir: 'SWIR1/NIR',
    surferModeThermal: 'الحراري',
    surferModeGeophys: 'الجيوفيزياء',
    surferModePalsar: 'PALSAR',
    surferModeSimilarity: 'التشابه',
    surferTooltipHint: 'اسحب للتدوير · مرر المؤشر فوق أي علامة للتفاصيل',
    navMapWorkspace: 'المسح والتصوير ثلاثي الأبعاد',
    navDocumentsWorkspace: 'تقييدات ووثائق الكنوز',
    docSectionTitle: 'تحليل التقييدات والوثائق والنصوص التاريخية',
    docSectionSubtitle: 'تحليل بأي لغة، ترجمة دقيقة، استخراج المعالم والمقاييس القديمة، وإسقاط المواقع المرشحة داخل المغرب',
    docTitleLabel: 'عنوان الوثيقة أو التقييد (اختياري)',
    docTitlePlaceholder: 'مثال: تقييد وادي أوريكة · وثيقة عائلية قديمة',
    docLanguageLabel: 'لغة النص',
    docLangAuto: 'تعرّف تلقائي (أي لغة)',
    docLangAr: 'العربية الفصحى',
    docLangDarija: 'الدارجة المغربية / أرابيزي',
    docLangFr: 'الفرنسية',
    docLangEn: 'الإنجليزية',
    docLangBer: 'الأمازيغية',
    docLangEsOther: 'الإسبانية / لغة أخرى',
    docRegionHintLabel: 'تلميح المنطقة في المغرب (اختياري)',
    docRegionHintPlaceholder: 'مثال: الحوز، سوس، الأطلس المتوسط، درعة تافيلالت، الريف…',
    docTextLabel: 'النص أو التقييد أو التفريغ الشفوي',
    docTextPlaceholder: 'ألصق هنا أي نص بأي لغة (العربية، الدارجة، أرابيزي، الفرنسية، الإنجليزية، الأمازيغية…) يتضمن معالم جغرافية أو اتجاهات أو مقاييس قديمة في المغرب…',
    docUploadLabel: 'استيراد ملف .txt أو صورة وثيقة',
    docUploadHint: 'الصيغ المدعومة: .txt، .md، PNG، JPG، WebP',
    docRemoveImageBtn: 'إزالة الصورة المرفقة',
    docImageAttached: 'صورة وثيقة مرفقة',
    docSamplesLabel: 'نماذج تجريبية سريعة',
    docAnalyzeBtn: 'تحليل النص وتحديد المواقع بالمغرب',
    docAnalyzingBtn: 'جارٍ التحليل والترجمة والبحث في المغرب…',
    docClearBtn: 'مسح',
    docEmptyTitle: 'التحليل اللغوي والجغرافي للتقييدات داخل المغرب',
    docEmptyDesc: 'ألصق نصاً أو استورد صورة لوثيقة بأي لغة. يقوم النظام بالترجمة واستخراج المعالم التضاريسية وتحويل المقاييس التاريخية واقتراح مناطق مرشحة في المغرب مرتبطة مباشرة بالمسح الفضائي متعدد المستشعرات.',
    docDetectedLangLabel: 'اللغة المكتشفة',
    docTranslationTitle: 'الترجمة والنص المستخرج',
    docTranslationArTab: 'العربية',
    docTranslationFrTab: 'Français',
    docTranscriptionTitle: 'النص المقروء من الوثيقة',
    docLandmarksTitle: 'المعالم الجغرافية والطبيعية',
    docDirectionsTitle: 'الاتجاهات والمسافات والمقاييس القديمة',
    docCluesTitle: 'المؤشرات والرموز المذكورة (تحليل نصي)',
    docSummaryTitle: 'ملخص التفسير والتحليل النصي',
    docNoItemsExtracted: 'لم يُذكر عنصر صريح ضمن هذه الفئة في النص.',
    docEstimatedRangeLabel: 'التقدير المتري',
    docCandidatesTitle: 'المناطق المرشحة في المغرب',
    docCandidatesSubtitle: 'تطابق تقريبي مستخلص من النص للبحث والدراسة — وليس موقعاً ميدانياً مؤكداً',
    docApproxMatchTag: 'تقدير نصي تقريبي',
    docVerifiedPlaceTag: 'موقع موثق في المغرب',
    docInferredPlaceTag: 'تقدير إقليمي مستنتج',
    docMatchedCluesLabel: 'القرائن المطابقة',
    docRadiusLabel: 'نطاق البحث المقترح',
    docViewOnMapBtn: 'عرض على الخريطة',
    docViewAndScanBtn: 'الخريطة + مسح فضائي',
    docReturnToDocsBtn: 'العودة إلى الوثائق',
    docActiveLeadBanner: 'مؤشر وثيقة نشط',
    authSecurityBadge: 'بوابة الولوج المؤمّنة · الاستشعار الفضائي المغرب',
    authSubtitle: 'منصة متكاملة لتحليل صور الأقمار الصناعية متعددة المستشعرات، دراسة التقييدات والوثائق التاريخية، والأبحاث التراثية بالمغرب',
    authEmailLabel: 'البريد الإلكتروني المهني',
    authPasswordLabel: 'كلمة المرور',
    authSignInBtn: 'تسجيل الدخول للمنصة',
    authSigningIn: 'جارٍ التحقق من الجلسة…',
    authSignOutBtn: 'خروج',
    authMissingFields: 'يرجى إدخال البريد الإلكتروني وكلمة المرور.',
    authInvalidCredentials: 'بيانات الدخول غير صحيحة. يرجى التحقق من البريد الإلكتروني وكلمة المرور.',
    authShowPassword: 'إظهار كلمة المرور',
    authHidePassword: 'إخفاء كلمة المرور',
    authCapabilitiesNote: 'جلسة محمية ومستمرة مع فصل منهجي واضح بين القراءات الفضائية (Sentinel-2 / PALSAR / الحرارية)، قرائن النصوص، والدراسات التراثية.',
    authFooterNotice: 'أطلس سات المغرب · تحليل Sentinel-2 L2A والدراسات التراثية · التحقق الميداني إلزامي',
    navHeritageWorkspace: 'العلوم التراثية والجفر',
    exportJson: 'JSON',
    exportCsv: 'CSV',
    heritageTitle: 'العلوم التراثية والجفر والأوراد والكشف',
    heritageSubtitle: 'قسم معرفي منظم لحساب الجفر والحروف، الأوراد والأوفق والتربيع حسب اليوم، ومناهج الكشف التراثية كمنهج الإمام الغزالي',
    heritageDisclaimer: 'تنبيه منهجي وعلمي: هذه الواجهة مخصصة لدراسة الحساب الأبجدي والأوراد والمفاهيم الواردة في التراث المخطوط بوصفها معارف ثقافية وتاريخية فقط، ولا تُعد بأي حال دليلاً مادياً أو قياساً جيوفيزيائياً.',
    heritageTabJafr: 'حساب الجفر والحروف',
    heritageTabAwrad: 'الأوراد والتربيع والأوفق حسب اليوم',
    heritageTabKachf: 'الكشف والرصد ومناهج الغزالي',
    jafrInputLabel: 'اسم المكان أو الكلمة أو العبارة للدراسة العددية',
    jafrInputPlaceholder: 'مثال: أغمات، وليلي، تلوات أو اسم بحروف لاتينية…',
    jafrSystemLabel: 'الترتيب الأبجدي',
    jafrMaghribi: 'الأبجدية المغربية (المغاربية)',
    jafrMashriqi: 'الأبجدية المشرقية (القياسية)',
    jafrLoadActiveTarget: 'تحميل هدف الخريطة',
    jafrLoadDocTitle: 'تحميل عنوان الوثيقة',
    jafrTotalLabel: 'مجموع الجُمّل الكلي',
    jafrRootLabel: 'الأصل العددي (1–9)',
    jafrDominantElementLabel: 'الطبع الغالب',
    jafrElementsBreakdown: 'توزيع الطبائع الأربع',
    jafrLettersTableTitle: 'تفصيل الحروف وقيمها العددية',
    jafrLatinNotice: 'تم تطبيق تقريب أبجدي قياسي على الحروف اللاتينية غير العربية.',
    jafrEmptyNotice: 'أدخل اسماً أو عبارة لعرض الحساب الأبجدي المفصل.',
    wafqOrder3: 'مثلث الغزالي (3×3)',
    wafqOrder4: 'المربع التراثي (4×4)',
    wafqMagicSumLabel: 'مجموع كل صف وعمود',
    wafqAnchorSourceLabel: 'مرجع بناء الجدول',
    wafqUseJafr: 'من مجموع الجفر',
    wafqUseDayDefault: 'مفتاح اليوم',
    awradDaySelectLabel: 'اختر اليوم',
    awradLitanyTitle: 'الأوراد والأذكار المأثورة لليوم',
    awradRecitationLabel: 'العدد التراثي المقترح',
    awradTarbiTitle: 'مفهوم التربيع التراثي لليوم',
    awradRasdTitle: 'قراءة مفهوم الرصد والتحصين والربط الواقعي',
    awradWafqTitle: 'جدول الوفق والتربيع المرجعي',
    kachfKeyPointsLabel: 'خلاصة المنهج والتطبيق',
    elementFire: 'ناري',
    elementEarth: 'ترابي',
    elementAir: 'هوائي',
    elementWater: 'مائي',
  },
};
