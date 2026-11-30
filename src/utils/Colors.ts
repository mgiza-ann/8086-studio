/**
 * 8086 Studio - Intel 8086 Simulator
 * Visual System & Color Tokens (Accessible & Modern)
 */

export const THEME_COLORS = {
  changedRegister: {
    border: 'border-emerald-500 dark:border-emerald-400',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-400',
    badge: 'bg-emerald-500 text-black',
    glow: 'ring-2 ring-emerald-500/50',
    label: 'Modificado',
  },
  nextInstruction: {
    border: 'border-blue-500 dark:border-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-700 dark:text-blue-300',
    badge: 'bg-blue-500 text-white',
    glow: 'ring-2 ring-blue-500/50',
    label: 'Próxima instrucción',
  },
  modifiedFlag: {
    border: 'border-amber-500 dark:border-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-700 dark:text-amber-300',
    badge: 'bg-amber-500 text-black',
    glow: 'ring-2 ring-amber-500/50',
    label: 'Bandera alterada',
  },
  executionError: {
    border: 'border-rose-500 dark:border-rose-400',
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-700 dark:text-rose-400',
    badge: 'bg-rose-500 text-white',
    glow: 'ring-2 ring-rose-500/50',
    label: 'Error de ejecución',
  },
  unchanged: {
    border: 'border-slate-200 dark:border-slate-800',
    bg: 'bg-white dark:bg-slate-900',
    text: 'text-slate-800 dark:text-slate-200',
    badge: 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400',
    glow: '',
    label: 'Sin cambios',
  },
  modifiedMemory: {
    border: 'border-purple-500 dark:border-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-300',
    badge: 'bg-purple-500 text-white',
    glow: 'ring-2 ring-purple-500/50',
    label: 'Memoria modificada',
  },
} as const;
