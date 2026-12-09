import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  MoreVertical,
  QrCode,
  RefreshCw,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/geospatial';

interface AndroidInstallModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  isIOS: boolean;
  isInstallable: boolean;
  onTriggerNativeInstall: () => Promise<boolean>;
}

export const AndroidInstallModal: React.FC<AndroidInstallModalProps> = ({
  open,
  onClose,
  lang,
  isIOS,
  isInstallable,
  onTriggerNativeInstall,
}) => {
  const isAr = lang === 'ar';
  const [installSuccess, setInstallSuccess] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [clearingCache, setClearingCache] = useState(false);

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://scan-maroc.ai.studio';

  useEffect(() => {
    if (!open) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 180,
      margin: 2,
      color: {
        dark: '#05070B',
        light: '#F8FAFC',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [open, appUrl]);

  if (!open) return null;

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const handleForceCacheReset = async () => {
    setClearingCache(true);
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore restricted cache errors
    } finally {
      window.location.reload();
    }
  };

  return (
    <div
      data-testid="android-install-modal"
      className="fixed inset-0 z-[1350] bg-black/80 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-[#0A0F18] border-t sm:border border-[#D4A43A]/55 rounded-t-2xl sm:rounded-sm p-5 pb-7 sm:pb-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet handle */}
        <div className="sm:hidden flex justify-center -mt-2 mb-1">
          <span className="w-10 h-1 rounded-full bg-slate-600/80" aria-hidden="true" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-[#141108] border border-[#D4A43A]/55 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5 text-[#F0CC73]" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-slate-50">
                {isAr
                  ? 'تحميل وتثبيت تطبيق AtlasSat Maroc'
                  : 'Télécharger l’application AtlasSat Maroc'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {isAr
                  ? 'نفس المنصة كاملة بجميع الخرائط والأدوات على هاتفك (Android / iOS)'
                  : 'La même plateforme complète avec cartes, scan 1m² et GPS sur téléphone'}
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="close-android-install-modal"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-white cursor-pointer"
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Primary 1-Click Direct Download/Install Action */}
        {isInstallable && !installSuccess && (
          <button
            type="button"
            data-testid="native-pwa-install-trigger"
            onClick={async () => {
              const ok = await onTriggerNativeInstall();
              if (ok) setInstallSuccess(true);
            }}
            className="w-full py-2.5 px-4 text-xs font-bold bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B] rounded-md flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-lg"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'تحميل وتثبيت التطبيق الآن (نقرة واحدة)'
                : 'Télécharger & Installer maintenant (1 clic)'}
            </span>
          </button>
        )}

        {installSuccess && (
          <div className="p-3 bg-emerald-950/60 border border-emerald-500/50 rounded-md flex items-center gap-2 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              {isAr
                ? 'تم تثبيت تطبيق AtlasSat بنجاح! ستجد أيقونة التطبيق على شاشة هاتفك.'
                : 'AtlasSat est installé ! L’icône apparaît sur l’écran d’accueil de votre appareil.'}
            </span>
          </div>
        )}

        {/* Scannable QR Code Card (PC -> Android Phone instant transfer) */}
        <div className="bg-[#060910] border border-[#1E2A3D] rounded-md p-3.5 flex flex-col sm:flex-row items-center gap-4">
          <div className="shrink-0 bg-white p-2 rounded-md border-2 border-[#D4A43A]/70 shadow-md">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={isAr ? 'رمز QR لتحميل التطبيق على أندرويد' : 'QR Code pour installer sur Android'}
                data-testid="android-download-qrcode"
                className="w-[124px] h-[124px] block"
              />
            ) : (
              <div className="w-[124px] h-[124px] flex items-center justify-center text-slate-800">
                <QrCode className="w-10 h-10" />
              </div>
            )}
          </div>
          <div className="space-y-1.5 text-center sm:text-start min-w-0 flex-1">
            <div className="flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold text-[#F0CC73]">
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isAr
                  ? 'افتح وثبّت مباشرة على هاتفك الأندرويد'
                  : 'Ouvrir & installer sur votre téléphone Android'}
              </span>
            </div>
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {isAr
                ? 'امسح رمز QR بكاميرا هاتفك الأندرويد لفتح نفس الموقع فوراً في متصفح Chrome وتثبيته كتطبيق على الشاشة الرئيسية.'
                : 'Scannez ce QR Code avec la caméra de votre téléphone Android pour ouvrir le site dans Chrome et l’installer sur votre écran d’accueil.'}
            </p>
            <div
              dir="ltr"
              className="px-2 py-1 bg-[#0C121D] border border-[#1E2A3D] rounded text-[10px] font-mono text-cyan-300 truncate"
            >
              {appUrl}
            </div>
          </div>
        </div>

        {/* Step-by-step Install Instructions */}
        <div className="bg-[#060910] border border-[#1A2333] rounded-md p-3.5 space-y-2.5 text-xs text-slate-300 leading-relaxed">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F0CC73]">
            {isIOS
              ? isAr
                ? 'التثبيت على iPhone (Safari)'
                : 'Installation sur iPhone (Safari)'
              : isAr
                ? 'خطوات التثبيت على أندرويد (Google Chrome)'
                : 'Installation sur Android (Google Chrome)'}
          </div>

          {isIOS ? (
            <ol className="space-y-2 list-decimal list-inside">
              <li>
                {isAr
                  ? 'اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                  : 'Appuyez sur le bouton Partager en bas de Safari.'}
              </li>
              <li>
                {isAr
                  ? 'اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen) ثم «إضافة».'
                  : 'Sélectionnez « Sur l’écran d’accueil » puis « Ajouter ».'}
              </li>
            </ol>
          ) : (
            <ol className="space-y-2">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D4A43A]/20 text-[#F0CC73] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  1
                </span>
                <span>
                  {isAr ? (
                    <>
                      افتح الرابط مباشرة في <strong>Google Chrome</strong> (وليس داخل واتساب).
                    </>
                  ) : (
                    <>
                      Ouvrez le lien directement dans <strong>Google Chrome</strong> (pas dans WhatsApp).
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D4A43A]/20 text-[#F0CC73] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  2
                </span>
                <span className="flex flex-wrap items-center gap-1">
                  {isAr ? (
                    <>
                      اضغط على قائمة <MoreVertical className="w-3.5 h-3.5 inline text-[#F0CC73]" /> ثم{' '}
                      <strong>«تثبيت التطبيق»</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.
                    </>
                  ) : (
                    <>
                      Appuyez sur <MoreVertical className="w-3.5 h-3.5 inline text-[#F0CC73]" /> puis{' '}
                      <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.
                    </>
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-[#D4A43A]/20 text-[#F0CC73] font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  3
                </span>
                <span>
                  {isAr ? (
                    <>
                      إذا ظهرت رسالة <strong>«Impossible d’installer»</strong>، اختر{' '}
                      <strong>«إنشاء اختصار / Créer un raccourci»</strong> — يُضاف بأيقونة AtlasSat ويعمل بملء الشاشة.
                    </>
                  ) : (
                    <>
                      Si Chrome indique <strong>« Impossible d’installer »</strong>, choisissez{' '}
                      <strong>« Créer un raccourci »</strong> — l’icône AtlasSat s’ajoute en plein écran.
                    </>
                  )}
                </span>
              </li>
            </ol>
          )}
        </div>

        {/* Utility Actions: Copy Link + Force Update/Clear Cache + Close */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            data-testid="copy-app-url-btn"
            onClick={() => void handleCopyAppUrl()}
            className="py-2 px-3 text-xs font-medium bg-[#0E1624] hover:bg-[#172338] text-cyan-200 border border-cyan-500/40 rounded-md flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            {copiedUrl ? (
              <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Copy className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {copiedUrl
                ? isAr
                  ? 'تم النسخ'
                  : 'Lien copié'
                : isAr
                  ? 'نسخ الرابط'
                  : 'Copier le lien'}
            </span>
          </button>

          <button
            type="button"
            data-testid="force-refresh-cache-btn"
            disabled={clearingCache}
            onClick={() => void handleForceCacheReset()}
            className="py-2 px-3 text-xs font-medium bg-[#141008] hover:bg-[#1E180B] text-[#F0CC73] border border-[#D4A43A]/45 rounded-md flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${clearingCache ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث النسخة' : 'Forcer MàJ'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="py-2 px-3 text-xs font-semibold bg-[#131B2A] hover:bg-[#1B263B] text-slate-200 border border-[#24324A] rounded-md cursor-pointer transition-colors"
          >
            {isAr ? 'إغلاق' : 'Fermer'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface PWAInstallButtonProps {
  lang: Language;
  onOpenInstallGuide?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  onOpenInstallGuide,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [localGuideOpen, setLocalGuideOpen] = useState(false);
  const isAr = lang === 'ar';

  if (isInstalled) {
    return null;
  }

  const handleClick = () => {
    if (onOpenInstallGuide) {
      onOpenInstallGuide();
    } else {
      setLocalGuideOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={handleClick}
        className="px-2.5 py-1.5 text-[11px] font-semibold bg-[#1B1508] hover:bg-[#271F0C] text-[#F0CC73] border border-[#D4A43A]/65 rounded-sm flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
        title={
          isAr
            ? 'تحميل وتثبيت التطبيق على الهاتف (Android / iOS)'
            : 'Télécharger & installer l’application sur téléphone (Android / iOS)'
        }
      >
        <Download className="w-3.5 h-3.5 text-[#F0CC73] shrink-0" />
        <span className="hidden sm:inline">
          {isAr ? 'تحميل التطبيق' : 'Télécharger App'}
        </span>
      </button>

      {!onOpenInstallGuide && (
        <AndroidInstallModal
          open={localGuideOpen}
          onClose={() => setLocalGuideOpen(false)}
          lang={lang}
          isIOS={isIOS}
          isInstallable={isInstallable}
          onTriggerNativeInstall={install}
        />
      )}
    </>
  );
};

interface AndroidInstallBannerProps {
  lang: Language;
  onOpenInstallModal: () => void;
}

export const AndroidInstallBanner: React.FC<AndroidInstallBannerProps> = ({
  lang,
  onOpenInstallModal,
}) => {
  const { isInstallable, isInstalled, bannerDismissed, dismissBanner, install } = usePWAInstall();
  const isAr = lang === 'ar';

  if (isInstalled || bannerDismissed) return null;

  return (
    <div
      data-testid="android-install-banner"
      dir={isAr ? 'rtl' : 'ltr'}
      className="lg:hidden shrink-0 bg-gradient-to-r from-[#131008] via-[#1B1509] to-[#0D131F] border-b border-[#D4A43A]/45 px-3 py-1.5 flex items-center justify-between gap-2 z-25"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Smartphone className="w-4 h-4 text-[#F0CC73] shrink-0" aria-hidden="true" />
        <span className="text-[11px] text-slate-100 truncate font-medium">
          {isAr
            ? 'حمّل تطبيق AtlasSat على هاتفك للخرائط والميدان'
            : 'Téléchargez l’application AtlasSat sur votre téléphone'}
        </span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          data-testid="android-banner-install-btn"
          onClick={() => {
            if (isInstallable) {
              void install();
            } else {
              onOpenInstallModal();
            }
          }}
          className="px-2.5 py-1 text-[10.5px] font-semibold bg-[#D4A43A] hover:bg-[#E2B54C] text-[#05070B] rounded-sm flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3 h-3 shrink-0" />
          <span>{isAr ? 'تحميل' : 'Télécharger'}</span>
        </button>
        <button
          type="button"
          onClick={dismissBanner}
          aria-label={isAr ? 'إغلاق' : 'Fermer'}
          className="p-1 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const isAr = lang === 'ar';

  if (isOnline) return null;

  return (
    <div
      data-testid="offline-indicator"
      className="fixed bottom-20 lg:bottom-3 left-3 z-[1250] flex items-center gap-2 rounded-sm bg-amber-950/95 border border-amber-400/60 px-3 py-1.5 text-[11px] font-medium text-amber-100 shadow-lg"
      dir={isAr ? 'rtl' : 'ltr'}
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
      <span>
        {isAr
          ? 'وضع الميدان بدون أنترنت — يتم استخدام الخرائط والأهداف المحفوظة'
          : 'Mode Hors-Ligne Terrain — Données et cartes en cache actives'}
      </span>
    </div>
  );
};
