/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: VariablesWindow - Compact, Minimizable, Expandable & Resizable EMU8086-style Variables Window
 */

import React, { useState } from 'react';
import { VariableSymbol } from '../../core/SymbolTable';
import { Memory } from '../../models/Memory';
import { Registers } from '../../models/Registers';
import { VariablesPanel } from './VariablesPanel';
import { Variable, Minus, Maximize2, Minimize2, X } from 'lucide-react';

interface VariablesWindowProps {
  isOpen: boolean;
  variables: VariableSymbol[];
  memory: Memory;
  registers: Registers;
  memoryVersion: number;
  onClose: () => void;
  onLocateInMemory: (segment: number, offset: number) => void;
}

export const VariablesWindow: React.FC<VariablesWindowProps> = ({
  isOpen,
  variables,
  memory,
  registers,
  memoryVersion,
  onClose,
  onLocateInMemory,
}) => {
  const [isMinimized, setIsMinimized] = useState(false);
  const [sizeMode, setSizeMode] = useState<'compact' | 'expanded'>('compact');

  if (!isOpen) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 z-40 bg-white dark:bg-slate-900 border-2 border-teal-500/70 rounded-xl shadow-2xl shadow-black/40 flex flex-col overflow-hidden transition-all duration-200 font-sans ${
        isMinimized
          ? 'w-72'
          : sizeMode === 'expanded'
          ? 'w-[min(92vw,760px)] max-h-[65vh]'
          : 'w-[min(92vw,540px)] max-h-[45vh]'
      }`}
      style={!isMinimized ? { resize: 'both' } : undefined}
    >
      {/* Window Title Bar (EMU8086 Compact Window Controls) */}
      <div className="bg-slate-100 dark:bg-slate-950 px-3 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 select-none">
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1 rounded-md bg-teal-500/15 text-teal-600 dark:text-teal-400">
            <Variable className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            Variables (EMU8086)
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold">
            {variables.length}
          </span>
        </div>

        {/* Minimize / Expand-Resize / Close */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsMinimized(prev => !prev)}
            className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
            title={isMinimized ? 'Restaurar ventana' : 'Minimizar ventana'}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          {!isMinimized && (
            <button
              type="button"
              onClick={() => setSizeMode(prev => (prev === 'compact' ? 'expanded' : 'compact'))}
              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors"
              title={sizeMode === 'compact' ? 'Expandir tamaño' : 'Tamaño compacto'}
            >
              {sizeMode === 'compact' ? (
                <Maximize2 className="w-3.5 h-3.5" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-rose-500/20 hover:text-rose-500 text-slate-500 dark:text-slate-400 transition-colors"
            title="Cerrar ventana de variables"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Window Content */}
      {!isMinimized && (
        <div className="p-2.5 overflow-auto flex-1">
          <VariablesPanel
            variables={variables}
            memory={memory}
            registers={registers}
            memoryVersion={memoryVersion}
            compact
            onLocateInMemory={onLocateInMemory}
          />
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
            <span>Valores leídos en tiempo real de RAM (Little-Endian).</span>
            <span>Arrastra la esquina inferior para redimensionar ↘</span>
          </div>
        </div>
      )}
    </div>
  );
};
