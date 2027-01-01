import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  Edit3,
  Lock,
  Moon,
  Plus,
  RotateCcw,
  Shield,
  ShieldCheck,
  Smartphone,
  Sun,
  Tag,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import type { Category, ThemeMode } from '../types/finance';
import { LedgerError } from '../engine/accounting';
import { useMobileApp } from '../context/MobileAppContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Input,
  Modal,
  SectionHeader,
} from '../components/ui';
import { formatDateCO, getCurrentCycle, getCycleRange, todayISODate } from '../utils/format';

const CATEGORY_COLORS = [
  '#8B7CF6',
  '#F48FB1',
  '#70C1B3',
  '#7B9CFF',
  '#C084FC',
  '#EC7FA9',
  '#B388FF',
  '#9D81E8',
  '#F694B8',
  '#6BB5E8',
  '#F29B7E',
  '#B8A8D8',
];

export const SettingsPage: React.FC = () => {
  const {
    profile,
    categories,
    updateProfile,
    setPinLock,
    removePinLock,
    lockApp,
    createCategory,
    updateCategory,
    deleteCategory,
    exportBackupJson,
    restoreBackupJson,
    resetAllData,
    showToast,
    themeMode,
    resolvedTheme,
    setThemeMode,
  } = useMobileApp();

  /* ----------------------------- Profile state ---------------------------- */
  const [nameInput, setNameInput] = useState(profile.name);
  const [cycleDay, setCycleDay] = useState(String(profile.cycle_start_day || 1));

  const cyclePreview = useMemo(() => {
    const day = Math.max(1, Math.min(28, Math.trunc(Number(cycleDay) || 1)));
    const curr = getCurrentCycle(todayISODate(), day);
    return getCycleRange(curr.year, curr.month, day);
  }, [cycleDay]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const day = Math.max(1, Math.min(28, Math.trunc(Number(cycleDay) || 1)));
    if (!nameInput.trim()) {
      showToast('Escribe tu nombre para guardar el perfil.', 'error');
      return;
    }
    try {
      updateProfile({ name: nameInput.trim(), cycle_start_day: day });
      setCycleDay(String(day));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo actualizar el perfil.', 'error');
    }
  };

  /* --------------------------- Security (PIN) ----------------------------- */
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinModalMode, setPinModalMode] = useState<'enable' | 'change' | 'remove'>('enable');
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinBusy, setPinBusy] = useState(false);

  const openPinModal = (mode: 'enable' | 'change' | 'remove') => {
    setPinModalMode(mode);
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setPinError(null);
    setPinModalOpen(true);
  };

  const handleSubmitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);

    if (pinModalMode === 'remove') {
      if (!currentPin.trim()) {
        setPinError('Ingresa tu PIN o contraseña actual.');
        return;
      }
      try {
        setPinBusy(true);
        await removePinLock(currentPin.trim());
        setPinModalOpen(false);
      } catch (err) {
        setPinError(err instanceof Error ? err.message : 'PIN actual incorrecto.');
      } finally {
        setPinBusy(false);
      }
      return;
    }

    if (pinModalMode === 'change' && !currentPin.trim()) {
      setPinError('Ingresa tu PIN o contraseña actual.');
      return;
    }
    if (newPin.trim().length < 4 || newPin.trim().length > 12) {
      setPinError('El PIN o contraseña debe tener entre 4 y 12 caracteres.');
      return;
    }
    if (newPin.trim() !== confirmPin.trim()) {
      setPinError('La confirmación no coincide.');
      return;
    }

    try {
      setPinBusy(true);
      await setPinLock(
        newPin.trim(),
        pinModalMode === 'change' ? currentPin.trim() : undefined
      );
      setPinModalOpen(false);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'No se pudo configurar el PIN.');
    } finally {
      setPinBusy(false);
    }
  };

  /* --------------------------- Categories CRUD ---------------------------- */
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_COLORS[0]);
  const [catError, setCatError] = useState<string | null>(null);
  const [deleteCatTarget, setDeleteCatTarget] = useState<Category | null>(null);
  const [deleteCatError, setDeleteCatError] = useState<string | null>(null);

  const openCreateCat = () => {
    setEditingCat(null);
    setCatName('');
    setCatColor(CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length]);
    setCatError(null);
    setCatModalOpen(true);
  };

  const openEditCat = (cat: Category) => {
    setEditingCat(cat);
    setCatName(cat.name);
    setCatColor(cat.color || CATEGORY_COLORS[0]);
    setCatError(null);
    setCatModalOpen(true);
  };

  const handleSaveCat = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    if (!catName.trim()) {
      setCatError('Escribe el nombre de la categoría.');
      return;
    }
    try {
      if (editingCat) {
        updateCategory(editingCat.id, { name: catName.trim(), color: catColor });
        showToast('Categoría actualizada', 'success');
      } else {
        createCategory({ name: catName.trim(), color: catColor, icon: 'tag' });
        showToast('Categoría creada', 'success');
      }
      setCatModalOpen(false);
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'No se pudo guardar la categoría.');
    }
  };

  const handleDeleteCat = () => {
    if (!deleteCatTarget) return;
    setDeleteCatError(null);
    try {
      deleteCategory(deleteCatTarget.id);
      showToast('Categoría eliminada', 'info');
      setDeleteCatTarget(null);
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'CATEGORY_IN_USE') {
        setDeleteCatError(err.message);
      } else {
        setDeleteCatError(err instanceof Error ? err.message : 'No se pudo eliminar.');
      }
    }
  };

  /* --------------------------- Backup & Restore --------------------------- */
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingRestorePayload, setPendingRestorePayload] = useState<unknown | null>(null);
  const [restoreFilename, setRestoreFilename] = useState<string>('');
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [exportingBackup, setExportingBackup] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const handleExportBackup = async () => {
    try {
      setExportingBackup(true);
      const res = await exportBackupJson();
      showToast(
        res.shared ? `Respaldo compartido: ${res.filename}` : `Respaldo descargado: ${res.filename}`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo exportar el respaldo.', 'error');
    } finally {
      setExportingBackup(false);
    }
  };

  const handlePickBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setRestoreError(null);
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      setRestoreFilename(file.name);
      setPendingRestorePayload(parsed);
    } catch {
      setRestoreError(
        'El archivo seleccionado no es un JSON válido. Verifica que sea un respaldo generado por Lila Finanzas.'
      );
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingRestorePayload) return;
    setRestoreError(null);
    try {
      setRestoring(true);
      await restoreBackupJson(pendingRestorePayload);
      setPendingRestorePayload(null);
      setRestoreFilename('');
    } catch (err) {
      setRestoreError(
        err instanceof Error
          ? err.message
          : 'El respaldo es inválido o está corrupto. No se modificó tu información actual.'
      );
      setPendingRestorePayload(null);
    } finally {
      setRestoring(false);
    }
  };

  /* --------------------------- Double-Confirm Reset ----------------------- */
  const [resetStep, setResetStep] = useState<0 | 1 | 2>(0);
  const [resetPhrase, setResetPhrase] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleExecuteReset = async () => {
    if (resetPhrase.trim().toUpperCase() !== 'BORRAR') return;
    try {
      setResetting(true);
      await resetAllData();
      setResetStep(0);
      setResetPhrase('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudieron borrar los datos.', 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Configuración"
        subtitle="Personaliza tu perfil, seguridad local, categorías y respaldos"
      />

      {/* Privacy badge */}
      <AlertBanner variant="info" title="Privacidad garantizada">
        100 % privada y offline — tus datos viven únicamente en este dispositivo.
      </AlertBanner>

      {/* Appearance & Theme */}
      <Card className="space-y-3.5">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-lilac-100 text-lilac-700">
            {resolvedTheme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </div>
          <div>
            <h3 className="text-sm font-bold text-plum-900">Apariencia y tema</h3>
            <p className="text-[11px] text-lavender-600">
              {themeMode === 'system'
                ? `Siguiendo el modo del sistema (actualmente ${resolvedTheme === 'dark' ? 'oscuro' : 'claro'})`
                : themeMode === 'dark'
                  ? 'Modo oscuro ciruela nocturno activo'
                  : 'Modo claro lavanda suave activo'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'system', label: 'Sistema', hint: 'Auto', Icon: Smartphone },
              { id: 'light', label: 'Claro', hint: 'Lavanda', Icon: Sun },
              { id: 'dark', label: 'Oscuro', hint: 'Nocturno', Icon: Moon },
            ] as Array<{ id: ThemeMode; label: string; hint: string; Icon: React.FC<{ className?: string }> }>
          ).map(({ id, label, hint, Icon }) => {
            const active = themeMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setThemeMode(id)}
                aria-pressed={active}
                className={
                  active
                    ? 'flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-[#7C5CFA] bg-lilac-100 px-2 py-2 text-xs font-bold text-[#6B46C1] shadow-sm transition active:scale-[0.98]'
                    : 'flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-2 py-2 text-xs font-semibold text-plum-700 transition active:scale-[0.98]'
                }
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
                <span className="text-[10px] font-medium opacity-75">{hint}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Profile & Financial Cycle */}
      <Card className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-lilac-100 text-lilac-700">
            <User className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-plum-900">Perfil y ciclo financiero</h3>
            <p className="text-[11px] text-lavender-600">
              Define cuándo empieza tu mes financiero (por ejemplo, tu día de pago)
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3.5">
          <Input
            label="Tu nombre"
            required
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="¿Cómo quieres que te llamemos?"
          />

          <Input
            label="Día de inicio del ciclo financiero (1–28)"
            type="number"
            inputMode="numeric"
            min={1}
            max={28}
            required
            value={cycleDay}
            onChange={(e) => setCycleDay(e.target.value)}
          />

          <div className="flex items-center gap-2 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-3.5 py-2.5 text-xs">
            <Calendar className="h-4 w-4 shrink-0 text-lilac-600" />
            <span className="text-plum-700">
              Ciclo actual:{' '}
              <strong className="tabular-nums text-lilac-800">
                {formatDateCO(cyclePreview.start_date)} – {formatDateCO(cyclePreview.end_date)}
              </strong>
            </span>
          </div>

          <Button type="submit" fullWidth>
            Guardar perfil
          </Button>
        </form>
      </Card>

      {/* Local Security (PIN) */}
      <Card className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#FDEBF2] text-blush-600">
              {profile.has_pin_lock ? (
                <ShieldCheck className="h-4 w-4" />
              ) : (
                <Shield className="h-4 w-4" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-plum-900">Seguridad local</h3>
              <p className="text-[11px] text-lavender-600">
                Bloqueo opcional con PIN o contraseña (4–12 caracteres)
              </p>
            </div>
          </div>
          <Badge variant={profile.has_pin_lock ? 'green' : 'gray'}>
            {profile.has_pin_lock ? 'Activo' : 'Desactivado'}
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          {!profile.has_pin_lock ? (
            <Button
              variant="primary"
              fullWidth
              icon={<Lock className="h-4 w-4" />}
              onClick={() => openPinModal('enable')}
            >
              Activar bloqueo con PIN
            </Button>
          ) : (
            <>
              <Button
                variant="pink"
                icon={<Lock className="h-4 w-4" />}
                onClick={lockApp}
                className="flex-1 min-w-[140px]"
              >
                Bloquear ahora
              </Button>
              <Button
                variant="secondary"
                onClick={() => openPinModal('change')}
                className="flex-1 min-w-[120px]"
              >
                Cambiar PIN
              </Button>
              <Button
                variant="ghost"
                className="text-rose-500 active:bg-rose-50"
                onClick={() => openPinModal('remove')}
              >
                Quitar
              </Button>
            </>
          )}
        </div>
      </Card>

      {/* Expense Categories CRUD */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-lilac-100 text-lilac-700">
              <Tag className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-plum-900">
                Categorías de gastos ({categories.length})
              </h3>
              <p className="text-[11px] text-lavender-600">
                Agrega, renombra, cambia color o elimina tus categorías
              </p>
            </div>
          </div>
          <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreateCat}>
            Nueva
          </Button>
        </div>

        <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#F0EBF8] bg-[#FAF8FF] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                  style={{ backgroundColor: cat.color || '#9B6DF5' }}
                />
                <span className="truncate text-xs font-semibold text-plum-900">{cat.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  aria-label={`Editar ${cat.name}`}
                  onClick={() => openEditCat(cat)}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-plum-700 active:bg-lilac-100"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar ${cat.name}`}
                  onClick={() => {
                    setDeleteCatError(null);
                    setDeleteCatTarget(cat);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-rose-500 active:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Local Backups */}
      <Card className="space-y-3.5">
        <div>
          <h3 className="text-sm font-bold text-plum-900">Copias de seguridad 100 % locales</h3>
          <p className="text-[11px] text-lavender-600">
            Guarda un archivo JSON con toda tu información para cambiar de celular o restaurarlo cuando quieras.
          </p>
        </div>

        {restoreError && <AlertBanner variant="danger">{restoreError}</AlertBanner>}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            variant="primary"
            loading={exportingBackup}
            icon={<Download className="h-4 w-4" />}
            onClick={handleExportBackup}
            fullWidth
          >
            Exportar respaldo JSON
          </Button>
          <Button
            variant="secondary"
            loading={restoring}
            icon={<Upload className="h-4 w-4" />}
            onClick={() => fileInputRef.current?.click()}
            fullWidth
          >
            Restaurar respaldo JSON
          </Button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handlePickBackupFile}
        />
      </Card>

      {/* Danger Zone: Reset */}
      <Card className="space-y-3 border-rose-200 bg-rose-50/40">
        <div className="flex items-start gap-2.5">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
          <div>
            <h3 className="text-sm font-bold text-rose-900">Zona de reinicio</h3>
            <p className="text-xs text-rose-700">
              Elimina permanentemente cuentas, movimientos, deudas, ahorros, presupuestos y cierres guardados en este dispositivo.
            </p>
          </div>
        </div>
        <Button
          variant="danger"
          fullWidth
          icon={<Trash2 className="h-4 w-4" />}
          onClick={() => {
            setResetPhrase('');
            setResetStep(1);
          }}
        >
          Borrar todos mis datos y empezar de cero
        </Button>
      </Card>

      {/* PIN Modal */}
      <Modal
        open={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        title={
          pinModalMode === 'enable'
            ? 'Activar bloqueo con PIN'
            : pinModalMode === 'change'
              ? 'Cambiar PIN'
              : 'Quitar bloqueo con PIN'
        }
        size="sm"
      >
        <form onSubmit={handleSubmitPin} className="space-y-3.5">
          {pinError && <AlertBanner variant="danger">{pinError}</AlertBanner>}
          {(pinModalMode === 'change' || pinModalMode === 'remove') && (
            <Input
              label="PIN o contraseña actual"
              type="password"
              required
              autoComplete="current-password"
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
            />
          )}
          {pinModalMode !== 'remove' && (
            <>
              <Input
                label="Nuevo PIN o contraseña (4–12 caracteres)"
                type="password"
                required
                autoComplete="new-password"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
              />
              <Input
                label="Confirmar nuevo PIN"
                type="password"
                required
                autoComplete="new-password"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
              />
            </>
          )}
          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setPinModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              type="submit"
              variant={pinModalMode === 'remove' ? 'danger' : 'primary'}
              loading={pinBusy}
              fullWidth
            >
              {pinModalMode === 'remove' ? 'Desactivar PIN' : 'Guardar PIN'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category CRUD Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? 'Editar categoría' : 'Nueva categoría'}
        size="sm"
      >
        <form onSubmit={handleSaveCat} className="space-y-4">
          {catError && <AlertBanner variant="danger">{catError}</AlertBanner>}
          <Input
            label="Nombre"
            required
            placeholder="Ej. Cafeterías"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
          />
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-plum-800">Color</span>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Color ${color}`}
                  onClick={() => setCatColor(color)}
                  className={`h-8 w-8 rounded-full border-2 transition ${
                    catColor === color ? 'scale-110 border-plum-900' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setCatModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              Guardar
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Category Modal (CATEGORY_IN_USE) */}
      <Modal
        open={Boolean(deleteCatTarget)}
        onClose={() => {
          setDeleteCatTarget(null);
          setDeleteCatError(null);
        }}
        title="Eliminar categoría"
        size="sm"
      >
        <div className="space-y-4">
          {deleteCatError ? (
            <AlertBanner variant="danger" title="Categoría en uso">
              {deleteCatError}
            </AlertBanner>
          ) : (
            <p className="text-sm text-plum-700">
              ¿Segura que deseas eliminar la categoría <strong>{deleteCatTarget?.name}</strong>?
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => {
                setDeleteCatTarget(null);
                setDeleteCatError(null);
              }}
            >
              Cerrar
            </Button>
            {!deleteCatError && (
              <Button variant="danger" fullWidth onClick={handleDeleteCat}>
                Eliminar
              </Button>
            )}
          </div>
        </div>
      </Modal>

      {/* Confirm Restore JSON Modal */}
      <Modal
        open={Boolean(pendingRestorePayload)}
        onClose={() => setPendingRestorePayload(null)}
        title="Restaurar respaldo local"
        size="sm"
      >
        <div className="space-y-4">
          <AlertBanner variant="warning" title="Reemplazará tus datos actuales">
            El archivo <strong>{restoreFilename}</strong> reemplazará toda la información que
            tienes actualmente en este dispositivo. Si deseas conservarla, exporta primero un respaldo.
          </AlertBanner>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button
              variant="secondary"
              fullWidth
              disabled={restoring}
              onClick={() => setPendingRestorePayload(null)}
            >
              Cancelar
            </Button>
            <Button variant="primary" fullWidth loading={restoring} onClick={handleConfirmRestore}>
              Sí, restaurar respaldo
            </Button>
          </div>
        </div>
      </Modal>

      {/* Double-confirmed Reset Modal */}
      <Modal
        open={resetStep > 0}
        onClose={() => {
          setResetStep(0);
          setResetPhrase('');
        }}
        title={resetStep === 1 ? '¿Borrar todos tus datos?' : 'Confirmación final'}
        size="sm"
      >
        {resetStep === 1 ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-500">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <p className="text-sm text-plum-700">
                Esta acción eliminará todas tus cuentas, movimientos, metas, deudas, presupuestos y
                cierres guardados en este dispositivo. No se puede deshacer.
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="secondary" fullWidth onClick={() => setResetStep(0)}>
                Cancelar
              </Button>
              <Button variant="danger" fullWidth onClick={() => setResetStep(2)}>
                Continuar
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <AlertBanner variant="danger">
              Escribe la palabra <strong>BORRAR</strong> en mayúsculas para confirmar el reinicio
              completo de Lila Finanzas.
            </AlertBanner>
            <Input
              label="Escribe BORRAR"
              placeholder="BORRAR"
              value={resetPhrase}
              onChange={(e) => setResetPhrase(e.target.value)}
            />
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                variant="secondary"
                fullWidth
                disabled={resetting}
                onClick={() => {
                  setResetStep(0);
                  setResetPhrase('');
                }}
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                fullWidth
                loading={resetting}
                disabled={resetPhrase.trim().toUpperCase() !== 'BORRAR'}
                onClick={handleExecuteReset}
              >
                Borrar todo ahora
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default SettingsPage;
