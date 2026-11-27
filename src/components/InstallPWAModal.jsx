import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function InstallPWAModal() {
  const location = useLocation();
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [modalStep, setModalStep] = useState(null); // 'install' | 'ios' | 'installed' | null
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone) return;
    if (sessionStorage.getItem('pwa_modal_dismissed') === 'true') return;

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua);

    if (isIOS) {
      setModalStep('ios');
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setModalStep('install');
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstalling(false);
      if (sessionStorage.getItem('pwa_modal_dismissed') !== 'true') {
        setModalStep('installed');
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  // No interrumpe si el técnico abrió la web escaneando un chip NFC
  if (!modalStep || location.pathname.startsWith('/nfc/')) return null;

  const handleClose = () => {
    sessionStorage.setItem('pwa_modal_dismissed', 'true');
    setModalStep(null);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    setInstalling(true);

    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;

      if (outcome === 'accepted') {
        setModalStep('installed');
      } else {
        handleClose();
      }
    } catch (error) {
      console.error('Error al instalar PWA:', error);
    } finally {
      setDeferredPrompt(null);
      setInstalling(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[999] bg-ink/60 backdrop-blur-sm flex items-center justify-center p-5 font-sans">
      <div className="bg-white rounded-2xl max-w-[340px] w-full p-6 shadow-2xl relative text-center">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Cerrar"
          className="absolute top-4 right-4 text-steel-2 hover:text-ink text-lg leading-none bg-transparent border-none cursor-pointer p-1"
        >
          ✕
        </button>

        {modalStep === 'install' && (
          <>
            <img
              src="/icon-192.png"
              alt="Logo Trazo"
              className="w-16 h-16 rounded-2xl mx-auto mb-4 shadow-md object-cover"
            />
            <h2 className="font-oswald text-[20px] font-semibold uppercase tracking-wide text-ink m-0 mb-2">
              Instalá Trazo
            </h2>
            <p className="text-[13.5px] text-steel-2 leading-relaxed mb-6">
              Accedé más rápido desde tu pantalla de inicio y usá la app sin abrir el navegador.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleClose}
                disabled={installing}
                className="flex-1 py-2.5 px-4 rounded-xl bg-paper text-ink font-semibold text-[13.5px] border border-steel hover:bg-steel/40 transition-colors cursor-pointer"
              >
                Ahora no
              </button>
              <button
                type="button"
                onClick={handleInstallClick}
                disabled={installing}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red text-white font-semibold text-[13.5px] border-none hover:opacity-90 transition-opacity cursor-pointer"
              >
                {installing ? 'Instalando...' : 'Instalar'}
              </button>
            </div>
          </>
        )}

        {modalStep === 'ios' && (
          <>
            <img
              src="/icon-192.png"
              alt="Logo Trazo"
              className="w-16 h-16 rounded-2xl mx-auto mb-4 shadow-md object-cover"
            />
            <h2 className="font-oswald text-[20px] font-semibold uppercase tracking-wide text-ink m-0 mb-2">
              Instalá Trazo en tu iPhone
            </h2>
            <p className="text-[13px] text-steel-2 leading-relaxed mb-4">
              Para usar la app desde tu pantalla de inicio, seguí estos 2 pasos en Safari:
            </p>
            <div className="bg-paper border border-steel rounded-xl p-3.5 text-left text-[12.5px] text-ink space-y-2 mb-5">
              <p className="m-0">
                <strong>1.</strong> Tocá el botón <strong>Compartir</strong> (cuadrado con flecha hacia arriba) abajo en Safari.
              </p>
              <p className="m-0">
                <strong>2.</strong> Seleccioná <strong>“Agregar a inicio”</strong> y luego <strong>“Agregar”</strong>.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleClose}
                className="flex-1 py-2.5 px-4 rounded-xl bg-paper text-ink font-semibold text-[13.5px] border border-steel cursor-pointer"
              >
                Ahora no
              </button>
              <button
                type="button"
                onClick={() => setModalStep('installed')}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red text-white font-semibold text-[13.5px] border-none cursor-pointer"
              >
                Ya la instalé
              </button>
            </div>
          </>
        )}

        {modalStep === 'installed' && (
          <>
            <div className="w-14 h-14 rounded-full bg-green/15 text-[#2e7d32] flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
              ✓
            </div>
            <h2 className="font-oswald text-[20px] font-semibold uppercase tracking-wide text-ink m-0 mb-2">
              ¡Listo! App instalada
            </h2>
            <p className="text-[13.5px] text-steel-2 leading-relaxed mb-6">
              Trazo ya está en tu pantalla de inicio. Cerrá el navegador y abrí la app directamente desde su ícono.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="w-full py-2.5 px-4 rounded-xl bg-ink text-white font-semibold text-[13.5px] border-none hover:opacity-90 transition-opacity cursor-pointer"
            >
              Entendido
            </button>
          </>
        )}
      </div>
    </div>
  );
}