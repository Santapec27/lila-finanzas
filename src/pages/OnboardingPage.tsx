import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  Lock,
  Moon,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import type { AccountType, ThemeMode } from '../types/finance';
import {
  cn,
  formatCOP,
  formatDateCO,
  getCurrentCycle,
  getCycleRange,
  todayISODate,
} from '../utils/format';
import { AlertBanner, Badge, Button, Card, Input, MoneyInput, Select } from '../components/ui';

interface DraftAccount {
  tempId: string;
  name: string;
  type: AccountType;
  initial_balance: string;
  color: string;
}

const ACCOUNT_SUGGESTIONS: Array<{
  label: string;
  type: AccountType;
  color: string;
}> = [
  { label: 'Bancolombia', type: 'banco', color: '#7C5CFA' },
  { label: 'Nequi', type: 'billetera_digital', color: '#E97DA4' },
  { label: 'Nu', type: 'banco', color: '#8B68FF' },
  { label: 'Efectivo', type: 'efectivo', color: '#70C1B3' },
];

const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  banco: 'Banco',
  billetera_digital: 'Billetera digital',
  efectivo: 'Efectivo',
  ahorro: 'Cuenta de ahorro',
  otro: 'Otro',
};

export const OnboardingPage: React.FC = () => {
  const { completeOnboarding, createAccount, showToast, themeMode, setThemeMode } = useMobileApp();

  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [cycleStartDay, setCycleStartDay] = useState<number>(1);
  const [usePin, setUsePin] = useState(false);
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [step1Error, setStep1Error] = useState('');

  // Step 2: real accounts added by the user (starts completely empty!)
  const [accName, setAccName] = useState('');
  const [accType, setAccType] = useState<AccountType>('banco');
  const [accBalance, setAccBalance] = useState('');
  const [accColor, setAccColor] = useState('#7C5CFA');
  const [draftAccounts, setDraftAccounts] = useState<DraftAccount[]>([]);
  const [step2Error, setStep2Error] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const cyclePreview = useMemo(() => {
    const today = todayISODate();
    const cycle = getCurrentCycle(today, cycleStartDay);
    return getCycleRange(cycle.year, cycle.month, cycleStartDay);
  }, [cycleStartDay]);

  const handleNextStep = () => {
    setStep1Error('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setStep1Error('Por favor escribe tu nombre para personalizar tu app.');
      return;
    }
    if (cycleStartDay < 1 || cycleStartDay > 28) {
      setStep1Error('El día de inicio del ciclo debe estar entre 1 y 28.');
      return;
    }
    if (usePin) {
      const trimmedPin = pin.trim();
      if (trimmedPin.length < 4 || trimmedPin.length > 12) {
        setStep1Error('El PIN o contraseña debe tener entre 4 y 12 caracteres.');
        return;
      }
      if (trimmedPin !== pinConfirm.trim()) {
        setStep1Error('La confirmación del PIN no coincide.');
        return;
      }
    }
    setStep(2);
  };

  const handleAddDraftAccount = () => {
    setStep2Error('');
    const trimmed = accName.trim();
    if (!trimmed) {
      setStep2Error('Escribe un nombre para la cuenta.');
      return;
    }
    const parsedBal = Number(accBalance || '0');
    if (!Number.isFinite(parsedBal) || parsedBal < 0) {
      setStep2Error('Ingresa un saldo inicial válido (puede ser 0).');
      return;
    }
    setDraftAccounts((prev) => [
      ...prev,
      {
        tempId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: trimmed,
        type: accType,
        initial_balance: accBalance || '0',
        color: accColor,
      },
    ]);
    setAccName('');
    setAccBalance('');
    setAccType('banco');
    setAccColor('#7C5CFA');
  };

  const handleRemoveDraft = (tempId: string) => {
    setDraftAccounts((prev) => prev.filter((a) => a.tempId !== tempId));
  };

  const handleFinish = async (skipAccounts = false) => {
    setSubmitting(true);
    setStep2Error('');
    try {
      await completeOnboarding({
        name: name.trim(),
        cycle_start_day: cycleStartDay,
        pin: usePin ? pin.trim() : null,
        theme_mode: themeMode,
      });

      if (!skipAccounts) {
        // Also save current typed account if the user filled the form without tapping "Agregar"
        const accountsToSave = [...draftAccounts];
        if (accName.trim()) {
          const parsedBal = Number(accBalance || '0');
          if (Number.isFinite(parsedBal) && parsedBal >= 0) {
            accountsToSave.push({
              tempId: 'pending',
              name: accName.trim(),
              type: accType,
              initial_balance: accBalance || '0',
              color: accColor,
            });
          }
        }

        const today = todayISODate();
        for (const draft of accountsToSave) {
          createAccount({
            name: draft.name,
            type: draft.type,
            initial_balance: Number(draft.initial_balance || '0'),
            opened_at: today,
            color: draft.color,
            icon: draft.type === 'efectivo' ? 'banknote' : 'wallet',
          });
        }
        if (accountsToSave.length > 0) {
          showToast(
            accountsToSave.length === 1
              ? 'Cuenta inicial creada'
              : `${accountsToSave.length} cuentas creadas`,
            'success'
          );
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No pudimos guardar tu configuración.';
      setStep2Error(msg);
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full items-center justify-center px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md space-y-5">
        {/* Progress indicator + compact theme selector */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                step === 1 ? 'w-10 bg-[#7C5CFA]' : 'w-5 bg-lilac-200'
              )}
            />
            <div
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                step === 2 ? 'w-10 bg-[#E97DA4]' : 'w-5 bg-lilac-200'
              )}
            />
          </div>
          <div className="inline-flex items-center gap-0.5 rounded-full border border-[#ECE5F9] bg-white p-1 shadow-sm">
            {(
              [
                { id: 'system', label: 'Auto', Icon: Smartphone },
                { id: 'light', label: 'Claro', Icon: Sun },
                { id: 'dark', label: 'Oscuro', Icon: Moon },
              ] as Array<{ id: ThemeMode; label: string; Icon: React.FC<{ className?: string }> }>
            ).map(({ id, label, Icon }) => {
              const active = themeMode === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setThemeMode(id)}
                  aria-label={`Tema ${label}`}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex h-7 items-center gap-1 rounded-full px-2 text-[11px] font-semibold transition',
                    active ? 'bg-lilac-100 text-[#6B46C1]' : 'text-lavender-600'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {step === 1 ? (
          <Card className="space-y-5 p-5 sm:p-6">
            {/* Brand emblem */}
            <div className="flex flex-col items-center text-center">
              <div className="gradient-lilac mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-white shadow-[0_12px_30px_-8px_rgba(124,92,250,0.45)]">
                <svg
                  viewBox="0 0 32 32"
                  className="h-9 w-9"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M16 3L19.4 12.6L29 16L19.4 19.4L16 29L12.6 19.4L3 16L12.6 12.6L16 3Z"
                    fill="currentColor"
                    fillOpacity="0.95"
                  />
                  <circle cx="24" cy="8" r="2" fill="#FFE8F0" />
                </svg>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-plum-900">
                Lila Finanzas
              </h1>
              <p className="mt-1.5 text-sm leading-relaxed text-lavender-600">
                Organiza tu dinero con calma y claridad. Tus datos viven 100% privados en tu teléfono.
              </p>
            </div>

            {step1Error && (
              <AlertBanner variant="danger">{step1Error}</AlertBanner>
            )}

            <div className="space-y-4">
              <Input
                label="¿Cómo te llamas?"
                placeholder="Ej: Valeria, Camila, Sofía..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoComplete="given-name"
              />

              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-plum-800">
                  <Calendar className="h-3.5 w-3.5 text-[#7C5CFA]" />
                  <span>Día de inicio del ciclo financiero</span>
                </label>
                <div className="grid grid-cols-[6.75rem_1fr] items-center gap-2.5">
                  <Select
                    value={cycleStartDay}
                    onChange={(e) => setCycleStartDay(Number(e.target.value))}
                    aria-label="Día de inicio del ciclo"
                  >
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        Día {d}
                      </option>
                    ))}
                  </Select>
                  <div className="min-w-0 rounded-xl border border-[#ECE5F9] bg-[#FAF8FF] px-3 py-2">
                    <p className="text-[11px] font-medium text-lavender-600">
                      Ciclo actual:
                    </p>
                    <p className="tabular-nums text-[11px] font-bold leading-snug text-plum-900 sm:text-xs">
                      {formatDateCO(cyclePreview.start_date)} – {formatDateCO(cyclePreview.end_date)}
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-lavender-600">
                  Ideal si tu quincena o salario llega en una fecha distinta al día 1.
                </p>
              </div>

              {/* Optional local PIN lock */}
              <div className="rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5 space-y-3">
                <button
                  type="button"
                  onClick={() => setUsePin((v) => !v)}
                  className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#7C5CFA] shadow-sm">
                      <Lock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-plum-900">
                        Proteger con PIN / contraseña local
                      </p>
                      <p className="text-[11px] text-lavender-600">
                        Opcional · 4 a 12 caracteres
                      </p>
                    </div>
                  </div>
                  <span
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                      usePin ? 'bg-[#7C5CFA]' : 'bg-[#D8C8F2]'
                    )}
                  >
                    <span
                      className={cn(
                        'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
                        usePin ? 'translate-x-6' : 'translate-x-1'
                      )}
                    />
                  </span>
                </button>

                {usePin && (
                  <div className="space-y-3 pt-1">
                    <Input
                      type="password"
                      label="PIN o contraseña (4–12 caracteres)"
                      placeholder="••••"
                      value={pin}
                      maxLength={12}
                      onChange={(e) => setPin(e.target.value)}
                      autoComplete="new-password"
                    />
                    <Input
                      type="password"
                      label="Confirmar PIN o contraseña"
                      placeholder="••••"
                      value={pinConfirm}
                      maxLength={12}
                      onChange={(e) => setPinConfirm(e.target.value)}
                      autoComplete="new-password"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-2xl bg-[#FDEBF2]/60 px-3.5 py-2.5 text-[11px] font-medium text-plum-800">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#D13F74]" />
              <span>Sin servidores ni cuentas en la nube: tu información solo existe aquí.</span>
            </div>

            <Button fullWidth size="lg" onClick={handleNextStep}>
              Continuar
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Card>
        ) : (
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-lilac-100 to-[#FDEBF2] text-[#7C5CFA]">
                <Wallet className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-plum-900">
                  Agrega tu primera cuenta
                </h2>
                <p className="text-xs text-lavender-600">
                  Toca una sugerencia rápida para llenar el nombre y escribe tu saldo real.
                </p>
              </div>
            </div>

            {/* Quick-fill chips — only populate the form inputs! */}
            <div className="flex flex-wrap gap-2">
              {ACCOUNT_SUGGESTIONS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setAccName(chip.label);
                    setAccType(chip.type);
                    setAccColor(chip.color);
                  }}
                  className={cn(
                    'min-h-[38px] rounded-full border px-3 text-xs font-semibold transition active:scale-95',
                    accName === chip.label
                      ? 'border-[#7C5CFA] bg-lilac-100 text-[#6B46C1]'
                      : 'border-[#E2D8F2] bg-white text-plum-800'
                  )}
                >
                  {chip.label}
                </button>
              ))}
            </div>

            {step2Error && <AlertBanner variant="danger">{step2Error}</AlertBanner>}

            <div className="space-y-3 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] p-3.5">
              <Input
                label="Nombre de la cuenta"
                placeholder="Ej: Mi cuenta principal"
                value={accName}
                onChange={(e) => setAccName(e.target.value)}
              />
              <Select
                label="Tipo de cuenta"
                value={accType}
                onChange={(e) => setAccType(e.target.value as AccountType)}
              >
                <option value="banco">Banco</option>
                <option value="billetera_digital">Billetera digital</option>
                <option value="efectivo">Efectivo</option>
                <option value="ahorro">Cuenta de ahorro</option>
                <option value="otro">Otro</option>
              </Select>
              <MoneyInput
                label="Saldo inicial real"
                placeholder="0"
                value={accBalance}
                onChange={setAccBalance}
                hint="Si prefieres empezar en $ 0, déjalo vacío."
              />
              <Button
                variant="secondary"
                fullWidth
                onClick={handleAddDraftAccount}
              >
                <Check className="h-4 w-4 text-[#7C5CFA]" />
                Agregar esta cuenta a la lista
              </Button>
            </div>

            {draftAccounts.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-plum-800">
                  Cuentas listas para crear ({draftAccounts.length})
                </p>
                {draftAccounts.map((draft) => (
                  <div
                    key={draft.tempId}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECE5F9] bg-white px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: draft.color }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-plum-900">
                          {draft.name}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <Badge variant="lilac">{ACCOUNT_TYPE_LABELS[draft.type]}</Badge>
                          <span className="tabular-nums text-xs font-semibold text-plum-700">
                            {formatCOP(Number(draft.initial_balance || '0'))}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveDraft(draft.tempId)}
                      aria-label={`Quitar ${draft.name}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-rose-500 active:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-1">
              <Button
                fullWidth
                size="lg"
                loading={submitting}
                onClick={() => handleFinish(false)}
                icon={<Sparkles className="h-4 w-4" />}
              >
                {draftAccounts.length > 0 || accName.trim()
                  ? 'Empezar con mis cuentas'
                  : 'Entrar a Lila Finanzas'}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="ghost"
                  onClick={() => setStep(1)}
                  disabled={submitting}
                  icon={<ArrowLeft className="h-4 w-4" />}
                >
                  Atrás
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => handleFinish(true)}
                  disabled={submitting}
                >
                  Omitir por ahora
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

export default OnboardingPage;
