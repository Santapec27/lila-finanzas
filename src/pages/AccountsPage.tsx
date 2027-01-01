import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  CreditCard,
  History,
  Pencil,
  PiggyBank,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useMobileApp } from '../context/MobileAppContext';
import type { Account, AccountType, Movement } from '../types/finance';
import { cn, formatCOP, formatDateCO, todayISODate } from '../utils/format';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Input,
  Modal,
  MoneyInput,
  SectionHeader,
  Select,
  Textarea,
} from '../components/ui';

const ACCOUNT_TYPE_META: Record<
  AccountType,
  { label: string; badgeVariant: 'lilac' | 'pink' | 'green' | 'amber' | 'gray' }
> = {
  banco: { label: 'Banco', badgeVariant: 'lilac' },
  billetera_digital: { label: 'Billetera digital', badgeVariant: 'pink' },
  efectivo: { label: 'Efectivo', badgeVariant: 'green' },
  ahorro: { label: 'Ahorro', badgeVariant: 'amber' },
  otro: { label: 'Otro', badgeVariant: 'gray' },
};

const COLOR_SWATCHES = [
  '#7C5CFA',
  '#8B68FF',
  '#E97DA4',
  '#F48FB1',
  '#70C1B3',
  '#6BB5E8',
  '#F29B7E',
  '#A78BFA',
];

const ICON_OPTIONS: Array<{ id: string; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'wallet', label: 'Billetera', Icon: Wallet },
  { id: 'building', label: 'Banco', Icon: Building2 },
  { id: 'smartphone', label: 'Celular', Icon: Smartphone },
  { id: 'banknote', label: 'Efectivo', Icon: Banknote },
  { id: 'piggy-bank', label: 'Ahorro', Icon: PiggyBank },
  { id: 'credit-card', label: 'Tarjeta', Icon: CreditCard },
];

function renderAccountIcon(iconId: string, type: AccountType) {
  const found = ICON_OPTIONS.find((o) => o.id === iconId);
  if (found) return <found.Icon className="h-5 w-5" />;
  if (type === 'banco') return <Building2 className="h-5 w-5" />;
  if (type === 'billetera_digital') return <Smartphone className="h-5 w-5" />;
  if (type === 'efectivo') return <Banknote className="h-5 w-5" />;
  if (type === 'ahorro') return <PiggyBank className="h-5 w-5" />;
  return <Wallet className="h-5 w-5" />;
}

interface AccountFormState {
  name: string;
  type: AccountType;
  initial_balance: string;
  opened_at: string;
  description: string;
  color: string;
  icon: string;
}

const emptyForm = (): AccountFormState => ({
  name: '',
  type: 'banco',
  initial_balance: '',
  opened_at: todayISODate(),
  description: '',
  color: '#7C5CFA',
  icon: 'wallet',
});

export const AccountsPage: React.FC = () => {
  const {
    accounts,
    createAccount,
    updateAccount,
    deleteAccount,
    getMovements,
    showToast,
  } = useMobileApp();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [form, setForm] = useState<AccountFormState>(emptyForm);
  const [formError, setFormError] = useState('');

  const [deleting, setDeleting] = useState<Account | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const [historyAccount, setHistoryAccount] = useState<Account | null>(null);

  const summary = useMemo(() => {
    return accounts.reduce(
      (acc, a) => ({
        available: acc.available + a.available_balance,
        savings: acc.savings + a.savings_held,
        total: acc.total + a.total_bank_balance,
      }),
      { available: 0, savings: 0, total: 0 }
    );
  }, [accounts]);

  const accountMovements: Movement[] = useMemo(() => {
    if (!historyAccount) return [];
    return getMovements({ account_id: historyAccount.id, include_linked: true, limit: 150 }).movements;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [historyAccount, getMovements]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm());
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (acc: Account) => {
    setEditing(acc);
    setForm({
      name: acc.name,
      type: acc.type,
      initial_balance: String(acc.initial_balance ?? 0),
      opened_at: acc.opened_at || todayISODate(),
      description: acc.description || '',
      color: acc.color || '#7C5CFA',
      icon: acc.icon || 'wallet',
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmed = form.name.trim();
    if (!trimmed) {
      setFormError('Escribe un nombre para la cuenta.');
      return;
    }
    const parsedBal = Number(form.initial_balance || '0');
    if (!Number.isFinite(parsedBal) || parsedBal < 0) {
      setFormError('Ingresa un saldo inicial válido.');
      return;
    }

    try {
      if (editing) {
        updateAccount(editing.id, {
          name: trimmed,
          type: form.type,
          initial_balance: parsedBal,
          opened_at: form.opened_at,
          description: form.description.trim(),
          color: form.color,
          icon: form.icon,
        });
        showToast('Cuenta actualizada', 'success');
      } else {
        createAccount({
          name: trimmed,
          type: form.type,
          initial_balance: parsedBal,
          opened_at: form.opened_at,
          description: form.description.trim(),
          color: form.color,
          icon: form.icon,
        });
        showToast('Cuenta creada', 'success');
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No pudimos guardar la cuenta.');
    }
  };

  const handleConfirmDelete = () => {
    if (!deleting) return;
    setDeleteError('');
    try {
      deleteAccount(deleting.id);
      showToast('Cuenta eliminada', 'info');
      setDeleting(null);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'ACCOUNT_IN_USE') {
        setDeleteError(
          'Esta cuenta ya tiene movimientos o metas de ahorro vinculadas. Para proteger tu historial, no se puede eliminar.'
        );
      } else {
        setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar la cuenta.');
      }
    }
  };

  return (
    <div className="space-y-4">
      <SectionHeader
        title="Mis cuentas"
        subtitle="Saldos reales, ahorros vinculados y dinero disponible"
        actions={
          <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>
            Nueva cuenta
          </Button>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Card className="p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-lavender-600">
            Disponible
          </p>
          <p className="tabular-nums mt-1 text-lg font-extrabold text-plum-900">
            {formatCOP(summary.available)}
          </p>
          <p className="text-[11px] text-lavender-600">Para gastar sin tocar metas</p>
        </Card>
        <Card className="p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-lavender-600">
            Ahorros vinculados
          </p>
          <p className="tabular-nums mt-1 text-lg font-extrabold text-[#6B46C1]">
            {formatCOP(summary.savings)}
          </p>
          <p className="text-[11px] text-lavender-600">Reservado en tus metas</p>
        </Card>
        <Card className="border-lilac-200 bg-gradient-to-br from-[#F5F0FF] to-[#FFF5F8] p-3.5 sm:p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B46C1]">
            Total bancario real
          </p>
          <p className="tabular-nums mt-1 text-lg font-extrabold text-plum-900">
            {formatCOP(summary.total)}
          </p>
          <p className="text-[11px] text-lavender-600">Disponible + ahorros</p>
        </Card>
      </div>

      {/* Account cards */}
      {accounts.length === 0 ? (
        <EmptyState
          icon={<Wallet className="h-6 w-6" />}
          title="Todavía no tienes cuentas"
          description="Agrega tu banco, billetera digital (Nequi, Daviplata, Nu) o efectivo para llevar tu control real."
          action={
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>
              Agregar mi primera cuenta
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {accounts.map((acc) => {
            const meta = ACCOUNT_TYPE_META[acc.type] ?? ACCOUNT_TYPE_META.otro;
            return (
              <Card key={acc.id} className="flex flex-col gap-3.5 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm"
                      style={{ backgroundColor: acc.color || '#7C5CFA' }}
                    >
                      {renderAccountIcon(acc.icon, acc.type)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-extrabold text-plum-900">
                        {acc.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge variant={meta.badgeVariant}>{meta.label}</Badge>
                        <span className="tabular-nums text-[11px] text-lavender-600">
                          Desde {formatDateCO(acc.opened_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {acc.description && (
                  <p className="text-xs text-lavender-600">{acc.description}</p>
                )}

                <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF8FF] p-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-lavender-600">Disponible</p>
                    <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-plum-900 sm:text-sm">
                      {formatCOP(acc.available_balance)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-lavender-600">Ahorros</p>
                    <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-[#6B46C1] sm:text-sm">
                      {formatCOP(acc.savings_held)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-lavender-600">Total real</p>
                    <p className="tabular-nums mt-0.5 break-words text-xs font-extrabold text-emerald-700 sm:text-sm">
                      {formatCOP(acc.total_bank_balance)}
                    </p>
                  </div>
                </div>

                {/* Wrapping action row */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<History className="h-3.5 w-3.5" />}
                    onClick={() => setHistoryAccount(acc)}
                  >
                    Ver movimientos
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Pencil className="h-3.5 w-3.5" />}
                    onClick={() => openEdit(acc)}
                  >
                    Editar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-rose-600 active:bg-rose-50"
                    icon={<Trash2 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setDeleteError('');
                      setDeleting(acc);
                    }}
                  >
                    Eliminar
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit account modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Editar cuenta' : 'Nueva cuenta'}
        subtitle="Configura tu saldo inicial real para llevar conciliaciones exactas"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <AlertBanner variant="danger">{formError}</AlertBanner>}

          <Input
            label="Nombre de la cuenta"
            required
            placeholder="Ej: Bancolombia, Nequi, Efectivo..."
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Tipo"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as AccountType }))}
            >
              <option value="banco">Banco</option>
              <option value="billetera_digital">Billetera digital</option>
              <option value="efectivo">Efectivo</option>
              <option value="ahorro">Cuenta de ahorro</option>
              <option value="otro">Otro</option>
            </Select>
            <Input
              type="date"
              label="Fecha de apertura"
              value={form.opened_at}
              onChange={(e) => setForm((f) => ({ ...f, opened_at: e.target.value }))}
            />
          </div>

          <MoneyInput
            label="Saldo inicial"
            value={form.initial_balance}
            onChange={(val) => setForm((f) => ({ ...f, initial_balance: val }))}
            hint="Saldo real al comenzar a llevar el control en Lila Finanzas."
          />

          <Textarea
            label="Descripción (opcional)"
            rows={2}
            placeholder="Ej: Cuenta para nómina o gastos diarios"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
          />

          <div className="space-y-2">
            <p className="text-xs font-semibold text-plum-800">Color</p>
            <div className="flex flex-wrap gap-2">
              {COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, color: swatch }))}
                  aria-label={`Color ${swatch}`}
                  className={cn(
                    'h-9 w-9 rounded-full border-2 transition active:scale-95',
                    form.color === swatch ? 'border-plum-900 scale-105 shadow-sm' : 'border-white'
                  )}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-plum-800">Ícono</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ICON_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, icon: id }))}
                  className={cn(
                    'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl border p-2 text-[10px] font-semibold transition',
                    form.icon === id
                      ? 'border-[#7C5CFA] bg-lilac-100 text-[#6B46C1]'
                      : 'border-[#ECE5F9] bg-white text-lavender-600'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" fullWidth onClick={() => setFormOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" fullWidth>
              {editing ? 'Guardar cambios' : 'Crear cuenta'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Account movement history sheet */}
      <Modal
        open={historyAccount !== null}
        onClose={() => setHistoryAccount(null)}
        title={historyAccount ? `Movimientos · ${historyAccount.name}` : 'Movimientos'}
        subtitle={
          historyAccount
            ? `Total bancario real: ${formatCOP(historyAccount.total_bank_balance)}`
            : undefined
        }
        size="lg"
      >
        {accountMovements.length === 0 ? (
          <div className="py-8 text-center text-sm text-lavender-600">
            Esta cuenta aún no tiene movimientos registrados.
          </div>
        ) : (
          <div className="space-y-2.5">
            {accountMovements.map((m) => {
              const incoming =
                m.type === 'income' ||
                m.type === 'savings_withdrawal' ||
                (m.type === 'transfer' && m.to_account_id === historyAccount?.id);
              const label =
                m.type === 'expense'
                  ? 'Gasto'
                  : m.type === 'income'
                    ? 'Ingreso'
                    : m.type === 'transfer'
                      ? incoming
                        ? 'Transferencia recibida'
                        : 'Transferencia enviada'
                      : m.type === 'debt_payment'
                        ? 'Abono a deuda'
                        : m.type === 'savings_deposit'
                          ? 'Aporte a ahorro'
                          : 'Retiro de ahorro';
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECE5F9] bg-[#FAF8FF] px-3.5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-plum-900">
                      {m.description || label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-lavender-600">
                      {formatDateCO(m.date)} · {label}
                      {m.category_name ? ` · ${m.category_name}` : ''}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'tabular-nums shrink-0 text-sm font-extrabold',
                      incoming ? 'text-emerald-600' : 'text-[#C83E72]'
                    )}
                  >
                    {incoming ? '+' : '-'}
                    {formatCOP(m.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Delete confirmation / ACCOUNT_IN_USE feedback */}
      <Modal
        open={deleting !== null && deleteError !== ''}
        onClose={() => {
          setDeleting(null);
          setDeleteError('');
        }}
        title="No se puede eliminar esta cuenta"
        size="sm"
      >
        <div className="space-y-4">
          <AlertBanner variant="warning">{deleteError}</AlertBanner>
          <Button
            fullWidth
            onClick={() => {
              setDeleting(null);
              setDeleteError('');
            }}
          >
            Entendido
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleting !== null && deleteError === ''}
        onClose={() => setDeleting(null)}
        onConfirm={handleConfirmDelete}
        title="Eliminar cuenta"
        message={
          deleting
            ? `¿Segura que quieres eliminar "${deleting.name}"? Solo se permite si no tiene movimientos ni ahorros vinculados.`
            : ''
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
      />
    </div>
  );
};

export default AccountsPage;
