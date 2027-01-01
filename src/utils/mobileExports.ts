import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { BackupPayload, LedgerState } from '../types/finance';
import {
  exportBackup,
  getMonthClosureView,
  getReportsData,
  listMovements,
} from '../engine/accounting';
import { formatCOP, formatDateCO } from './format';

const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  income: 'Ingreso',
  expense: 'Gasto',
  transfer: 'Transferencia',
  debt_payment: 'Pago de deuda',
  savings_deposit: 'Aporte a ahorro',
  savings_withdrawal: 'Retiro de ahorro',
};

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

function triggerWebDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function saveAndShareBinary(
  bytes: Uint8Array,
  filename: string,
  mimeType: string,
  title: string
): Promise<{ shared: boolean; filename: string }> {
  if (Capacitor.isNativePlatform()) {
    const base64 = uint8ToBase64(bytes);
    const written = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
    });
    await Share.share({
      title,
      text: `${title} — Lila Finanzas`,
      url: written.uri,
      dialogTitle: `Compartir ${title}`,
    });
    return { shared: true, filename };
  }

  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: mimeType,
  });
  triggerWebDownload(blob, filename);
  return { shared: false, filename };
}

export async function exportJsonBackupFile(
  state: LedgerState
): Promise<{ shared: boolean; filename: string; payload: BackupPayload }> {
  const payload = exportBackup(state);
  const json = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `lila-finanzas-respaldo-${stamp}.json`;

  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: 'Respaldo JSON Lila Finanzas',
      text: 'Copia de seguridad local de Lila Finanzas',
      url: written.uri,
      dialogTitle: 'Guardar o compartir respaldo JSON',
    });
    return { shared: true, filename, payload };
  }

  triggerWebDownload(new Blob([json], { type: 'application/json;charset=utf-8' }), filename);
  return { shared: false, filename, payload };
}

export async function exportExcelReportFile(
  state: LedgerState,
  year: number,
  month: number
): Promise<{ shared: boolean; filename: string }> {
  const report = getReportsData(state, { year, month });
  const closure = getMonthClosureView(state, report.period.year, report.period.month);
  const movData = listMovements(state, {
    from: report.period.start_date,
    to: report.period.end_date,
    include_linked: true,
    limit: 5000,
    offset: 0,
  });

  const wb = XLSX.utils.book_new();
  const periodRange = `${formatDateCO(report.period.start_date)} - ${formatDateCO(report.period.end_date)}`;

  // Sheet 1: Resumen
  const summaryRows = [
    [`Lila Finanzas — ${report.period.label} (${periodRange})`, ''],
    ['Indicador', 'Valor (COP)'],
    ['Saldo inicial total', closure.live.opening_total],
    ['Ingresos del ciclo', report.monthly_summary.income],
    ['Gastos del ciclo (incluye 4x1000)', report.monthly_summary.expense],
    ['Balance del ciclo (Ingresos - Gastos)', report.monthly_summary.balance],
    ['Pagos de deudas', report.monthly_summary.debt_payments],
    ['Aportes a ahorros', report.monthly_summary.savings_deposits],
    ['Retiros de ahorros', report.monthly_summary.savings_withdrawals],
    ['Transferencias (informativo)', report.monthly_summary.transfers],
    ['Impuesto 4x1000 vinculado', report.monthly_summary.fees_4x1000],
    ['Saldo final disponible', closure.live.ending_available],
    ['Ahorro apartado total', closure.live.ending_savings],
    ['Saldo final total consolidado', closure.live.ending_total],
    ['Deuda total pendiente', report.debts_report.summary.total_remaining],
    ['Tasa de ahorro (%)', report.monthly_summary.savings_rate],
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 36 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen');

  // Sheet 2: Movimientos
  const movRows = [
    ['Fecha', 'Tipo', 'Descripción', 'Cuenta', 'Categoría / Referencia', 'Método', 'Monto (COP)', 'Notas'],
    ...movData.movements.map((m) => [
      formatDateCO(m.date),
      MOVEMENT_TYPE_LABELS[m.type] || m.type,
      m.description,
      m.to_account_name ? `${m.account_name} -> ${m.to_account_name}` : m.account_name || '',
      m.category_name || m.income_type || m.debt_name || m.savings_goal_name || '—',
      m.payment_method || '—',
      m.amount,
      m.notes || '',
    ]),
  ];
  const wsMovs = XLSX.utils.aoa_to_sheet(movRows);
  wsMovs['!cols'] = [
    { wch: 13 },
    { wch: 18 },
    { wch: 30 },
    { wch: 22 },
    { wch: 24 },
    { wch: 15 },
    { wch: 16 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMovs, 'Movimientos');

  // Sheet 3: Gastos por categoría
  const catRows = [
    ['Categoría', 'Movimientos', 'Total (COP)', '% del gasto'],
    ...report.expenses_by_category.map((c) => [c.name, c.count, c.amount, c.percent]),
  ];
  const wsCats = XLSX.utils.aoa_to_sheet(catRows);
  wsCats['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, wsCats, 'Gastos por categoría');

  // Sheet 4: Presupuestos
  const budgetRows = [
    ['Categoría', 'Límite (COP)', 'Gastado (COP)', 'Restante (COP)', '% Uso', 'Estado'],
    [
      'GLOBAL',
      report.budget_performance.global_limit,
      report.budget_performance.total_spent,
      report.budget_performance.global_remaining,
      report.budget_performance.global_percent,
      report.budget_performance.global_alert_level,
    ],
    ...report.budget_performance.categories
      .filter((c) => c.limit > 0 || c.spent > 0)
      .map((c) => [c.category_name, c.limit, c.spent, c.remaining, c.percent, c.alert_level]),
  ];
  const wsBudget = XLSX.utils.aoa_to_sheet(budgetRows);
  wsBudget['!cols'] = [{ wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 10 }, { wch: 15 }];
  XLSX.utils.book_append_sheet(wb, wsBudget, 'Presupuestos');

  // Sheet 5: Deudas
  const debtRows = [
    ['Deuda', 'Acreedor', 'Tipo', 'Original', 'Pagado capital', 'Intereses', 'Restante', 'Estado'],
    ...report.debts_report.items.map((d) => [
      d.name,
      d.creditor,
      d.type,
      d.original_amount,
      d.paid_principal,
      d.paid_interest,
      d.remaining_amount,
      d.status,
    ]),
  ];
  const wsDebts = XLSX.utils.aoa_to_sheet(debtRows);
  wsDebts['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 },
    { wch: 15 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDebts, 'Deudas');

  // Sheet 6: Ahorros
  const goalRows = [
    ['Meta', 'Cuenta', 'Objetivo', 'Ahorrado', 'Restante', '% Avance', 'Estado'],
    ...report.savings_report.items.map((g) => [
      g.name,
      g.account_name || '',
      g.target_amount,
      g.current_saved,
      g.remaining_amount,
      g.progress_percent,
      g.status,
    ]),
  ];
  const wsGoals = XLSX.utils.aoa_to_sheet(goalRows);
  wsGoals['!cols'] = [
    { wch: 24 },
    { wch: 18 },
    { wch: 15 },
    { wch: 15 },
    { wch: 15 },
    { wch: 12 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGoals, 'Ahorros');

  const outArray = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const bytes = new Uint8Array(outArray);
  const padMonth = String(report.period.month).padStart(2, '0');
  const filename = `lila-finanzas-reporte-${report.period.year}-${padMonth}.xlsx`;

  return saveAndShareBinary(
    bytes,
    filename,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    `Reporte Excel ${report.period.label}`
  );
}

export async function exportPdfReportFile(
  state: LedgerState,
  year: number,
  month: number
): Promise<{ shared: boolean; filename: string }> {
  const report = getReportsData(state, { year, month });
  const closure = getMonthClosureView(state, report.period.year, report.period.month);
  const movData = listMovements(state, {
    from: report.period.start_date,
    to: report.period.end_date,
    include_linked: true,
    limit: 500,
    offset: 0,
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const periodRange = `${formatDateCO(report.period.start_date)} al ${formatDateCO(report.period.end_date)}`;

  // Lavender header banner
  doc.setFillColor(124, 92, 250);
  doc.rect(0, 0, 210, 32, 'F');
  doc.setFillColor(233, 125, 164);
  doc.rect(0, 30, 210, 2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('Lila Finanzas', 14, 14);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(`Reporte financiero — ${report.period.label}`, 14, 21);
  doc.setFontSize(9);
  doc.text(`Ciclo: ${periodRange}`, 14, 27);

  if (state.profile.name) {
    doc.text(state.profile.name, 196, 14, { align: 'right' });
  }
  doc.text(`Generado: ${formatDateCO(new Date().toISOString().slice(0, 10))}`, 196, 27, {
    align: 'right',
  });

  // Summary table
  doc.setTextColor(34, 23, 46);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Resumen del ciclo', 14, 42);

  autoTable(doc, {
    startY: 45,
    theme: 'grid',
    head: [['Indicador', 'Valor']],
    body: [
      ['Saldo inicial total', formatCOP(closure.live.opening_total)],
      ['Ingresos del ciclo', formatCOP(report.monthly_summary.income)],
      ['Gastos del ciclo (incluye 4x1000)', formatCOP(report.monthly_summary.expense)],
      ['Balance neto del ciclo', formatCOP(report.monthly_summary.balance)],
      ['Pagos de deudas', formatCOP(report.monthly_summary.debt_payments)],
      ['Aportes a ahorros', formatCOP(report.monthly_summary.savings_deposits)],
      ['Retiros de ahorros', formatCOP(report.monthly_summary.savings_withdrawals)],
      ['Saldo final disponible', formatCOP(closure.live.ending_available)],
      ['Ahorro apartado total', formatCOP(closure.live.ending_savings)],
      ['Saldo final consolidado', formatCOP(closure.live.ending_total)],
      ['Deuda total pendiente', formatCOP(report.debts_report.summary.total_remaining)],
      ['Tasa de ahorro', `${report.monthly_summary.savings_rate}%`],
    ],
    headStyles: { fillColor: [124, 92, 250], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 255] },
    styles: { fontSize: 9, cellPadding: 2.5, textColor: [34, 23, 46] },
    columnStyles: { 1: { halign: 'right', fontStyle: 'bold' } },
  });

  // Expenses by category
  const lastY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Gastos por categoría', 14, lastY1 + 10);

  autoTable(doc, {
    startY: lastY1 + 13,
    theme: 'grid',
    head: [['Categoría', 'Movs', 'Total', '%']],
    body:
      report.expenses_by_category.length > 0
        ? report.expenses_by_category.map((c) => [
            c.name,
            String(c.count),
            formatCOP(c.amount),
            `${c.percent}%`,
          ])
        : [['Sin gastos registrados en este ciclo', '0', formatCOP(0), '0%']],
    headStyles: { fillColor: [155, 109, 245], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [253, 245, 248] },
    styles: { fontSize: 8.5, cellPadding: 2.2, textColor: [34, 23, 46] },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
  });

  // Movements page
  doc.addPage();
  doc.setFillColor(124, 92, 250);
  doc.rect(0, 0, 210, 16, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Movimientos — ${report.period.label} (${movData.total})`, 14, 10.5);

  autoTable(doc, {
    startY: 22,
    theme: 'striped',
    head: [['Fecha', 'Tipo', 'Descripción', 'Cuenta', 'Monto']],
    body:
      movData.movements.length > 0
        ? movData.movements.map((m) => [
            formatDateCO(m.date),
            MOVEMENT_TYPE_LABELS[m.type] || m.type,
            m.description,
            m.to_account_name ? `${m.account_name} → ${m.to_account_name}` : m.account_name || '',
            formatCOP(m.amount),
          ])
        : [['—', '—', 'Sin movimientos en este ciclo', '—', formatCOP(0)]],
    headStyles: { fillColor: [124, 92, 250], textColor: 255, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [250, 247, 255] },
    styles: { fontSize: 8, cellPadding: 2, textColor: [34, 23, 46] },
    columnStyles: { 4: { halign: 'right', fontStyle: 'bold' } },
  });

  const arrayBuffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(arrayBuffer);
  const padMonth = String(report.period.month).padStart(2, '0');
  const filename = `lila-finanzas-reporte-${report.period.year}-${padMonth}.pdf`;

  return saveAndShareBinary(bytes, filename, 'application/pdf', `Reporte PDF ${report.period.label}`);
}
