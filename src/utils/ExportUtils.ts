/**
 * 8086 Studio - SmartLift 8086
 * Utilities: CSV Export for History & Port Monitor + Clipboard Copy helper
 */

import { HistoryStep } from '../models/HistoryStep';
import { PortIOEvent } from '../core/IOPortBus';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function triggerCsvDownload(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map(row => row.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportHistoryToCsv(history: HistoryStep[]): void {
  const headers = ['Paso', 'Linea', 'IP_Hex', 'Instruccion', 'Registros_Modificados', 'Banderas_Modificadas', 'Explicacion'];
  const rows = history.map(step => [
    step.stepNumber,
    step.line,
    `${step.ip.toString(16).toUpperCase().padStart(4, '0')}h`,
    step.instructionText,
    step.affectedRegisters.map(r => `${r.register}:${r.newValue.toString(16).toUpperCase().padStart(4, '0')}h`).join(' '),
    step.affectedFlags.map(f => `${f.flag}=${f.newValue ? 1 : 0}`).join(' '),
    step.explanation,
  ]);
  triggerCsvDownload('historial_8086.csv', headers, rows);
}

export function exportPortMonitorToCsv(events: PortIOEvent[]): void {
  const headers = ['Paso', 'Opcode', 'Puerto_Hex', 'Valor_Hex', 'Valor_Dec', 'Binario', 'Componente', 'Significado', 'Instruccion'];
  const rows = events.map(ev => [
    ev.stepNumber,
    ev.direction,
    `${ev.port.toString(16).toUpperCase().padStart(2, '0')}h`,
    `${ev.value.toString(16).toUpperCase().padStart(ev.width === 16 ? 4 : 2, '0')}h`,
    ev.value,
    `${ev.value.toString(2).padStart(ev.width, '0')}b`,
    ev.component,
    ev.description,
    ev.instructionText,
  ]);
  triggerCsvDownload('monitor_puertos_smartlift.csv', headers, rows);
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}
