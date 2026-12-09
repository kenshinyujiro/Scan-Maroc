import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Compass,
  Copy,
  Database,
  Download,
  FileCode2,
  FileDown,
  FileText,
  LogIn,
  LogOut,
  MapPin,
  Printer,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AnalysisResult,
  BBox,
  Language,
  ReferenceMatchClass,
  ReferencePointInput,
} from '../types/geospatial';
import {
  deleteCloudScanArchive,
  listCloudScanArchives,
  listCloudSignatureLibraries,
  loadOfflineArchives,
  saveScanArchiveToCloud,
  saveSignatureLibraryToCloud,
  updateArchiveFieldStatus,
  type CloudScanArchive,
  type CloudSignatureLibrary,
} from '../services/cloudArchiveService';
import {
  signInWithGoogleCloud,
  signOutGoogleCloud,
  subscribeFirebaseAuth,
} from '../services/firebase';
import {
  buildPrintableDossierHtml,
  buildScanGpx,
  buildScanKml,
  printHtmlDossier,
  triggerTextDownload,
} from '../utils/fieldExports';
import { TERRASCAN_LAMBDA_CODE, TERRASCAN_LAMBDA_ENDPOINT } from '../data/awsLambdaCode';
import type { FieldWaypointOption } from './FieldGpsCompassModal';

interface CloudArchiveDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  analysisResult: AnalysisResult | null;
  referencePoints: ReferencePointInput[];
  referenceMatchClass: ReferenceMatchClass;
  onLoadArchiveLocation: (bbox: BBox, label: string) => void;
  onLoadSignatureLibrary: (points: ReferencePointInput[], matchClass: ReferenceMatchClass) => void;
  onOpenFieldCompass: (target: FieldWaypointOption) => void;
}

type DrawerTab = 'cloud' | 'exports' | 'aws_lambda';

export const CloudArchiveDrawer: React.FC<CloudArchiveDrawerProps> = ({
  isOpen,
  onClose,
  lang,
  analysisResult,
  referencePoints,
  referenceMatchClass,
  onLoadArchiveLocation,
  onLoadSignatureLibrary,
  onOpenFieldCompass,
}) => {
  const isAr = lang === 'ar';
  const [activeTab, setActiveTab] = useState<DrawerTab>('cloud');
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [archives, setArchives] = useState<CloudScanArchive[]>(() => loadOfflineArchives());
  const [cloudLibs, setCloudLibs] = useState<CloudSignatureLibrary[]>([]);
  const [loadingArchives, setLoadingArchives] = useState(false);
  const [saving, setSaving] = useState(false);
  const [siteName, setSiteName] = useState('');
  const [notes, setNotes] = useState('');
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedLambda, setCopiedLambda] = useState(false);

  useEffect(() => {
    const unsub = subscribeFirebaseAuth((user) => {
      setCloudUser(user);
    });
    return unsub;
  }, []);

  const refreshCloudData = async () => {
    setLoadingArchives(true);
    setErrorBanner(null);
    try {
      const localList = loadOfflineArchives();
      if (cloudUser && cloudUser.emailVerified && navigator.onLine) {
        const [cloudArcs, libs] = await Promise.all([
          listCloudScanArchives(),
          listCloudSignatureLibraries(),
        ]);
        const merged = new Map<string, CloudScanArchive>();
        for (const a of cloudArcs) merged.set(a.id, a);
        for (const a of localList) {
          if (!merged.has(a.id)) merged.set(a.id, a);
        }
        setArchives(Array.from(merged.values()));
        setCloudLibs(libs);
      } else {
        setArchives(localList);
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Cloud sync error');
    } finally {
      setLoadingArchives(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void refreshCloudData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, cloudUser?.uid]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorBanner(null);
    try {
      await signInWithGoogleCloud();
      setStatusBanner(
        isAr ? 'تم ربط الأرشيف السحابي بحساب Google بنجاح.' : 'Archive Cloud connectée avec succès.',
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erreur Google Auth');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveCurrentScan = async () => {
    if (!analysisResult) return;
    setSaving(true);
    setErrorBanner(null);
    setStatusBanner(null);
    try {
      const saved = await saveScanArchiveToCloud({
        siteName:
          siteName.trim() ||
          analysisResult.caches.historical_context?.region_name_ar ||
          'موقع مسح المغرب',
        notes,
        result: analysisResult,
      });
      setArchives((prev) => [saved, ...prev.filter((a) => a.id !== saved.id)]);
      setSiteName('');
      setNotes('');
      setStatusBanner(
        saved.source === 'cloud'
          ? isAr
            ? 'تم حفظ ملف الموقع في قاعدة البيانات السحابية Firestore + النسخة الأوفلاين.'
            : 'Dossier sauvegardé dans Firestore Cloud + cache hors-ligne.'
          : isAr
            ? 'تم الحفظ في الأرشيف الأوفلاين (اربط حساب Google للمزامنة السحابية بين الأجهزة).'
            : 'Sauvegardé en local hors-ligne (connectez Google pour la synchro Cloud).',
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveReferenceLib = async () => {
    if (!cloudUser || referencePoints.length === 0) return;
    setSaving(true);
    setErrorBanner(null);
    try {
      const savedLib = await saveSignatureLibraryToCloud({
        name: siteName.trim() || `${isAr ? 'مكتبة بصمة' : 'Biblio'} (${referencePoints.length})`,
        matchClass: referenceMatchClass,
        points: referencePoints,
      });
      if (savedLib) {
        setCloudLibs((prev) => [savedLib, ...prev]);
        setStatusBanner(
          isAr ? 'تمت مزامنة مكتبة النقاط المرجعية في السحابة.' : 'Bibliothèque synchronisée dans le Cloud.',
        );
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Sync library error');
    } finally {
      setSaving(false);
    }
  };

  const handleExportKml = () => {
    if (!analysisResult) return;
    const kml = buildScanKml(analysisResult, lang);
    triggerTextDownload(
      `atlassat-maroc-${Date.now()}.kml`,
      kml,
      'application/vnd.google-earth.kml+xml;charset=utf-8',
    );
    setStatusBanner(isAr ? 'تم تنزيل ملف Google Earth (.kml).' : 'Fichier Google Earth (.kml) téléchargé.');
  };

  const handleExportGpx = () => {
    if (!analysisResult) return;
    const gpx = buildScanGpx(analysisResult, lang);
    triggerTextDownload(
      `atlassat-maroc-${Date.now()}.gpx`,
      gpx,
      'application/gpx+xml;charset=utf-8',
    );
    setStatusBanner(isAr ? 'تم تنزيل ملف GPS Garmin (.gpx).' : 'Fichier GPS (.gpx) téléchargé.');
  };

  const handlePrintPdf = () => {
    if (!analysisResult) return;
    const html = buildPrintableDossierHtml(analysisResult, lang);
    printHtmlDossier(html);
  };

  const handleCopyLambda = async () => {
    try {
      await navigator.clipboard.writeText(TERRASCAN_LAMBDA_CODE);
      setCopiedLambda(true);
      setTimeout(() => setCopiedLambda(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadLambda = () => {
    triggerTextDownload(
      'terrascan-analyser.mjs',
      TERRASCAN_LAMBDA_CODE,
      'application/javascript;charset=utf-8',
    );
  };

  return (
    <div
      data-testid="cloud-archive-drawer"
      className="fixed inset-0 z-[1240] bg-black/75 flex justify-end"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <div className="w-full max-w-xl h-full bg-[#070B12] border-s border-[#D4A43A]/45 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 bg-[#0C121D] border-b border-[#1E2A3D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#F0CC73]" />
            <div>
              <h2 className="text-sm font-bold text-[#F0CC73]">
                {isAr
                  ? 'الأرشيف السحابي · التصدير الميداني · AWS Lambda'
                  : 'Archive Cloud · Exports Terrain · AWS Lambda'}
              </h2>
              <p className="text-[10.5px] text-slate-400">
                {isAr
                  ? 'حفظ دائم في Firestore · KML/GPX/PDF · كود Terrascan Lambda الكامل'
                  : 'Persistance Firestore · KML/GPX/PDF · Code Terrascan Lambda complet'}
              </p>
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

        {/* Sub-Tabs */}
        <div className="grid grid-cols-3 border-b border-[#1E2A3D] bg-[#0A0F18] text-xs">
          <button
            type="button"
            data-testid="drawer-tab-cloud"
            onClick={() => setActiveTab('cloud')}
            className={`py-2.5 px-2 font-semibold flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'cloud'
                ? 'border-[#D4A43A] text-[#F0CC73] bg-[#111927]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{isAr ? 'الأرشيف السحابي' : 'Archive Cloud'}</span>
          </button>
          <button
            type="button"
            data-testid="drawer-tab-exports"
            onClick={() => setActiveTab('exports')}
            className={`py-2.5 px-2 font-semibold flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'exports'
                ? 'border-[#D4A43A] text-[#F0CC73] bg-[#111927]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>{isAr ? 'KML / GPX / PDF' : 'Exports KML/PDF'}</span>
          </button>
          <button
            type="button"
            data-testid="drawer-tab-lambda"
            onClick={() => setActiveTab('aws_lambda')}
            className={`py-2.5 px-2 font-semibold flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'aws_lambda'
                ? 'border-[#D4A43A] text-[#F0CC73] bg-[#111927]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>AWS Lambda</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {statusBanner && (
            <div className="text-xs text-emerald-200 bg-emerald-950/45 border border-emerald-500/45 rounded-sm p-2.5">
              {statusBanner}
            </div>
          )}
          {errorBanner && (
            <div className="text-xs text-rose-200 bg-rose-950/45 border border-rose-500/45 rounded-sm p-2.5">
              {errorBanner}
            </div>
          )}

          {/* TAB 1: CLOUD DATABASE ARCHIVE */}
          {activeTab === 'cloud' && (
            <div className="space-y-3">
              {/* Firebase Google Cloud Auth Status */}
              <div className="bg-[#0B1018] border border-[#1E2A3D] rounded-sm p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  {cloudUser ? (
                    <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-100 truncate">
                      {cloudUser
                        ? cloudUser.email || cloudUser.displayName || 'Google Cloud'
                        : isAr
                          ? 'مزامنة Firestore السحابية'
                          : 'Synchronisation Firestore Cloud'}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {cloudUser
                        ? isAr
                          ? 'متصل بقاعدة البيانات السحابية — بياناتك محمية ومزامنة'
                          : 'Connecté à Firestore — dossiers synchronisés multi-appareils'
                        : isAr
                          ? 'اربط حساب Google لحفظ الأرشيف بين الهاتف والحاسوب'
                          : 'Connectez Google pour synchroniser entre mobile et PC'}
                    </div>
                  </div>
                </div>
                {cloudUser ? (
                  <button
                    type="button"
                    onClick={() => void signOutGoogleCloud()}
                    className="px-2.5 py-1.5 text-[11px] bg-[#161F2E] hover:bg-[#1E2B40] text-slate-200 border border-[#2C3E5A] rounded-sm flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>{isAr ? 'فصل' : 'Déconnecter'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    data-testid="firebase-google-connect-btn"
                    onClick={handleGoogleSignIn}
                    disabled={authBusy}
                    className="px-3 py-1.5 text-[11px] font-semibold bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B] rounded-sm flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>{isAr ? 'ربط السحابة' : 'Connecter Cloud'}</span>
                  </button>
                )}
              </div>

              {/* Save Current Scan Form */}
              <div className="bg-[#0B1018] border border-[#D4A43A]/35 rounded-sm p-3 space-y-2">
                <div className="text-xs font-semibold text-[#F0CC73]">
                  {isAr ? 'حفظ المسح الحالي في الأرشيف الدائم' : 'Enregistrer le scan actuel'}
                </div>
                <input
                  type="text"
                  data-testid="archive-site-name-input"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  maxLength={120}
                  placeholder={
                    isAr
                      ? 'اسم الموقع (مثال: واد أوريكة — البؤرة الشرقية)'
                      : 'Nom du site (ex: Vallée Ourika — Secteur Est)'
                  }
                  className="w-full bg-[#05070B] border border-[#24324A] rounded-sm px-2.5 py-1.5 text-xs text-slate-100"
                />
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  maxLength={1200}
                  rows={2}
                  placeholder={
                    isAr
                      ? 'ملاحظات الميدان، قراءات XP Xtrem Hunter أو علامات الصخور...'
                      : 'Notes terrain, mesures XP Xtrem Hunter ou repères...'
                  }
                  className="w-full bg-[#05070B] border border-[#24324A] rounded-sm px-2.5 py-1.5 text-xs text-slate-100"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="save-scan-archive-btn"
                    onClick={handleSaveCurrentScan}
                    disabled={!analysisResult || saving}
                    className="flex-1 py-1.5 px-3 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {saving
                        ? isAr
                          ? 'جاري الحفظ...'
                          : 'Enregistrement...'
                        : isAr
                          ? 'حفظ ملف الموقع والأهداف'
                          : 'Sauvegarder Dossier'}
                    </span>
                  </button>
                  {cloudUser && referencePoints.length > 0 && (
                    <button
                      type="button"
                      onClick={handleSaveReferenceLib}
                      disabled={saving}
                      className="py-1.5 px-2.5 text-[11px] font-medium bg-[#131C2B] hover:bg-[#1B283D] text-cyan-300 border border-cyan-500/40 rounded-sm cursor-pointer"
                    >
                      {isAr
                        ? `مزامنة ${referencePoints.length} نقاط مرجع`
                        : `Sync ${referencePoints.length} réf.`}
                    </button>
                  )}
                </div>
              </div>

              {/* Saved Archives List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">
                    {isAr
                      ? `المواقع المحفوظة (${archives.length})`
                      : `Dossiers sauvegardés (${archives.length})`}
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshCloudData()}
                    className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${loadingArchives ? 'animate-spin' : ''}`} />
                    <span>{isAr ? 'تحديث' : 'Actualiser'}</span>
                  </button>
                </div>

                {archives.length === 0 ? (
                  <div className="text-xs text-slate-400 bg-[#0A0F18] border border-[#1A2436] rounded-sm p-4 text-center">
                    {isAr
                      ? 'لا توجد مواقع محفوظة بعد. شغّل مسحاً واحفظه هنا للوصول إليه أوفلاين ومن أي جهاز.'
                      : 'Aucun dossier archivé. Lancez une analyse et sauvegardez-la ici.'}
                  </div>
                ) : (
                  archives.map((arc) => (
                    <div
                      key={arc.id}
                      data-testid={`archive-item-${arc.id}`}
                      className="bg-[#0B1018] border border-[#1E2A3D] rounded-sm p-2.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {arc.siteName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                            {arc.centerLat.toFixed(5)}, {arc.centerLon.toFixed(5)} · Grade {arc.convergenceGrade} · ±{arc.coregResidualM}m
                          </div>
                        </div>
                        <span
                          className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded-[2px] border shrink-0 ${
                            arc.source === 'cloud'
                              ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/40'
                              : 'bg-slate-900 text-slate-300 border-slate-600/50'
                          }`}
                        >
                          {arc.source === 'cloud' ? 'FIRESTORE' : 'OFFLINE'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-slate-300" dir="ltr">
                        <span className="text-[#F0CC73]">Au {arc.topGoldScorePct}%</span>
                        <span className="text-sky-300">Ag {arc.topSilverScorePct}%</span>
                        <span>{arc.cavitiesCount} Cav · {arc.cachesCount} Caches</span>
                      </div>

                      {arc.notes && (
                        <p className="text-[10.5px] text-slate-300 bg-[#05070B] p-1.5 rounded-[2px]">
                          {arc.notes}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadArchiveLocation(arc.bbox, arc.siteName);
                            onClose();
                          }}
                          className="px-2 py-1 text-[10.5px] font-medium bg-[#142033] hover:bg-[#1B2C46] text-cyan-200 border border-cyan-500/35 rounded-[2px] flex items-center gap-1 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>{isAr ? 'فتح على الخريطة' : 'Ouvrir Carte'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const top = arc.targets[0];
                            onOpenFieldCompass({
                              id: top?.id || arc.id,
                              label: top ? `${arc.siteName} · ${top.id}` : arc.siteName,
                              lat: top?.lat ?? arc.centerLat,
                              lon: top?.lon ?? arc.centerLon,
                              kind: top?.kind ?? 'cache',
                              depthLabel: top?.depthLabel,
                              goldScorePct: top?.goldScorePct ?? arc.topGoldScorePct,
                              silverScorePct: top?.silverScorePct ?? arc.topSilverScorePct,
                            });
                          }}
                          className="px-2 py-1 text-[10.5px] font-medium bg-[#19150A] hover:bg-[#26200F] text-[#F0CC73] border border-[#D4A43A]/45 rounded-[2px] flex items-center gap-1 cursor-pointer"
                        >
                          <Compass className="w-3 h-3" />
                          <span>{isAr ? 'توجيه GPS' : 'GPS Direct'}</span>
                        </button>
                        {arc.source === 'cloud' && arc.status === 'active' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateArchiveFieldStatus(arc.id, 'verified_field', arc.notes);
                              setArchives((prev) =>
                                prev.map((x) =>
                                  x.id === arc.id ? { ...x, status: 'verified_field' } : x,
                                ),
                              );
                            }}
                            className="px-2 py-1 text-[10.5px] bg-emerald-950/50 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-500/35 rounded-[2px] flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{isAr ? 'تم التحقق' : 'Vérifié'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteCloudScanArchive(arc.id);
                            setArchives((prev) => prev.filter((x) => x.id !== arc.id));
                          }}
                          className="px-1.5 py-1 text-[10.5px] text-rose-300 hover:text-rose-200 ms-auto cursor-pointer"
                          title={isAr ? 'حذف' : 'Supprimer'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}

                {cloudLibs.length > 0 && (
                  <div className="pt-2 border-t border-[#1E2A3D] space-y-1.5">
                    <div className="text-[11px] font-semibold text-cyan-300">
                      {isAr
                        ? `مكتبات البصمة السحابية (${cloudLibs.length})`
                        : `Bibliothèques d’empreintes Cloud (${cloudLibs.length})`}
                    </div>
                    {cloudLibs.map((lib) => (
                      <div
                        key={lib.id}
                        className="bg-[#0A0F18] border border-[#1E2A3D] rounded-[2px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-200 truncate">
                          {lib.name} ({lib.points.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onLoadSignatureLibrary(lib.points, lib.matchClass);
                            onClose();
                          }}
                          className="px-2 py-0.5 text-[10.5px] bg-[#142033] text-cyan-200 border border-cyan-500/35 rounded-[2px] cursor-pointer"
                        >
                          {isAr ? 'تحميل' : 'Charger'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: FIELD EXPORTS (KML / GPX / PDF) */}
          {activeTab === 'exports' && (
            <div className="space-y-3">
              {!analysisResult && (
                <div className="text-xs text-amber-200 bg-amber-950/30 border border-amber-500/40 rounded-sm p-3">
                  {isAr
                    ? 'قم بتحليل منطقة على الخريطة أولاً لتفعيل التصدير الفوري لملفات Google Earth وGarmin وPDF.'
                    : 'Lancez d’abord une analyse sur la carte pour exporter vers Google Earth, Garmin ou PDF.'}
                </div>
              )}

              <div className="bg-[#0B1018] border border-[#1E2A3D] rounded-sm p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileDown className="w-4 h-4 text-emerald-400" />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        Google Earth (.KML)
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {isAr
                          ? 'يصدّر حدود المنطقة، الفراغات، المداخل، وبؤر الذهب والفضة ثلاثية الأبعاد.'
                          : 'Exporte le polygone de scan, cavités, entrées et caches Au/Ag.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="export-kml-btn"
                    disabled={!analysisResult}
                    onClick={handleExportKml}
                    className="px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-sm cursor-pointer disabled:opacity-40"
                  >
                    {isAr ? 'تنزيل KML' : 'Télécharger'}
                  </button>
                </div>
              </div>

              <div className="bg-[#0B1018] border border-[#1E2A3D] rounded-sm p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-cyan-300" />
                    <div>
                      <div className="text-xs font-semibold text-slate-100">
                        Garmin & GPS الميداني (.GPX)
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {isAr
                          ? 'ملف Waypoints قياسي لأجهزة GPS اليدوية وتطبيقات الخرائط أوفلاين (OsmAnd / Locus).'
                          : 'Waypoints GPX 1.1 pour GPS Garmin, OsmAnd et Locus hors-ligne.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="export-gpx-btn"
                    disabled={!analysisResult}
                    onClick={handleExportGpx}
                    className="px-3 py-1.5 text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white rounded-sm cursor-pointer disabled:opacity-40"
                  >
                    {isAr ? 'تنزيل GPX' : 'Télécharger'}
                  </button>
                </div>
              </div>

              <div className="bg-[#0B1018] border border-[#D4A43A]/45 rounded-sm p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-[#F0CC73]" />
                    <div>
                      <div className="text-xs font-semibold text-[#F0CC73]">
                        {isAr ? 'تقرير الميدان الكامل (PDF / طباعة)' : 'Dossier Terrain Complet (PDF)'}
                      </div>
                      <div className="text-[10.5px] text-slate-400">
                        {isAr
                          ? 'جدول الإحداثيات، Z-Score الخماسي، الذهب والفضة، وضبط XP Xtrem Hunter جاهز للطباعة.'
                          : 'Tableau GPS, convergence Z-Score 5x, Au/Ag et protocole XP Xtrem Hunter.'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="export-pdf-btn"
                    disabled={!analysisResult}
                    onClick={handlePrintPdf}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B] rounded-sm flex items-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{isAr ? 'تصدير PDF' : 'Imprimer PDF'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AWS LAMBDA TERRASCAN DEPLOY PACK */}
          {activeTab === 'aws_lambda' && (
            <div className="space-y-3">
              <div className="bg-[#0B1018] border border-[#D4A43A]/45 rounded-sm p-3 space-y-1.5">
                <div className="text-xs font-semibold text-[#F0CC73]">
                  {isAr
                    ? 'كود دالة AWS Lambda (Terrascan) الجاهز للنشر الفوري'
                    : 'Code AWS Lambda (Terrascan) prêt au déploiement'}
                </div>
                <div className="text-[10.5px] text-slate-300 leading-relaxed">
                  {isAr
                    ? 'انسخ هذا الكود وضعه مباشرة في ملف index.mjs داخل دالة Terrascan في AWS Lambda مع الإبقاء على متغيرات Copernicus CDSE الخاصة بك لتشغيل الدمج الخماسي (NDMI + NDVI + B11/B12 + VV/VH + DEM TPI) والمرجع الصيفي لـ 3 سنوات (<5% سحب) مباشرة من خادم AWS.'
                    : 'Collez ce module index.mjs dans votre fonction AWS Lambda Terrascan en conservant vos variables Copernicus CDSE pour exécuter la fusion 5 indicateurs + médiane d’été 3 ans (<5% nuages) directement sur AWS.'}
                </div>
                <div
                  dir="ltr"
                  className="text-[10px] font-mono text-emerald-300 bg-[#05070B] border border-[#1E2A3D] rounded-[2px] px-2 py-1 truncate"
                >
                  POST {TERRASCAN_LAMBDA_ENDPOINT}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-testid="copy-lambda-code-btn"
                  onClick={handleCopyLambda}
                  className="flex-1 py-2 px-3 text-xs font-semibold bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B] rounded-sm flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedLambda ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {copiedLambda
                      ? isAr
                        ? 'تم نسخ كود Lambda بالكامل'
                        : 'Code Lambda copié'
                      : isAr
                        ? 'نسخ كود Terrascan Lambda'
                        : 'Copier code Lambda'}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="download-lambda-code-btn"
                  onClick={handleDownloadLambda}
                  className="py-2 px-3 text-xs font-medium bg-[#121A28] hover:bg-[#1B263B] text-slate-100 border border-[#2B3B54] rounded-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-300" />
                  <span>.mjs</span>
                </button>
              </div>

              <pre
                dir="ltr"
                className="text-[10px] font-mono text-slate-300 bg-[#05070B] border border-[#1E2A3D] rounded-sm p-3 overflow-x-auto max-h-96 leading-relaxed"
              >
                {TERRASCAN_LAMBDA_CODE}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
