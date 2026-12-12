import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWA';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="ios-glass fixed top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#FF9F0A]"
    >
      <WifiOff className="h-3.5 w-3.5" />
      <span className="whitespace-nowrap">Offline Mode · Local Data Active</span>
    </div>
  );
};

interface PWAInstallActionProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallActionProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="text-xs text-[#30D158] font-medium">
        Installed on Device
      </span>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="ios-blue-btn flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition whitespace-nowrap min-h-[44px]"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? 'Install App' : 'Add to Home Screen'}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className="ios-pill flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium text-white transition whitespace-nowrap min-h-[44px]"
      >
        <Smartphone className="h-4 w-4 text-[#0A84FF]" />
        <span>{isIOS ? 'Install on iPhone' : 'Install App Guide'}</span>
      </button>

      {showGuide && (
        <div
          className="ios-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="ios-glass w-full max-w-sm rounded-[28px] p-6 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="ios-title text-base font-semibold">Add Capra to Home Screen</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#8E8E93] hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 text-sm font-normal leading-relaxed text-[#D1D1D6]">
              {isIOS ? (
                <>
                  1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                  <br />
                  2. Scroll down and tap <strong>Add to Home Screen</strong>.
                </>
              ) : (
                <>
                  Open your browser menu (<strong>⋮</strong>) and choose{' '}
                  <strong>Install app</strong> or <strong>Add to Home Screen</strong> for
                  full offline barn access.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="ios-pill mt-5 w-full rounded-full py-3 text-sm font-medium text-white min-h-[44px]"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
