import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  FileText,
  Globe2,
  Languages,
  Library,
  Loader2,
  MapPin,
  Mountain,
  Radar,
  Radio,
  Ruler,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { TRANSLATIONS } from '../i18n/translations';
import { documentApi } from '../services/apiClient';
import type {
  AnalyzeDocumentRequest,
  DocumentAnalysisResult,
  DocumentLanguageOption,
  MoroccoCandidateZone,
} from '../types/document';
import type { Language } from '../types/geospatial';
import { DOCUMENT_SAMPLE_PRESETS } from '../utils/documentAnalysis';
import { detectSignsInText, type AnalyzedSignReport } from '../utils/signsEngine';
import { FieldEquipmentGuidePanel } from './FieldEquipmentGuidePanel';
import { OpenSourceArchivesPanel } from './OpenSourceArchivesPanel';
import { SignsSciencePanel } from './SignsSciencePanel';

interface DocumentAnalysisViewProps {
  lang: Language;
  result: DocumentAnalysisResult | null;
  onResultChange: (res: DocumentAnalysisResult | null) => void;
  selectedCandidateId: string | null;
  onViewCandidateOnMap: (candidate: MoroccoCandidateZone, triggerScan: boolean) => void;
  onInspectPlace1m?: (lat: number, lon: number, label: string) => void;
  anchorLat?: number;
  anchorLon?: number;
  analyzedSigns?: AnalyzedSignReport[];
  onAddSign?: (report: AnalyzedSignReport) => void;
  onRemoveSign?: (id: string) => void;
  onProjectSignToMap?: (report: AnalyzedSignReport, triggerScan: boolean) => void;
}

export const DocumentAnalysisView: React.FC<DocumentAnalysisViewProps> = ({
  lang,
  result,
  onResultChange,
  selectedCandidateId,
  onViewCandidateOnMap,
  onInspectPlace1m,
  anchorLat = 31.4167,
  anchorLon = -7.75,
  analyzedSigns = [],
  onAddSign,
  onRemoveSign,
  onProjectSignToMap,
}) => {
  const t = TRANSLATIONS[lang];
  const isRtl = lang === 'ar';
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [docSubTab, setDocSubTab] = useState<'documents' | 'opensource' | 'signs' | 'equipment'>('documents');
  const [title, setTitle] = useState('');
  const [sourceLanguage, setSourceLanguage] = useState<DocumentLanguageOption>('auto');
  const [regionHint, setRegionHint] = useState('');
  const [text, setText] = useState('');
  const [attachedImage, setAttachedImage] = useState<{
    name: string;
    mimeType: string;
    base64: string;
    previewUrl: string;
  } | null>(null);
  const [translationView, setTranslationView] = useState<'ar' | 'fr'>(
    lang === 'ar' ? 'ar' : 'fr',
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const detectedSignsFromDoc = React.useMemo(
    () =>
      detectSignsInText(
        `${text} ${result?.translation_ar ?? ''} ${result?.extracted_transcription ?? ''}`,
      ),
    [text, result],
  );

  const handleFileUpload = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (file.type.startsWith('image/')) {
      if (file.size > 6 * 1024 * 1024) {
        setErrorMsg(
          lang === 'ar'
            ? 'حجم الصورة يتجاوز الحد المسموح (6 ميجابايت).'
            : 'La taille de l’image dépasse la limite autorisée (6 Mo).',
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const commaIdx = dataUrl.indexOf(',');
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        setAttachedImage({
          name: file.name,
          mimeType: file.type,
          base64,
          previewUrl: dataUrl,
        });
      };
      reader.readAsDataURL(file);
    } else {
      const content = await file.text();
      setText(content);
      if (!title.trim()) {
        setTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = DOCUMENT_SAMPLE_PRESETS.find((s) => s.id === sampleId);
    if (!sample) return;
    setTitle(sample.title);
    setSourceLanguage(sample.language);
    setRegionHint(sample.regionHint);
    setText(sample.text);
    setAttachedImage(null);
    setErrorMsg(null);
  };

  const handleClear = () => {
    setTitle('');
    setSourceLanguage('auto');
    setRegionHint('');
    setText('');
    setAttachedImage(null);
    setErrorMsg(null);
    onResultChange(null);
  };

  const handleAnalyze = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setErrorMsg(null);

    const payload: AnalyzeDocumentRequest = {
      title: title.trim() || undefined,
      text: text.trim() || undefined,
      language: sourceLanguage,
      regionHint: regionHint.trim() || undefined,
      imageBase64: attachedImage?.base64,
      imageMimeType: attachedImage?.mimeType,
      uiLang: lang,
    };

    if ((!payload.text || payload.text.length < 5) && !payload.imageBase64) {
      setErrorMsg(
        lang === 'ar'
          ? 'يرجى لصق نص لا يقل عن 5 أحرف أو إرفاق صورة وثيقة.'
          : 'Veuillez saisir au moins 5 caractères ou joindre une image de document.',
      );
      return;
    }

    setIsAnalyzing(true);
    try {
      const data = await documentApi.analyze(payload);
      onResultChange(data);
      setTranslationView(lang === 'ar' ? 'ar' : 'fr');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'حدث خطأ أثناء الاتصال بالخادم.'
            : 'Erreur réseau lors de l’analyse.';
      setErrorMsg(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <section
      data-testid="document-analysis-view"
      className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#05070B]"
    >
      {/* Clean Sub-Workspace Switcher: Taqyid Documents vs Archaeological Signs Science */}
      <div className="shrink-0 bg-[#070A10] border-b border-[#1A2333] px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={isRtl ? 'الوثائق وعلم الإشارات' : 'Documents & Signes'}
          className="flex items-center gap-1 bg-[#05070B] border border-[#1E2A3D] rounded-sm p-0.5"
        >
          <button
            type="button"
            role="tab"
            data-testid="doc-subtab-documents"
            aria-selected={docSubTab === 'documents'}
            onClick={() => setDocSubTab('documents')}
            className={`px-3 py-1.5 text-xs font-medium rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors ${
              docSubTab === 'documents'
                ? 'bg-[#D4A43A]/20 text-[#F0CC73] border border-[#D4A43A]/60'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{isRtl ? 'التقييدات ووثائق الكنوز' : 'Manuscrits & Taqyids'}</span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="doc-subtab-opensource"
            aria-selected={docSubTab === 'opensource'}
            onClick={() => setDocSubTab('opensource')}
            className={`px-3 py-1.5 text-xs font-medium rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors ${
              docSubTab === 'opensource'
                ? 'bg-sky-500/20 text-sky-200 border border-sky-400/65'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            <Library className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isRtl ? 'وضع Open-Source · الأرشيفات القديمة' : 'Mode Open-Source · Archives'}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="doc-subtab-signs"
            aria-selected={docSubTab === 'signs'}
            onClick={() => setDocSubTab('signs')}
            className={`px-3 py-1.5 text-xs font-medium rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors ${
              docSubTab === 'signs'
                ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/60'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isRtl ? 'علم الإشارات والرموز الصخرية' : 'Science des Signes Rupestres'} ({analyzedSigns.length})
            </span>
          </button>
          <button
            type="button"
            role="tab"
            data-testid="doc-subtab-equipment"
            aria-selected={docSubTab === 'equipment'}
            onClick={() => setDocSubTab('equipment')}
            className={`px-3 py-1.5 text-xs font-medium rounded-[2px] flex items-center gap-1.5 cursor-pointer transition-colors ${
              docSubTab === 'equipment'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/60'
                : 'text-slate-400 hover:text-slate-100 border border-transparent'
            }`}
          >
            <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isRtl ? 'علوم الأسياخ و XP Xtrem Hunter' : 'Asyakh & XP Xtrem Hunter'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {docSubTab === 'documents' && text.trim().length >= 5 && (
            <button
              type="button"
              data-testid="doc-send-to-opensource-btn"
              onClick={() => setDocSubTab('opensource')}
              className="text-[11px] text-sky-200 hover:text-white bg-sky-500/15 border border-sky-400/45 rounded-sm px-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
            >
              <Library className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isRtl ? 'بحث تلقائي في الأرشيفات القديمة (Open-Source)' : 'Chercher dans les Archives Open-Source'}
              </span>
            </button>
          )}

          {detectedSignsFromDoc.length > 0 && docSubTab === 'documents' && (
            <button
              type="button"
              onClick={() => setDocSubTab('signs')}
              className="text-[11px] text-cyan-300 hover:text-cyan-200 bg-cyan-500/10 border border-cyan-500/35 rounded-sm px-2.5 py-1 cursor-pointer"
            >
              {isRtl
                ? `تم رصد ${detectedSignsFromDoc.length} إشارات في النص (${detectedSignsFromDoc.map((s) => s.nameAr).slice(0, 2).join(' · ')}) — فتح المختبر`
                : `${detectedSignsFromDoc.length} signe(s) détecté(s) dans le texte — Ouvrir le labo`}
            </button>
          )}
        </div>
      </div>

      {docSubTab === 'opensource' ? (
        <OpenSourceArchivesPanel
          lang={lang}
          initialQuery={text}
          initialRegionHint={regionHint}
          onViewCandidateOnMap={onViewCandidateOnMap}
          onInspectPlace1m={onInspectPlace1m}
        />
      ) : docSubTab === 'signs' ? (
        <SignsSciencePanel
          lang={lang}
          anchorLat={anchorLat}
          anchorLon={anchorLon}
          analyzedSigns={analyzedSigns}
          onAddSign={(rep) => onAddSign?.(rep)}
          onRemoveSign={(id) => onRemoveSign?.(id)}
          onProjectSignToMap={(rep, scan) => onProjectSignToMap?.(rep, scan)}
        />
      ) : docSubTab === 'equipment' ? (
        <FieldEquipmentGuidePanel lang={lang} />
      ) : (
        <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
      {/* Left Input Column */}
      <form
        onSubmit={handleAnalyze}
        className="w-full lg:w-[440px] shrink-0 bg-[#0A0E15] border-b lg:border-b-0 lg:border-e border-[#1A2333] p-4 sm:p-5 overflow-y-auto space-y-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[#D4A43A]">
            <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-sm font-semibold tracking-wide text-slate-100">
              {t.docSectionTitle}
            </h1>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            {t.docSectionSubtitle}
          </p>
        </div>

        {/* Title */}
        <div className="space-y-1">
          <label
            htmlFor="doc-title-input"
            className="block text-[11px] font-medium text-slate-300"
          >
            {t.docTitleLabel}
          </label>
          <input
            id="doc-title-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t.docTitlePlaceholder}
            className="w-full px-3 py-2 bg-[#07090E] border border-slate-700/80 rounded-md text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Language + Region Hint */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <div className="space-y-1">
            <label
              htmlFor="doc-lang-select"
              className="block text-[11px] font-medium text-slate-300"
            >
              {t.docLanguageLabel}
            </label>
            <select
              id="doc-lang-select"
              value={sourceLanguage}
              onChange={(e) =>
                setSourceLanguage(e.target.value as DocumentLanguageOption)
              }
              className="w-full px-2.5 py-2 bg-[#07090E] border border-slate-700/80 rounded-md text-xs text-slate-100 focus:outline-none focus:border-amber-400"
            >
              <option value="auto">{t.docLangAuto}</option>
              <option value="ar">{t.docLangAr}</option>
              <option value="darija">{t.docLangDarija}</option>
              <option value="fr">{t.docLangFr}</option>
              <option value="en">{t.docLangEn}</option>
              <option value="ber">{t.docLangBer}</option>
              <option value="es">{t.docLangEsOther}</option>
              <option value="other">{t.docLangEsOther}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="doc-region-input"
              className="block text-[11px] font-medium text-slate-300"
            >
              {t.docRegionHintLabel}
            </label>
            <input
              id="doc-region-input"
              type="text"
              value={regionHint}
              onChange={(e) => setRegionHint(e.target.value)}
              placeholder={t.docRegionHintPlaceholder}
              className="w-full px-2.5 py-2 bg-[#07090E] border border-slate-700/80 rounded-md text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Large Multilingual Text Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="doc-text-input"
              className="text-[11px] font-medium text-slate-300"
            >
              {t.docTextLabel}
            </label>
            <span className="text-[11px] font-mono text-slate-500 tabular-nums">
              {text.length} ch.
            </span>
          </div>
          <textarea
            id="doc-text-input"
            data-testid="doc-text-input"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t.docTextPlaceholder}
            className="w-full px-3 py-2.5 bg-[#07090E] border border-slate-700/80 rounded-md text-xs text-slate-100 placeholder:text-slate-500 leading-relaxed resize-y focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Upload .txt or Document Image */}
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,text/plain,image/png,image/jpeg,image/webp"
            onChange={handleFileUpload}
            className="hidden"
            id="doc-file-upload"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#07090E] hover:bg-slate-800/80 border border-slate-700/80 rounded-md text-xs text-slate-200 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.docUploadLabel}</span>
            </button>
            {(text || attachedImage || title || regionHint) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={t.docClearBtn}
                className="px-3 py-2 bg-[#07090E] hover:bg-slate-800 border border-slate-700/80 rounded-md text-xs text-slate-400 hover:text-rose-300 transition-colors cursor-pointer flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.docClearBtn}</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">{t.docUploadHint}</p>

          {attachedImage && (
            <div className="flex items-center justify-between gap-2 p-2 bg-[#07090E] border border-slate-700/80 rounded-md">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={attachedImage.previewUrl}
                  alt={attachedImage.name}
                  className="w-10 h-10 object-cover rounded border border-slate-700 shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-200 truncate">
                    {attachedImage.name}
                  </p>
                  <p className="text-[10px] text-amber-300">{t.docImageAttached}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                aria-label={t.docRemoveImageBtn}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Sample quick loaders */}
        <div className="pt-1 border-t border-slate-800/80 space-y-1.5">
          <span className="block text-[11px] font-medium text-slate-400">
            {t.docSamplesLabel}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {DOCUMENT_SAMPLE_PRESETS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                data-testid={`doc-sample-${sample.id}`}
                onClick={() => handleLoadSample(sample.id)}
                className="px-2.5 py-1.5 bg-[#07090E] hover:bg-slate-800 border border-slate-700/80 rounded text-[11px] text-slate-300 hover:text-amber-200 transition-colors cursor-pointer"
              >
                {isRtl ? sample.labelAr : sample.labelFr}
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-2.5 bg-rose-950/60 border border-rose-800/80 rounded-md text-xs text-rose-200 flex items-start gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <button
          type="submit"
          data-testid="doc-analyze-btn"
          disabled={isAnalyzing}
          className="w-full py-2.5 px-4 bg-amber-500 hover:bg-amber-400 disabled:bg-slate-700 disabled:text-slate-400 text-[#07090E] font-semibold text-xs rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t.docAnalyzingBtn}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>{t.docAnalyzeBtn}</span>
            </>
          )}
        </button>

        <p className="text-[11px] text-slate-500 leading-relaxed border-t border-slate-800/80 pt-3">
          {isRtl
            ? 'ملاحظة علمية: استخراج المعالم وتقدير الإحداثيات من التقييدات يمثل تحليلاً لغوياً وجغرافياً أولياً للدراسة والربط مع صور الأقمار الصناعية فقط.'
            : 'Note méthodologique : L’extraction de repères et le géocodage textuel constituent une aide à l’étude philologique et satellitaire, jamais une certitude terrain.'}
        </p>
      </form>

      {/* Right Structured Results & Morocco Candidate Mapper */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {!result ? (
          <div className="h-full min-h-[360px] flex flex-col items-center justify-center text-center max-w-xl mx-auto space-y-4">
            <div className="w-12 h-12 rounded-lg bg-[#0B0F17] border border-slate-800 flex items-center justify-center text-amber-400">
              <FileText className="w-6 h-6" aria-hidden="true" />
            </div>
            <h2 className="text-lg font-semibold text-slate-100 text-balance">
              {t.docEmptyTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
              {t.docEmptyDesc}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full pt-2 text-start">
              <div className="p-3 bg-[#0B0F17] border border-slate-800 rounded-md space-y-1">
                <span className="text-xs font-medium text-amber-300">
                  {t.docLandmarksTitle}
                </span>
                <p className="text-[11px] text-slate-400">
                  {isRtl
                    ? 'جبال، أودية، عيون، آبار، صخور، مسالك قوافل، أشجار وأضرحة.'
                    : 'Montagnes, oueds, sources, puits, rochers, pistes et ruines.'}
                </p>
              </div>
              <div className="p-3 bg-[#0B0F17] border border-slate-800 rounded-md space-y-1">
                <span className="text-xs font-medium text-cyan-300">
                  {t.docDirectionsTitle}
                </span>
                <p className="text-[11px] text-slate-400">
                  {isRtl
                    ? 'القبلة، مطلع الشمس، الخطوات، الأذرع، الباعات، الفراسخ وتحويلها للمتر.'
                    : 'Qibla, orient, pas, coudées, brasses, lieues et équivalents métriques.'}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-5xl mx-auto space-y-6" data-testid="doc-analysis-results">
            {/* Result Header + Disclaimer */}
            <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <h2 className="text-base font-semibold text-slate-100">
                    {result.title}
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>
                      {t.docDetectedLangLabel} :{' '}
                      <strong className="text-slate-200 font-medium">
                        {isRtl ? result.detected_language_ar : result.detected_language_fr}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {result.landmarks.length} {isRtl ? 'معالم' : 'repères'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {result.directions_and_measurements.length}{' '}
                      {isRtl ? 'مقاييس واتجاهات' : 'mesures'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 tabular-nums">
                      {result.candidates.length}{' '}
                      {isRtl ? 'مناطق مرشحة بالمغرب' : 'zones au Maroc'}
                    </span>
                  </div>
                </div>
                {result.aws_analyser?.connected && (
                  <span
                    data-testid="doc-aws-analyser-badge"
                    dir="ltr"
                    title={`POST ${result.aws_analyser.endpoint} · HTTP ${result.aws_analyser.http_status} · ${result.aws_analyser.latency_ms}ms`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 font-mono text-[10px] shrink-0 text-amber-200 bg-amber-950/45 border border-amber-500/45 rounded-[2px] font-semibold"
                  >
                    <span className="w-1.5 h-1.5 rounded-[1px] bg-amber-400 shrink-0" aria-hidden="true" />
                    <span>AWS /analyser: POST {result.aws_analyser.http_status ?? 200}</span>
                  </span>
                )}
              </div>

              <div className="p-2.5 bg-amber-500/8 border border-amber-500/30 rounded text-[11px] text-amber-200/90 leading-relaxed flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{isRtl ? result.disclaimer_ar : result.disclaimer_fr}</span>
              </div>
            </div>

            {/* Bilingual Translation & Summary */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                    <Languages className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>{t.docTranslationTitle}</span>
                  </div>
                  <div className="flex items-center gap-1 bg-[#07090E] border border-slate-800 rounded p-0.5">
                    <button
                      type="button"
                      onClick={() => setTranslationView('ar')}
                      className={`px-2 py-0.5 text-[11px] rounded cursor-pointer transition-colors ${
                        translationView === 'ar'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.docTranslationArTab}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTranslationView('fr')}
                      className={`px-2 py-0.5 text-[11px] rounded cursor-pointer transition-colors ${
                        translationView === 'fr'
                          ? 'bg-cyan-500/20 text-cyan-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.docTranslationFrTab}
                    </button>
                  </div>
                </div>
                <p
                  dir={translationView === 'ar' ? 'rtl' : 'ltr'}
                  className="text-xs text-slate-300 leading-relaxed whitespace-pre-line bg-[#07090E] border border-slate-800/80 rounded p-3"
                >
                  {translationView === 'ar'
                    ? result.translation_ar
                    : result.translation_fr}
                </p>
                {result.extracted_transcription &&
                  result.extracted_transcription !== text.trim() && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-slate-400">
                        {t.docTranscriptionTitle}
                      </span>
                      <p className="text-[11px] text-slate-400 bg-[#07090E] border border-slate-800/80 rounded p-2.5 whitespace-pre-line">
                        {result.extracted_transcription}
                      </p>
                    </div>
                  )}
              </div>

              <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <ScrollText className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>{t.docSummaryTitle}</span>
                </div>
                <p
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className="text-xs text-slate-200 leading-relaxed whitespace-pre-line"
                >
                  {isRtl ? result.summary_ar : result.summary_fr}
                </p>
                <div className="pt-2 border-t border-slate-800/80">
                  <p
                    dir={isRtl ? 'ltr' : 'rtl'}
                    className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-line"
                  >
                    {isRtl ? result.summary_fr : result.summary_ar}
                  </p>
                </div>
              </div>
            </div>

            {/* 3 Extraction Categories: Landmarks, Directions/Units, Clues/Symbols */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Landmarks & Terrain Clues */}
              <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <Mountain className="w-4 h-4 shrink-0" />
                  <span>{t.docLandmarksTitle}</span>
                </div>
                {result.landmarks.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.docNoItemsExtracted}</p>
                ) : (
                  <div className="space-y-2.5">
                    {result.landmarks.map((lm, i) => (
                      <div
                        key={`${lm.term_original}-${i}`}
                        className="p-2.5 bg-[#07090E] border border-slate-800/80 rounded space-y-1 min-w-0"
                      >
                        <div className="flex flex-col gap-0.5 text-xs min-w-0">
                          <span className="font-semibold text-slate-100 break-words">
                            {lm.term_original}
                          </span>
                          <span className="text-[11px] text-emerald-300 break-words">
                            {isRtl ? lm.category_ar : lm.category_fr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed break-words">
                          {isRtl ? lm.details_ar : lm.details_fr}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Directions, Distances & Historical Units */}
              <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                  <Ruler className="w-4 h-4 shrink-0" />
                  <span>{t.docDirectionsTitle}</span>
                </div>
                {result.directions_and_measurements.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.docNoItemsExtracted}</p>
                ) : (
                  <div className="space-y-2.5">
                    {result.directions_and_measurements.map((dm, i) => (
                      <div
                        key={`${dm.expression_original}-${i}`}
                        className="p-2.5 bg-[#07090E] border border-slate-800/80 rounded space-y-1 min-w-0"
                      >
                        <div className="flex flex-col gap-0.5 text-xs min-w-0">
                          <span className="font-semibold text-slate-100 break-words">
                            {dm.expression_original}
                          </span>
                          <span className="text-[11px] text-cyan-300 break-words">
                            {isRtl ? dm.direction_ar : dm.direction_fr}
                          </span>
                        </div>
                        {dm.estimated_meters_min !== null &&
                          dm.estimated_meters_max !== null && (
                            <p className="text-[11px] font-mono text-amber-300 tabular-nums">
                              {t.docEstimatedRangeLabel} : {dm.estimated_meters_min} –{' '}
                              {dm.estimated_meters_max} m
                            </p>
                          )}
                        <p className="text-[11px] text-slate-400 leading-relaxed break-words">
                          {isRtl ? dm.conversion_note_ar : dm.conversion_note_fr}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Clues & Symbols */}
              <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-3 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <Compass className="w-4 h-4 shrink-0" />
                  <span>{t.docCluesTitle}</span>
                </div>
                {result.clues_and_symbols.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.docNoItemsExtracted}</p>
                ) : (
                  <div className="space-y-2.5">
                    {result.clues_and_symbols.map((clue, i) => (
                      <div
                        key={`${clue.symbol_or_clue}-${i}`}
                        className="p-2.5 bg-[#07090E] border border-slate-800/80 rounded space-y-1 min-w-0"
                      >
                        <div className="flex flex-col gap-0.5 text-xs min-w-0">
                          <span className="font-semibold text-slate-100 break-words">
                            {clue.symbol_or_clue}
                          </span>
                          <span className="text-[11px] text-amber-300 break-words">
                            {isRtl ? clue.type_ar : clue.type_fr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed break-words">
                          {isRtl ? clue.significance_ar : clue.significance_fr}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Candidate Zones in Morocco */}
            <div className="bg-[#0B0F17] border border-slate-800 rounded-md p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Globe2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{t.docCandidatesTitle}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{t.docCandidatesSubtitle}</p>
                </div>
              </div>

              {result.candidates.length === 0 ? (
                <p className="text-xs text-slate-400">{t.docNoItemsExtracted}</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {result.candidates.map((cand) => {
                    const isSelected = selectedCandidateId === cand.id;
                    const clues = isRtl ? cand.matched_clues_ar : cand.matched_clues_fr;
                    return (
                      <div
                        key={cand.id}
                        data-testid={`doc-candidate-${cand.id}`}
                        className={`p-3.5 rounded-md border transition-colors space-y-2.5 ${
                          isSelected
                            ? 'bg-amber-500/8 border-amber-400/70'
                            : 'bg-[#07090E] border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                                {cand.id}
                              </span>
                              <h3 className="text-sm font-semibold text-slate-100 truncate">
                                {isRtl ? cand.name_ar : cand.name_fr}
                              </h3>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              {isRtl ? cand.region_ar : cand.region_fr}
                              <span aria-hidden="true"> · </span>
                              <span
                                className={
                                  cand.source_kind === 'nominatim_verified'
                                    ? 'text-emerald-400'
                                    : 'text-slate-400'
                                }
                              >
                                {cand.source_kind === 'nominatim_verified'
                                  ? t.docVerifiedPlaceTag
                                  : t.docInferredPlaceTag}
                              </span>
                            </p>
                          </div>

                          <div className="text-end shrink-0">
                            <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums block">
                              {cand.relevance_pct}%
                            </span>
                            <span className="text-[10px] text-slate-500">
                              {t.docApproxMatchTag}
                            </span>
                          </div>
                        </div>

                        <div
                          dir="ltr"
                          className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300 bg-[#0B0F17] border border-slate-800/80 rounded px-2.5 py-1.5 tabular-nums"
                        >
                          <span>
                            {cand.lat.toFixed(5)}, {cand.lon.toFixed(5)}
                          </span>
                          <span className="text-slate-400">
                            {t.docRadiusLabel}: ±{cand.suggested_radius_m} m
                          </span>
                        </div>

                        {clues.length > 0 && (
                          <p className="text-[11px] text-cyan-300/90">
                            <span className="text-slate-400">{t.docMatchedCluesLabel} : </span>
                            {clues.join(' · ')}
                          </p>
                        )}

                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {isRtl ? cand.reasoning_ar : cand.reasoning_fr}
                        </p>

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            data-testid={`doc-view-map-${cand.id}`}
                            onClick={() => onViewCandidateOnMap(cand, false)}
                            className="flex-1 px-3 py-1.5 bg-[#0B0F17] hover:bg-slate-800 border border-amber-500/50 text-amber-200 rounded text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.docViewOnMapBtn}</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`doc-scan-${cand.id}`}
                            onClick={() => onViewCandidateOnMap(cand, true)}
                            className="flex-1 px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-[#07090E] rounded text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Radar className="w-3.5 h-3.5 shrink-0" />
                            <span>{t.docViewAndScanBtn}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
        </div>
      )}
    </section>
  );
};
