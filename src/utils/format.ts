import type { CycleRange, Frequency } from '../types/finance';

const MONTHS_ES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
] as const;

const MONTHS_SHORT_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
] as const;

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

export function formatCOP(
  value: number | null | undefined,
  options?: { showDecimals?: boolean }
): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '$ 0';
  const showDecimals = options?.showDecimals ?? false;
  const formatted = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(num);
  return formatted.replace(/\u00A0/g, ' ');
}

export function formatCompactCOP(value: number | null | undefined): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '$0';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(abs >= 10_000_000 ? 0 : 1)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return `${sign}$${Math.round(abs)}`;
}

export function parseISODate(iso: string): Date {
  if (typeof iso !== 'string') return new Date(NaN);
  const match = ISO_DATE_RE.exec(iso);
  if (!match) return new Date(NaN);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return new Date(NaN);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    return new Date(NaN);
  }
  return d;
}

export function isValidISODate(iso: unknown): iso is string {
  if (typeof iso !== 'string') return false;
  return !Number.isNaN(parseISODate(iso).getTime());
}

export function toISODate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function todayISODate(timeZone = 'America/Bogota'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }
}

export function formatDateCO(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
}

export function getMonthNameES(month: number, short = false): string {
  const idx = Math.max(1, Math.min(12, Math.floor(month))) - 1;
  return short ? MONTHS_SHORT_ES[idx] : MONTHS_ES[idx];
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Fecha ISO inválida: ${iso}`);
  }
  d.setUTCDate(d.getUTCDate() + Math.trunc(days));
  return toISODate(d);
}

export function diffDays(fromIso: string, toIso: string): number {
  const a = parseISODate(fromIso);
  const b = parseISODate(toIso);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return 0;
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

export function addMonthsAnchored(
  iso: string,
  months: number,
  anchorDay: number | null = null
): string {
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Fecha ISO inválida: ${iso}`);
  }
  const day =
    anchorDay !== null && anchorDay !== undefined
      ? Math.max(1, Math.min(31, Math.trunc(anchorDay)))
      : d.getUTCDate();
  const totalMonths = d.getUTCFullYear() * 12 + d.getUTCMonth() + Math.trunc(months);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const lastDay = getDaysInMonth(targetYear, targetMonthIndex + 1);
  return `${targetYear}-${pad2(targetMonthIndex + 1)}-${pad2(Math.min(day, lastDay))}`;
}

export function addYearsAnchored(
  iso: string,
  years: number,
  anchorMonth: number | null = null,
  anchorDay: number | null = null
): string {
  const d = parseISODate(iso);
  if (Number.isNaN(d.getTime())) {
    throw new Error(`Fecha ISO inválida: ${iso}`);
  }
  const targetYear = d.getUTCFullYear() + Math.trunc(years);
  const month =
    anchorMonth !== null && anchorMonth !== undefined
      ? Math.max(1, Math.min(12, Math.trunc(anchorMonth)))
      : d.getUTCMonth() + 1;
  const day =
    anchorDay !== null && anchorDay !== undefined
      ? Math.max(1, Math.min(31, Math.trunc(anchorDay)))
      : d.getUTCDate();
  const lastDay = getDaysInMonth(targetYear, month);
  return `${targetYear}-${pad2(month)}-${pad2(Math.min(day, lastDay))}`;
}

export function shiftYearMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number } {
  const total = year * 12 + (month - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (((total % 12) + 12) % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

export function advanceOccurrenceDate(
  currentIso: string,
  frequency: Frequency,
  options: {
    customIntervalDays?: number | null;
    anchorDay?: number | null;
    anchorMonth?: number | null;
  } = {}
): string {
  switch (frequency) {
    case 'semanal':
      return addDays(currentIso, 7);
    case 'quincenal':
      return addDays(currentIso, 15);
    case 'mensual':
      return addMonthsAnchored(currentIso, 1, options.anchorDay ?? null);
    case 'anual':
      return addYearsAnchored(
        currentIso,
        1,
        options.anchorMonth ?? null,
        options.anchorDay ?? null
      );
    case 'personalizada': {
      const interval = Math.max(1, Math.trunc(Number(options.customIntervalDays) || 1));
      return addDays(currentIso, interval);
    }
    default:
      return addMonthsAnchored(currentIso, 1, options.anchorDay ?? null);
  }
}

export function getCycleRange(year: number, month: number, cycleStartDay = 1): CycleRange {
  const startDay = Math.max(1, Math.min(28, Math.floor(Number(cycleStartDay) || 1)));
  const startMonth = Math.max(1, Math.min(12, Math.floor(Number(month))));
  const startYear = Math.floor(Number(year));

  const startDate = `${startYear}-${pad2(startMonth)}-${pad2(startDay)}`;

  let endDate: string;
  if (startDay === 1) {
    const lastDay = getDaysInMonth(startYear, startMonth);
    endDate = `${startYear}-${pad2(startMonth)}-${pad2(lastDay)}`;
  } else {
    const nextMonth = startMonth === 12 ? 1 : startMonth + 1;
    const nextYear = startMonth === 12 ? startYear + 1 : startYear;
    endDate = `${nextYear}-${pad2(nextMonth)}-${pad2(startDay - 1)}`;
  }

  return {
    year: startYear,
    month: startMonth,
    cycle_start_day: startDay,
    start_date: startDate,
    end_date: endDate,
    label: `${getMonthNameES(startMonth)} ${startYear}`,
  };
}

export function getCurrentCycle(
  isoDate?: string,
  cycleStartDay = 1
): { year: number; month: number } {
  const target = isoDate || todayISODate();
  const parsed = parseISODate(target);
  const ref = Number.isNaN(parsed.getTime()) ? parseISODate(todayISODate()) : parsed;
  const startDay = Math.max(1, Math.min(28, Math.floor(Number(cycleStartDay) || 1)));

  let year = ref.getUTCFullYear();
  let month = ref.getUTCMonth() + 1;
  const dayOfMonth = ref.getUTCDate();

  if (dayOfMonth < startDay) {
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }

  return { year, month };
}

export function calc4x1000(amount: number): number {
  const num = Number(amount);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 0.004);
}
