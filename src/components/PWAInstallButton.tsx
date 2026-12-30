import { useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'sidebar-dark' | 'inline';
  className?: string;
}

export function PWAInstallButton({ variant = 'sidebar', className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide completely when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // Native Chromium prompt (Android / PC Chrome / Edge)
  // On iOS Safari or browsers without beforeinstallprompt, open a clear install guide
  const buttonLabel = isInstallable
    ? 'Instalo aplikacionin'
    : isIOS
      ? 'Instalo në iPhone / iPad'
      : 'Instalo në telefon ose PC';

  const buttonClasses =
    variant === 'sidebar-dark'
      ? `w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-orange-300 bg-orange-500/15 hover:bg-orange-500/25 border border-orange-400/30 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${className}`
      : variant === 'sidebar'
        ? `w-full flex items-center justify-center gap-2 px-3 py-1.5 text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${className}`
        : `inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-orange-700 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${className}`;

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={buttonClasses}>
        {isIOS ? (
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" />
        )}
        <span>{buttonLabel}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-white border border-slate-200 p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="Delivery Express"
                  className="w-10 h-10 rounded-xl shrink-0"
                />
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="font-display text-base font-bold text-slate-900 leading-tight"
                  >
                    Instalo Delivery Express
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isIOS ? 'Për iPhone & iPad (Safari)' : 'Për Android, iOS & PC'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
                aria-label="Mbyll"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-600 mb-5">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-50 text-orange-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Shtypni butonin{' '}
                    <strong className="inline-flex items-center gap-1 text-slate-900">
                      <Share className="w-3.5 h-3.5 text-orange-600" /> Share
                    </strong>{' '}
                    në shiritin e poshtëm të Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-50 text-orange-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Zbritni poshtë dhe zgjidhni{' '}
                    <strong className="text-slate-900">Add to Home Screen</strong> (Shto në ekranin
                    kryesor).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-50 text-orange-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Konfirmoni duke shtypur <strong className="text-slate-900">Add</strong> (Shto)
                    në këndin e sipërm djathtas.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3.5 text-sm text-slate-600 mb-5">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-slate-900">Android (Chrome):</strong> Hapni menynë{' '}
                    <span className="font-mono text-slate-800">⋮</span> dhe zgjidhni{' '}
                    <strong className="text-slate-900">Install app</strong> ose{' '}
                    <strong className="text-slate-900">Add to Home screen</strong>.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Share className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-slate-900">iOS (Safari):</strong> Shtypni{' '}
                    <strong className="text-slate-900">Share</strong> dhe pastaj{' '}
                    <strong className="text-slate-900">Add to Home Screen</strong>.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Monitor className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-slate-900">PC (Chrome / Edge):</strong> Klikoni ikonën e
                    instalimit në shiritin e adresës ose menynë e shfletuesit dhe zgjidhni{' '}
                    <strong className="text-slate-900">Install Delivery Express</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-lg bg-slate-100 hover:bg-slate-200 py-2 text-sm font-medium text-slate-800 transition-colors cursor-pointer"
            >
              U kuptua
            </button>
          </div>
        </div>
      )}
    </>
  );
}
