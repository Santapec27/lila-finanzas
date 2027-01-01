import React, { useEffect, useId, useRef } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from 'lucide-react';
import { cn, formatDateCO, getCycleRange, getMonthNameES } from '../utils/format';

/* -------------------------------------------------------------------------- */
/*                                    Card                                    */
/* -------------------------------------------------------------------------- */

export interface CardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: React.MouseEventHandler<HTMLDivElement>;
}

export const Card: React.FC<CardProps> = ({ children, className, onClick }) => (
  <div
    onClick={onClick}
    className={cn(
      'rounded-2xl border border-[#ECE5F9] bg-white p-4 shadow-card transition-all duration-150 sm:p-5',
      onClick && 'cursor-pointer active:scale-[0.99] hover:border-lilac-300',
      className
    )}
  >
    {children}
  </div>
);

/* -------------------------------------------------------------------------- */
/*                                   Button                                   */
/* -------------------------------------------------------------------------- */

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'pink';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
}

const BUTTON_VARIANTS: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-gradient-to-r from-[#7C5CFA] to-[#6B46C1] text-white shadow-soft active:from-[#6B46C1] active:to-[#582F9B] focus-visible:ring-lilac-400',
  secondary:
    'border border-[#E2D8F2] bg-white text-plum-800 active:bg-lilac-50 focus-visible:ring-lilac-300',
  ghost:
    'bg-transparent text-plum-700 active:bg-lilac-100/70 focus-visible:ring-lilac-300',
  danger:
    'bg-rose-500 text-white shadow-sm active:bg-rose-600 focus-visible:ring-rose-300',
  pink:
    'bg-gradient-to-r from-[#F6A6C1] to-[#E97DA4] text-white shadow-sm active:from-[#E97DA4] active:to-[#D13F74] focus-visible:ring-blush-300',
};

const BUTTON_SIZES: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'min-h-[40px] px-3.5 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-[50px] px-5 text-sm rounded-2xl gap-2',
};

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  fullWidth = false,
  disabled,
  className,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    disabled={disabled || loading}
    className={cn(
      'inline-flex shrink-0 items-center justify-center font-semibold transition-transform duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 disabled:active:scale-100',
      BUTTON_VARIANTS[variant],
      BUTTON_SIZES[size],
      fullWidth && 'w-full',
      className
    )}
    {...props}
  >
    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
    {children}
  </button>
);

/* -------------------------------------------------------------------------- */
/*                                   Input                                    */
/* -------------------------------------------------------------------------- */

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={fieldId} className="block text-xs font-semibold text-plum-800">
            {label}
            {props.required && <span className="ml-0.5 text-blush-500">*</span>}
          </label>
        )}
        <input
          ref={ref}
          id={fieldId}
          style={{ backgroundColor: props.disabled ? 'var(--bg-input-disabled)' : 'var(--bg-input)', opacity: 1 }}
          className={cn(
            'min-h-[44px] w-full rounded-xl border bg-white px-3.5 text-sm text-plum-900 placeholder:text-lavender-400 transition focus:outline-none focus:ring-2',
            error
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/60'
              : 'border-[#E2D8F2] focus:border-[#7C5CFA] focus:ring-lilac-200/70',
            'disabled:cursor-not-allowed disabled:bg-[#F5F1FD] disabled:text-plum-700/60',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-lavender-600">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

/* -------------------------------------------------------------------------- */
/*                                   Select                                   */
/* -------------------------------------------------------------------------- */

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, children, className, id, ...props }, ref) => {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={fieldId} className="block text-xs font-semibold text-plum-800">
            {label}
            {props.required && <span className="ml-0.5 text-blush-500">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={fieldId}
          style={{ backgroundColor: props.disabled ? 'var(--bg-input-disabled)' : 'var(--bg-input)', opacity: 1 }}
          className={cn(
            'min-h-[44px] w-full rounded-xl border bg-white px-3 text-sm text-plum-900 transition focus:outline-none focus:ring-2',
            error
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/60'
              : 'border-[#E2D8F2] focus:border-[#7C5CFA] focus:ring-lilac-200/70',
            'disabled:cursor-not-allowed disabled:bg-[#F5F1FD] disabled:text-plum-700/60',
            className
          )}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <p className="text-xs font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-lavender-600">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Select.displayName = 'Select';

/* -------------------------------------------------------------------------- */
/*                                  Textarea                                  */
/* -------------------------------------------------------------------------- */

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, className, id, rows = 3, ...props }, ref) => {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label htmlFor={fieldId} className="block text-xs font-semibold text-plum-800">
            {label}
            {props.required && <span className="ml-0.5 text-blush-500">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          style={{ backgroundColor: props.disabled ? 'var(--bg-input-disabled)' : 'var(--bg-input)', opacity: 1 }}
          className={cn(
            'w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-plum-900 placeholder:text-lavender-400 transition focus:outline-none focus:ring-2',
            error
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/60'
              : 'border-[#E2D8F2] focus:border-[#7C5CFA] focus:ring-lilac-200/70',
            'disabled:cursor-not-allowed disabled:bg-[#F5F1FD]',
            className
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs font-medium text-rose-600">{error}</p>
        ) : hint ? (
          <p className="text-xs text-lavender-600">{hint}</p>
        ) : null}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

/* -------------------------------------------------------------------------- */
/*                                 MoneyInput                                 */
/* -------------------------------------------------------------------------- */

export interface MoneyInputProps {
  label?: string;
  value: number | string;
  onChange: (val: string) => void;
  error?: string;
  hint?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  allowNegative?: boolean;
}

function formatMoneyDisplay(raw: number | string): string {
  if (raw === '' || raw === null || raw === undefined) return '';
  const str = String(raw).trim();
  if (!str) return '';
  const isNeg = str.startsWith('-');
  const unsigned = isNeg ? str.slice(1) : str;
  const [intPartRaw, decPart] = unsigned.split('.');
  const intDigits = intPartRaw.replace(/\D/g, '');
  if (!intDigits && decPart === undefined) return isNeg ? '-' : '';
  const formattedInt = intDigits
    ? Number(intDigits).toLocaleString('es-CO', { maximumFractionDigits: 0 })
    : '0';
  const suffix = decPart !== undefined ? `,${decPart.replace(/\D/g, '').slice(0, 2)}` : '';
  return `${isNeg ? '-' : ''}${formattedInt}${suffix}`;
}

export const MoneyInput: React.FC<MoneyInputProps> = ({
  label,
  value,
  onChange,
  error,
  hint,
  required,
  placeholder = '0',
  className,
  disabled,
  name,
  id,
  allowNegative = false,
}) => {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const displayValue = formatMoneyDisplay(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (!raw.trim()) {
      onChange('');
      return;
    }

    const isNeg = allowNegative && raw.trim().startsWith('-');
    const cleaned = raw.replace(/[^\d.,]/g, '');
    if (!cleaned) {
      onChange(isNeg ? '-' : '');
      return;
    }

    let normalized = '';
    const commaIdx = cleaned.lastIndexOf(',');
    if (commaIdx !== -1) {
      const intPart = cleaned.slice(0, commaIdx).replace(/\D/g, '');
      const decPart = cleaned.slice(commaIdx + 1).replace(/\D/g, '').slice(0, 2);
      normalized = `${intPart || '0'}.${decPart}`;
    } else {
      normalized = cleaned.replace(/\D/g, '');
    }

    if (normalized.includes('.')) {
      const [i, d] = normalized.split('.');
      normalized = `${i.replace(/^0+(?=\d)/, '') || '0'}.${d}`;
    } else {
      normalized = normalized.replace(/^0+(?=\d)/, '');
    }

    onChange(isNeg ? `-${normalized}` : normalized);
  };

  return (
    <div className={cn('w-full space-y-1.5', className)}>
      {label && (
        <label htmlFor={fieldId} className="block text-xs font-semibold text-plum-800">
          {label}
          {required && <span className="ml-0.5 text-blush-500">*</span>}
        </label>
      )}
      <div className="relative">
        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-lavender-500">
          $
        </span>
        <input
          id={fieldId}
          name={name}
          type="text"
          inputMode="decimal"
          required={required}
          disabled={disabled}
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          autoComplete="off"
          style={{ backgroundColor: disabled ? 'var(--bg-input-disabled)' : 'var(--bg-input)', opacity: 1 }}
          className={cn(
            'tabular-nums min-h-[44px] w-full rounded-xl border bg-white pl-8 pr-12 text-sm font-medium text-plum-900 placeholder:text-lavender-400 transition focus:outline-none focus:ring-2',
            error
              ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-200/60'
              : 'border-[#E2D8F2] focus:border-[#7C5CFA] focus:ring-lilac-200/70',
            disabled ? 'cursor-not-allowed text-plum-700/60' : ''
          )}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold tracking-wider text-lavender-400">
          COP
        </span>
      </div>
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-lavender-600">{hint}</p>
      ) : null}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                   Badge                                    */
/* -------------------------------------------------------------------------- */

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'lilac' | 'pink' | 'green' | 'amber' | 'red' | 'gray';
  className?: string;
}

const BADGE_VARIANTS: Record<NonNullable<BadgeProps['variant']>, string> = {
  lilac: 'bg-lilac-100 text-lilac-800 border-lilac-200',
  pink: 'bg-[#FDEBF2] text-[#C83E72] border-[#FAD0E0]',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-700 border-amber-200',
  red: 'bg-rose-50 text-rose-700 border-rose-200',
  gray: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const Badge: React.FC<BadgeProps> = ({ children, variant = 'lilac', className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-none whitespace-nowrap',
      BADGE_VARIANTS[variant],
      className
    )}
  >
    {children}
  </span>
);

/* -------------------------------------------------------------------------- */
/*                    Modal (100% solid opaque #FFFFFF sheet)                 */
/* -------------------------------------------------------------------------- */

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

const MODAL_SIZES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      style={{ backgroundColor: 'var(--backdrop)' }}
      className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ backgroundColor: 'var(--bg-surface)', opacity: 1 }}
        className={cn(
          'modal-sheet-opaque animate-sheet-up flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#ECE5F9] bg-white shadow-2xl sm:rounded-3xl',
          MODAL_SIZES[size]
        )}
      >
        {/* Drag handle indicator on mobile */}
        <div className="flex justify-center bg-[#FAF8FF] pt-2.5 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-[#D8C8F2]" />
        </div>
        <div
          style={{ backgroundColor: 'var(--bg-surface)', opacity: 1 }}
          className="flex items-start justify-between gap-4 border-b border-[#F0EBF8] bg-white px-5 py-3.5 sm:px-6"
        >
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-lg font-bold text-plum-900">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-lavender-600">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-plum-700 transition active:bg-lilac-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div
          style={{ backgroundColor: 'var(--bg-surface)', opacity: 1 }}
          className="safe-bottom flex-1 overflow-y-auto bg-white px-5 py-4 sm:px-6 sm:py-5"
        >
          {children}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               ConfirmDialog                                */
/* -------------------------------------------------------------------------- */

export interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirmar',
  cancelText = 'Cancelar',
  variant = 'danger',
  loading = false,
}) => (
  <Modal open={open} onClose={onClose} title={title} size="sm">
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl',
            variant === 'danger' ? 'bg-rose-50 text-rose-500' : 'bg-lilac-100 text-lilac-700'
          )}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <p className="pt-1 text-sm leading-relaxed text-plum-700">{message}</p>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={loading} fullWidth>
          {cancelText}
        </Button>
        <Button
          variant={variant === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
          fullWidth
        >
          {confirmText}
        </Button>
      </div>
    </div>
  </Modal>
);

/* -------------------------------------------------------------------------- */
/*                                ProgressBar                                 */
/* -------------------------------------------------------------------------- */

export interface ProgressBarProps {
  value: number;
  max?: number;
  color?: string;
  variant?: 'lilac' | 'pink' | 'green' | 'amber' | 'red';
  height?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const PROGRESS_VARIANTS: Record<NonNullable<ProgressBarProps['variant']>, string> = {
  lilac: 'bg-gradient-to-r from-[#9B6DF5] to-[#7C5CFA]',
  pink: 'bg-gradient-to-r from-[#F6A6C1] to-[#E97DA4]',
  green: 'bg-gradient-to-r from-emerald-400 to-emerald-500',
  amber: 'bg-gradient-to-r from-amber-400 to-amber-500',
  red: 'bg-gradient-to-r from-rose-400 to-rose-500',
};

const PROGRESS_HEIGHTS: Record<NonNullable<ProgressBarProps['height']>, string> = {
  sm: 'h-1.5',
  md: 'h-2.5',
  lg: 'h-3.5',
};

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  max = 100,
  color,
  variant = 'lilac',
  height = 'md',
  showLabel = false,
  className,
}) => {
  const safeMax = max > 0 ? max : 100;
  const rawPct = Number.isFinite(value) ? (value / safeMax) * 100 : 0;
  const clamped = Math.max(0, Math.min(100, rawPct));

  return (
    <div className={cn('w-full', className)}>
      <div
        className={cn(
          'w-full overflow-hidden rounded-full bg-[#F0EBF8]',
          PROGRESS_HEIGHTS[height]
        )}
        role="progressbar"
        aria-valuenow={Math.round(rawPct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cn(
            'h-full rounded-full transition-all duration-500 ease-out',
            !color && PROGRESS_VARIANTS[variant]
          )}
          style={{
            width: `${clamped}%`,
            ...(color ? { backgroundColor: color } : {}),
          }}
        />
      </div>
      {showLabel && (
        <div className="mt-1 flex justify-end text-xs font-semibold text-plum-700 tabular-nums">
          {Math.round(rawPct)}%
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                 EmptyState                                 */
/* -------------------------------------------------------------------------- */

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#DDD1F3] bg-[#FAF8FF] px-6 py-9 text-center">
    {icon && (
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-lilac-100 to-[#FDEBF2] text-lilac-700">
        {icon}
      </div>
    )}
    <h3 className="text-base font-bold text-plum-900">{title}</h3>
    <p className="mt-1 max-w-xs text-sm text-lavender-600">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

/* -------------------------------------------------------------------------- */
/*                               MonthSelector                                */
/* -------------------------------------------------------------------------- */

export interface MonthSelectorProps {
  year: number;
  month: number;
  onChange: (year: number, month: number) => void;
  cycleStartDay?: number;
  className?: string;
}

export const MonthSelector: React.FC<MonthSelectorProps> = ({
  year,
  month,
  onChange,
  cycleStartDay = 1,
  className,
}) => {
  const range = getCycleRange(year, month, cycleStartDay);
  const currentYear = new Date().getFullYear();
  const years: number[] = [];
  for (let y = Math.min(year - 2, currentYear - 3); y <= Math.max(year + 2, currentYear + 2); y++) {
    years.push(y);
  }

  const goPrev = () => {
    if (month === 1) onChange(year - 1, 12);
    else onChange(year, month - 1);
  };

  const goNext = () => {
    if (month === 12) onChange(year + 1, 1);
    else onChange(year, month + 1);
  };

  return (
    <div className={cn('inline-flex flex-col items-end', className)}>
      <div className="inline-flex min-h-[44px] items-center gap-0.5 rounded-2xl border border-[#ECE5F9] bg-white p-1 shadow-sm">
        <button
          type="button"
          onClick={goPrev}
          aria-label="Mes anterior"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-plum-700 transition active:bg-lilac-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-0.5 px-1">
          <Calendar className="hidden h-3.5 w-3.5 text-lilac-600 sm:block" />
          <select
            aria-label="Seleccionar mes"
            value={month}
            onChange={(e) => onChange(year, Number(e.target.value))}
            className="min-h-[36px] cursor-pointer rounded-lg bg-white py-1 pr-0.5 text-sm font-bold text-plum-900 focus:outline-none"
          >
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
              <option key={m} value={m}>
                {getMonthNameES(m)}
              </option>
            ))}
          </select>
          <select
            aria-label="Seleccionar año"
            value={year}
            onChange={(e) => onChange(Number(e.target.value), month)}
            className="tabular-nums min-h-[36px] cursor-pointer rounded-lg bg-white py-1 text-sm font-semibold text-lilac-700 focus:outline-none"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={goNext}
          aria-label="Mes siguiente"
          className="flex h-9 w-9 items-center justify-center rounded-xl text-plum-700 transition active:bg-lilac-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
      {cycleStartDay > 1 && (
        <span className="mt-1 pr-1 text-[11px] font-medium text-lavender-600 tabular-nums">
          Ciclo: {formatDateCO(range.start_date)} – {formatDateCO(range.end_date)}
        </span>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                                  StatCard                                  */
/* -------------------------------------------------------------------------- */

export interface StatCardProps {
  label: string;
  value: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: 'lilac' | 'pink' | 'purple' | 'emerald' | 'rose' | 'amber';
  trend?: { text: string; positive?: boolean };
  className?: string;
}

const STAT_ACCENTS: Record<
  NonNullable<StatCardProps['accent']>,
  { iconBg: string }
> = {
  lilac: { iconBg: 'bg-lilac-100 text-[#7C5CFA]' },
  pink: { iconBg: 'bg-[#FDEBF2] text-[#D13F74]' },
  purple: { iconBg: 'bg-[#F0E8FF] text-[#6B46C1]' },
  emerald: { iconBg: 'bg-emerald-50 text-emerald-600' },
  rose: { iconBg: 'bg-rose-50 text-rose-500' },
  amber: { iconBg: 'bg-amber-50 text-amber-600' },
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  accent = 'lilac',
  trend,
  className,
}) => {
  const style = STAT_ACCENTS[accent];
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-[#ECE5F9] bg-white p-3.5 shadow-card sm:p-4',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 flex-1 text-[11px] font-semibold uppercase tracking-wide text-lavender-600">
          {label}
        </p>
        {icon && (
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
              style.iconBg
            )}
          >
            {icon}
          </div>
        )}
      </div>
      <p className="tabular-nums mt-1.5 truncate text-base font-extrabold leading-tight tracking-tight text-plum-900 sm:text-lg">
        {value}
      </p>
      {(subtitle || trend) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2 py-0.5 font-semibold',
                trend.positive === false
                  ? 'bg-rose-50 text-rose-600'
                  : 'bg-emerald-50 text-emerald-700'
              )}
            >
              {trend.text}
            </span>
          )}
          {subtitle && <span className="text-lavender-600">{subtitle}</span>}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                               SectionHeader                                */
/* -------------------------------------------------------------------------- */

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actions,
}) => (
  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <h1 className="text-xl font-extrabold tracking-tight text-plum-900 sm:text-2xl">{title}</h1>
      {subtitle && <p className="mt-0.5 text-xs text-lavender-600 sm:text-sm">{subtitle}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

/* -------------------------------------------------------------------------- */
/*                                    Tabs                                    */
/* -------------------------------------------------------------------------- */

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: number;
}

export interface TabsProps<T extends string> {
  items: Array<TabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: TabsProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        'no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-[#ECE5F9] bg-[#F5F1FD] p-1',
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-all duration-150',
              active
                ? 'bg-white text-[#6B46C1] shadow-sm'
                : 'text-plum-700/80 active:bg-white/60'
            )}
          >
            {item.icon}
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge > 0 && (
              <span
                className={cn(
                  'ml-0.5 inline-flex min-w-[1.15rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums',
                  active ? 'bg-[#FDEBF2] text-[#C83E72]' : 'bg-lilac-200/80 text-lilac-800'
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  Spinner                                   */
/* -------------------------------------------------------------------------- */

export interface SpinnerProps {
  className?: string;
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ className, label }) => (
  <div className={cn('flex flex-col items-center justify-center gap-2.5 py-8', className)}>
    <div className="relative flex h-10 w-10 items-center justify-center">
      <div className="absolute inset-0 rounded-full border-4 border-lilac-100" />
      <div className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-[#7C5CFA] border-r-[#F6A6C1]" />
    </div>
    {label && <p className="text-xs font-medium text-lavender-600">{label}</p>}
  </div>
);

/* -------------------------------------------------------------------------- */
/*                                AlertBanner                                 */
/* -------------------------------------------------------------------------- */

export interface AlertBannerProps {
  variant?: 'info' | 'warning' | 'danger' | 'success';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const ALERT_VARIANTS: Record<NonNullable<AlertBannerProps['variant']>, string> = {
  info: 'border-lilac-200 bg-lilac-50 text-lilac-900',
  warning: 'border-amber-200 bg-amber-50 text-amber-900',
  danger: 'border-rose-200 bg-rose-50 text-rose-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
};

export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  children,
  className,
}) => (
  <div
    className={cn(
      'rounded-2xl border px-4 py-3 text-sm leading-relaxed',
      ALERT_VARIANTS[variant],
      className
    )}
  >
    {title && <p className="mb-0.5 font-bold">{title}</p>}
    <div>{children}</div>
  </div>
);
