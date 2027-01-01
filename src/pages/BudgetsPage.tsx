import React, { useMemo, useState } from 'react';
import { AlertTriangle, Copy, Pencil, Target } from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import type { BudgetAlertLevel, BudgetCategoryItem } from '../types/finance';
import { cn, formatCOP, formatDateCO } from '../utils/format';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Modal,
  MoneyInput,
  ProgressBar,
  SectionHeader,
} from '../components/ui';

function alertVariant(level: BudgetAlertLevel): 'green' | 'lilac' | 'amber' | 'red' {
  if (level === 'excedido_100') return 'red';
  if (level === 'alerta_90') return 'amber';
  if (level === 'alerta_70') return 'lilac';
  return 'green';
}

function alertBadgeLabel(level: BudgetAlertLevel): string {
  if (level === 'excedido_100') return 'Excedido';
  if (level === 'alerta_90') return 'Alerta 90%';
  if (level === 'alerta_70') return 'Aviso 70%';
  return 'En orden';
}

export const BudgetsPage: React.FC = () => {
  const {
    activePeriod,
    getBudgets,
    saveBudgets,
    copyBudgetsFromPreviousMonth,
    showToast,
  } = useMobileApp();

  const summary = useMemo(
    () => getBudgets(activePeriod.year, activePeriod.month),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getBudgets, activePeriod.year, activePeriod.month]
  );

  const [globalOpen, setGlobalOpen] = useState(false);
  const [globalInput, setGlobalInput] = useState('');
  const [editingCat, setEditingCat] = useState<BudgetCategoryItem | null>(null);
  const [catInput, setCatInput] = useState('');
  const [modalError, setModalError] = useState('');

  const handleOpenGlobal = () => {
    setGlobalInput(summary.global_limit > 0 ? String(summary.global_limit) : '');
    setModalError('');
    setGlobalOpen(true);
  };

  const handleSaveGlobal = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError('');
    const amt = Number(globalInput || '0');
    if (!Number.isFinite(amt) || amt < 0) {
      setModalError('Ingresa un límite global válido.');
      return;
    }
    try {
      saveBudgets({
        year: activePeriod.year,
        month: activePeriod.month,
        global_limit: amt,
      });
      showToast('Presupuesto global guardado', 'success');
      setGlobalOpen(false);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'No pudimos guardar el presupuesto.');
    }
  };

  const handleOpenCategory = (item: BudgetCategoryItem) => {
    setEditingCat(item);
    setCatInput(item.limit > 0 ? String(item.limit) : '');
    setModalError('');
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCat) return;
    setModalError('');
    const amt = Number(catInput || '0');
    if (!Number.isFinite(amt) || amt < 0) {
      setModalError('Ingresa un monto válido.');
      return;
    }
    try {
      saveBudgets({
        year: activePeriod.year,
        month: activePeriod.month,
        items: [{ category_id: editingCat.category_id, amount: amt }],
      });
      showToast(`Presupuesto de "${editingCat.category_name}" actualizado`, 'success');
      setEditingCat(null);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'No pudimos guardar el límite.');
    }
  };

  const handleCopyPrevious = () => {
    try {
      const { copiedCount } = copyBudgetsFromPreviousMonth(
        activePeriod.year,
        activePeriod.month
      );
      if (copiedCount > 0) {
        showToast(`Se copiaron ${copiedCount} presupuestos del mes anterior`, 'success');
      } else {
        showToast('No había presupuestos guardados en el mes anterior', 'info');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo copiar.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Presupuestos"
        subtitle={`Ciclo ${formatDateCO(summary.start_date)} – ${formatDateCO(summary.end_date)}`}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={<Copy className="h-4 w-4 text-[#7C5CFA]" />}
            onClick={handleCopyPrevious}
          >
            Copiar del mes anterior
          </Button>
        }
      />

      {/* Alert banners for >=100%, >=90%, >=70% */}
      {summary.alerts.length > 0 && (
        <div className="space-y-2">
          {summary.alerts.map((alert, idx) => (
            <AlertBanner
              key={`${alert.scope}-${alert.category_id ?? 'g'}-${idx}`}
              variant={
                alert.alert_level === 'excedido_100'
                  ? 'danger'
                  : alert.alert_level === 'alerta_90'
                    ? 'warning'
                    : 'info'
              }
            >
              <div className="flex items-start gap-2 text-xs">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <span className="font-bold">
                    {alert.scope === 'global' ? 'Presupuesto global' : alert.name} (
                    <span className="tabular-nums">{Math.round(alert.percent)}%</span>):
                  </span>{' '}
                  {alert.message}
                </div>
              </div>
            </AlertBanner>
          ))}
        </div>
      )}

      {/* Monthly global summary card */}
      <Card className="border-lilac-200 bg-gradient-to-br from-[#F7F2FF] to-[#FFF5F8] space-y-3.5 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="gradient-lilac flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-soft">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wide text-[#6B46C1]">
                Límite mensual global
              </p>
              <p className="tabular-nums mt-0.5 text-2xl font-extrabold text-plum-900">
                {summary.global_limit > 0 ? formatCOP(summary.global_limit) : 'Sin definir'}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            icon={<Pencil className="h-3.5 w-3.5" />}
            onClick={handleOpenGlobal}
          >
            Editar
          </Button>
        </div>

        <ProgressBar
          value={summary.total_spent}
          max={summary.global_limit > 0 ? summary.global_limit : Math.max(summary.total_spent, 1)}
          variant={
            summary.global_limit === 0
              ? 'lilac'
              : summary.global_alert_level === 'excedido_100'
                ? 'red'
                : summary.global_alert_level === 'alerta_90'
                  ? 'amber'
                  : 'lilac'
          }
          height="lg"
        />

        <div className="grid grid-cols-3 gap-2 pt-0.5 text-center">
          <div className="rounded-2xl bg-white/80 p-2.5">
            <p className="text-[10px] font-bold uppercase text-lavender-600">Gastado</p>
            <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-[#C83E72] sm:text-sm">
              {formatCOP(summary.total_spent)}
            </p>
          </div>
          <div className="rounded-2xl bg-white/80 p-2.5">
            <p className="text-[10px] font-bold uppercase text-lavender-600">Disponible</p>
            <p
              className={cn(
                'tabular-nums mt-0.5 break-words text-xs font-extrabold sm:text-sm',
                summary.global_remaining >= 0 ? 'text-emerald-700' : 'text-rose-600'
              )}
            >
              {summary.global_limit > 0 ? formatCOP(summary.global_remaining) : '—'}
            </p>
          </div>
          <div className="rounded-2xl bg-white/80 p-2.5">
            <p className="text-[10px] font-bold uppercase text-lavender-600">Uso</p>
            <p className="tabular-nums mt-0.5 text-xs font-extrabold text-plum-900 sm:text-sm">
              {summary.global_limit > 0 ? `${Math.round(summary.global_percent)}%` : '—'}
            </p>
          </div>
        </div>
      </Card>

      {/* Per-category mobile cards */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-plum-900">Por categoría</h2>
          <span className="text-[11px] font-medium text-lavender-600">
            Toca una tarjeta para ajustar
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {summary.categories.map((item) => {
            const hasLimit = item.limit > 0;
            const barVariant = !hasLimit
              ? 'lilac'
              : item.alert_level === 'excedido_100'
                ? 'red'
                : item.alert_level === 'alerta_90'
                  ? 'amber'
                  : item.alert_level === 'alerta_70'
                    ? 'lilac'
                    : 'green';
            return (
              <Card
                key={item.category_id}
                onClick={() => handleOpenCategory(item)}
                className="space-y-2.5 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full"
                      style={{ backgroundColor: item.category_color || '#8B7CF6' }}
                    />
                    <h3 className="truncate text-sm font-bold text-plum-900">
                      {item.category_name}
                    </h3>
                  </div>
                  {hasLimit ? (
                    <Badge variant={alertVariant(item.alert_level)}>
                      {alertBadgeLabel(item.alert_level)} · {Math.round(item.percent)}%
                    </Badge>
                  ) : (
                    <Badge variant="gray">Sin límite</Badge>
                  )}
                </div>

                {hasLimit && (
                  <ProgressBar value={item.spent} max={item.limit} variant={barVariant} height="md" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-lavender-600">
                    Gastado:{' '}
                    <strong className="tabular-nums text-plum-900">{formatCOP(item.spent)}</strong>
                  </span>
                  {hasLimit ? (
                    <span className="text-lavender-600">
                      {item.remaining >= 0 ? 'Resta:' : 'Excedido:'}{' '}
                      <strong
                        className={cn(
                          'tabular-nums',
                          item.remaining >= 0 ? 'text-emerald-700' : 'text-rose-600'
                        )}
                      >
                        {formatCOP(Math.abs(item.remaining))}
                      </strong>
                    </span>
                  ) : (
                    <span className="font-semibold text-[#7C5CFA]">+ Definir límite</span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Global limit modal */}
      <Modal
        open={globalOpen}
        onClose={() => setGlobalOpen(false)}
        title="Presupuesto global mensual"
        subtitle="Define tu tope total de gastos para este ciclo"
        size="sm"
      >
        <form onSubmit={handleSaveGlobal} className="space-y-4">
          {modalError && <AlertBanner variant="danger">{modalError}</AlertBanner>}
          <MoneyInput
            label="Límite global del mes"
            value={globalInput}
            onChange={setGlobalInput}
            placeholder="0"
            hint="Escribe 0 si prefieres no usar un límite global."
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setGlobalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              Guardar límite
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category limit modal */}
      <Modal
        open={editingCat !== null}
        onClose={() => setEditingCat(null)}
        title={editingCat ? editingCat.category_name : 'Límite de categoría'}
        subtitle={
          editingCat ? `Gastado este ciclo: ${formatCOP(editingCat.spent)}` : undefined
        }
        size="sm"
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          {modalError && <AlertBanner variant="danger">{modalError}</AlertBanner>}
          <MoneyInput
            label="Presupuesto para esta categoría"
            value={catInput}
            onChange={setCatInput}
            placeholder="0"
            hint="Deja en 0 para quitar el límite de esta categoría."
          />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" fullWidth onClick={() => setEditingCat(null)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              Guardar
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default BudgetsPage;
