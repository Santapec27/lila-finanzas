import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Eye, EyeOff, Lock, ShieldCheck, Unlock } from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import { AlertBanner, Button, Card } from '../components/ui';

export const LockScreenPage: React.FC = () => {
  const { profile, unlockWithPin } = useMobileApp();
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const triggerHapticError = () => {
    try {
      if (Capacitor.isNativePlatform()) {
        void Haptics.notification({ type: NotificationType.Error }).catch(() => undefined);
      }
    } catch {
      // Ignore on web
    }
  };

  const triggerHapticSuccess = () => {
    try {
      if (Capacitor.isNativePlatform()) {
        void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => undefined);
      }
    } catch {
      // Ignore on web
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!pin.trim()) {
      setError('Escribe tu PIN o contraseña para continuar.');
      triggerHapticError();
      return;
    }
    setLoading(true);
    try {
      const ok = await unlockWithPin(pin);
      if (!ok) {
        setError('El PIN o contraseña no es correcto. Intenta de nuevo.');
        setPin('');
        triggerHapticError();
      } else {
        triggerHapticSuccess();
      }
    } catch {
      setError('No pudimos verificar tu clave. Intenta nuevamente.');
      triggerHapticError();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <Card className="w-full max-w-sm space-y-6 p-6 text-center">
        <div className="flex flex-col items-center">
          <div className="gradient-lilac mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-[0_12px_30px_-8px_rgba(124,92,250,0.45)]">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-extrabold text-plum-900">
            Hola{profile.name ? `, ${profile.name}` : ''}
          </h1>
          <p className="mt-1 text-sm text-lavender-600">
            Ingresa tu PIN o contraseña local para abrir Lila Finanzas.
          </p>
        </div>

        {error && (
          <AlertBanner variant="danger" className="text-left">
            {error}
          </AlertBanner>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-left">
          <div className="space-y-1.5">
            <label htmlFor="unlock-pin" className="block text-xs font-semibold text-plum-800">
              PIN / Contraseña
            </label>
            <div className="relative">
              <input
                id="unlock-pin"
                type={showPin ? 'text' : 'password'}
                inputMode="text"
                autoComplete="current-password"
                autoFocus
                maxLength={12}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                style={{ backgroundColor: 'var(--bg-input)', opacity: 1 }}
                className="min-h-[48px] w-full rounded-xl border border-[#E2D8F2] bg-white pl-4 pr-12 text-center text-lg font-bold tracking-[0.2em] text-plum-900 placeholder:tracking-widest placeholder:text-lavender-400 focus:border-[#7C5CFA] focus:outline-none focus:ring-2 focus:ring-lilac-200/70"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? 'Ocultar clave' : 'Mostrar clave'}
                className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-xl text-lavender-600 active:bg-lilac-100"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            fullWidth
            size="lg"
            loading={loading}
            icon={<Unlock className="h-4 w-4" />}
          >
            Desbloquear
          </Button>
        </form>

        <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-lavender-600">
          <ShieldCheck className="h-3.5 w-3.5 text-[#7C5CFA]" />
          <span>Datos cifrados localmente en este dispositivo</span>
        </div>
      </Card>
    </div>
  );
};

export default LockScreenPage;
