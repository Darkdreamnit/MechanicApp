import React, { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'footer';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install WrenchItGuide App"
          className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] md:min-h-[44px] px-2.5 sm:px-3 md:px-3.5 py-2 rounded-xl bg-[#181D27] hover:bg-[#232A38] border border-white/15 text-slate-100 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-[#F97316] shrink-0" />
          <span className="hidden min-[400px]:inline sm:hidden">Install</span>
          <span className="hidden sm:inline">Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#F97316]" />
          <span>Install App</span>
        </button>
      )}

      {showIOSGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
        >
          <div
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-[#131720] border border-white/15 rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-mono text-[#F97316]">iPhone &amp; iPad</div>
                <h3 id="ios-install-title" className="text-lg font-bold text-white">
                  Install Wrench<span className="text-red-500">It</span>Guide
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close install instructions"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Add WrenchItGuide to your Home Screen so your saved repair guides stay ready in your
              pocket—even in garages with no signal.
            </p>

            <ol className="space-y-3 text-xs text-slate-200">
              <li className="flex items-start gap-2.5 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
                <Share className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <span>
                  1. Tap the <strong>Share</strong> button in your Safari toolbar.
                </span>
              </li>
              <li className="flex items-start gap-2.5 bg-[#0B0D10] border border-white/10 rounded-xl p-3">
                <PlusSquare className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                <span>
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full min-h-[44px] rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
