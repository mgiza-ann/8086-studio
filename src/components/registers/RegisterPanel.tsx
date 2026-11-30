/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: RegisterPanel - Complete 8086 Registers Panel
 */

import React from 'react';
import { Registers } from '../../models/Registers';
import { RegisterCard } from './RegisterCard';
import { Cpu } from 'lucide-react';

interface RegisterPanelProps {
  registers: Registers;
  radix: 'HEX' | 'DEC' | 'BIN';
  onRadixChange: (radix: 'HEX' | 'DEC' | 'BIN') => void;
}

export const RegisterPanel: React.FC<RegisterPanelProps> = ({
  registers,
  radix,
  onRadixChange,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm flex flex-col gap-3.5">
      {/* Panel Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 font-sans">
              Registros Intel 8086
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sincronización de 16 y 8 bits en tiempo real
            </p>
          </div>
        </div>

        {/* Radix Switcher: HEX / DEC / BIN */}
        <div className="flex items-center bg-slate-100 dark:bg-slate-950 p-0.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-mono font-medium">
          {(['HEX', 'DEC', 'BIN'] as const).map(mode => (
            <button
              key={mode}
              onClick={() => onRadixChange(mode)}
              className={`px-2 py-1 rounded-md transition-colors ${
                radix === mode
                  ? 'bg-cyan-500 text-black font-bold shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* 1. General Purpose Registers (AX, BX, CX, DX) */}
      <div>
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
          Registros Generales (16 bits / 8 bits)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {/* AX */}
          <RegisterCard
            name="AX"
            currentValue={registers.get('AX')}
            previousValue={registers.getPrevious('AX')}
            initialValue={registers.getInitial('AX')}
            isModified={registers.isModified('AX')}
            radix={radix}
            subParts={{
              highName: 'AH',
              highVal: registers.get('AH'),
              highModified: registers.isModified('AH'),
              lowName: 'AL',
              lowVal: registers.get('AL'),
              lowModified: registers.isModified('AL'),
            }}
          />

          {/* BX */}
          <RegisterCard
            name="BX"
            currentValue={registers.get('BX')}
            previousValue={registers.getPrevious('BX')}
            initialValue={registers.getInitial('BX')}
            isModified={registers.isModified('BX')}
            radix={radix}
            subParts={{
              highName: 'BH',
              highVal: registers.get('BH'),
              highModified: registers.isModified('BH'),
              lowName: 'BL',
              lowVal: registers.get('BL'),
              lowModified: registers.isModified('BL'),
            }}
          />

          {/* CX */}
          <RegisterCard
            name="CX"
            currentValue={registers.get('CX')}
            previousValue={registers.getPrevious('CX')}
            initialValue={registers.getInitial('CX')}
            isModified={registers.isModified('CX')}
            radix={radix}
            subParts={{
              highName: 'CH',
              highVal: registers.get('CH'),
              highModified: registers.isModified('CH'),
              lowName: 'CL',
              lowVal: registers.get('CL'),
              lowModified: registers.isModified('CL'),
            }}
          />

          {/* DX */}
          <RegisterCard
            name="DX"
            currentValue={registers.get('DX')}
            previousValue={registers.getPrevious('DX')}
            initialValue={registers.getInitial('DX')}
            isModified={registers.isModified('DX')}
            radix={radix}
            subParts={{
              highName: 'DH',
              highVal: registers.get('DH'),
              highModified: registers.isModified('DH'),
              lowName: 'DL',
              lowVal: registers.get('DL'),
              lowModified: registers.isModified('DL'),
            }}
          />
        </div>
      </div>

      {/* 2. Pointer & Index Registers */}
      <div>
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
          Punteros e Índices
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {(['SP', 'BP', 'SI', 'DI', 'IP'] as const).map(reg => (
            <RegisterCard
              key={reg}
              name={reg}
              currentValue={registers.get(reg)}
              previousValue={registers.getPrevious(reg)}
              initialValue={registers.getInitial(reg)}
              isModified={registers.isModified(reg)}
              radix={radix}
            />
          ))}
        </div>
      </div>

      {/* 3. Segment Registers */}
      <div>
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">
          Registros de Segmento
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(['CS', 'DS', 'SS', 'ES'] as const).map(reg => (
            <RegisterCard
              key={reg}
              name={reg}
              currentValue={registers.get(reg)}
              previousValue={registers.getPrevious(reg)}
              initialValue={registers.getInitial(reg)}
              isModified={registers.isModified(reg)}
              radix={radix}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
