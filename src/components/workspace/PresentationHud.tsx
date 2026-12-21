/**
 * 8086 Studio - SmartLift 8086
 * Component: PresentationHud — University presentation large telemetry HUD for 'Exposición' preset
 * Displays: Piso actual, Piso destino, Dirección, Puertas, Pasajeros, Peso, Motor, Alarmas, Estado CPU + essential controls + Fullscreen
 */

import React from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize,
  Minimize,
  AlertTriangle,
  ArrowUp,
  ArrowDown,
  Minus,
  Users,
  Scale,
  DoorOpen,
  DoorClosed,
  Cog,
  ShieldCheck,
} from 'lucide-react';
import { ExecutionStatus } from '../../models/CPUState';
import {
  SmartLiftState,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';

interface PresentationHudProps {
  smartLiftState: SmartLiftState;
  cpuStatus: ExecutionStatus;
  isFullscreen: boolean;
  onRun: () => void;
  onPause: () => void;
  onReset: () => void;
  onToggleFullscreen: () => void;
}

export const PresentationHud: React.FC<PresentationHudProps> = React.memo(
  ({
    smartLiftState,
    cpuStatus,
    isFullscreen,
    onRun,
    onPause,
    onReset,
    onToggleFullscreen,
  }) => {
    const isRunning = cpuStatus === 'running';
    const currentFloorLabel = formatFloorName(Math.round(smartLiftState.cabinPos));

    // Derive target floor from active requests (cabin buttons or hall calls)
    const pendingMask =
      smartLiftState.cabinButtonsMask |
      smartLiftState.hallUpMask |
      smartLiftState.hallDownMask;
    let targetFloorLabel = 'En espera';
    for (let f = 0; f <= 4; f++) {
      if ((pendingMask & (1 << f)) !== 0) {
        targetFloorLabel = formatFloorName(f);
        break;
      }
    }

    const insideCount = smartLiftState.passengers.filter(
      p => p.state === 'inside' || p.state === 'traveling' || p.state === 'entering'
    ).length;

    const dirState =
      smartLiftState.motorCommand === 1 || smartLiftState.displayDirection === 1
        ? 'up'
        : smartLiftState.motorCommand === 2 || smartLiftState.displayDirection === 2
          ? 'down'
          : 'idle';

    const directionLabel =
      dirState === 'up' ? 'Subiendo' : dirState === 'down' ? 'Bajando' : 'Detenido';

    const motorLabel =
      smartLiftState.faults.motorFault
        ? 'AVERIADO'
        : smartLiftState.motorCommand === 1
          ? 'SUBIR (01h)'
          : smartLiftState.motorCommand === 2
            ? 'BAJAR (02h)'
            : 'DETENIDO (00h)';

    const cpuLabel =
      cpuStatus === 'running'
        ? 'EJECUTANDO'
        : cpuStatus === 'paused'
          ? 'PAUSADO'
          : cpuStatus === 'error'
            ? 'ERROR'
            : cpuStatus === 'halted'
              ? 'DETENIDO'
              : 'LISTO';

    const hasAlarm =
      smartLiftState.alarmActive ||
      smartLiftState.overloadSensor ||
      smartLiftState.faults.emergencyStop ||
      smartLiftState.displayFault;

    return (
      <section
        aria-label="Panel de telemetría de exposición"
        className="mx-2 mt-1.5 p-2.5 rounded-xl border border-cyan-500/35 bg-gradient-to-r from-slate-900 via-[#0b182e] to-slate-900 text-slate-100 shadow-lg shrink-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Telemetry Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2 flex-1 min-w-0">
            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-cyan-500/30">
              <div className="text-[11px] uppercase tracking-wider text-cyan-300 font-bold">
                Piso actual
              </div>
              <div className="text-xl font-black font-mono text-white leading-tight">
                {currentFloorLabel}
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Destino
              </div>
              <div className="text-lg font-extrabold font-mono text-sky-300 leading-tight truncate">
                {targetFloorLabel}
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Dirección
              </div>
              <div className="flex items-center gap-1 text-base font-bold text-emerald-300">
                {dirState === 'up' ? (
                  <ArrowUp className="w-5 h-5" aria-hidden="true" />
                ) : dirState === 'down' ? (
                  <ArrowDown className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Minus className="w-5 h-5 text-slate-400" aria-hidden="true" />
                )}
                <span>{directionLabel}</span>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Puertas
              </div>
              <div className="flex items-center gap-1 text-base font-bold text-amber-300">
                {smartLiftState.doorOpen > 0.15 ? (
                  <DoorOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <DoorClosed className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{smartLiftState.doorStatusLabel}</span>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Pasajeros
              </div>
              <div className="flex items-center gap-1.5 text-lg font-black font-mono text-white">
                <Users className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>{insideCount}</span>
                <span className="text-xs font-normal text-slate-400">
                  ({smartLiftState.passengers.length} tot.)
                </span>
              </div>
            </div>

            <div
              className={`px-2.5 py-1.5 rounded-lg border ${
                smartLiftState.overloadSensor
                  ? 'bg-rose-950/70 border-rose-500'
                  : 'bg-slate-950/70 border-slate-700'
              }`}
            >
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Peso cabina
              </div>
              <div className="flex items-center gap-1 text-base font-black font-mono">
                <Scale className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <span className={smartLiftState.overloadSensor ? 'text-rose-300' : 'text-white'}>
                  {smartLiftState.totalWeightKg} / {SMARTLIFT_MAX_CAPACITY_KG} kg
                </span>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Motor (20h)
              </div>
              <div className="flex items-center gap-1 text-sm font-bold font-mono text-cyan-200 truncate">
                <Cog className="w-4 h-4 shrink-0 text-cyan-400" aria-hidden="true" />
                <span className="truncate">{motorLabel}</span>
              </div>
            </div>

            <div
              className={`px-2.5 py-1.5 rounded-lg border ${
                hasAlarm
                  ? 'bg-rose-950/80 border-rose-500 text-rose-200'
                  : 'bg-slate-950/70 border-emerald-500/35 text-emerald-300'
              }`}
            >
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                Alarmas
              </div>
              <div className="flex items-center gap-1 text-sm font-extrabold truncate">
                {hasAlarm ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" aria-hidden="true" />
                ) : (
                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
                <span className="truncate">
                  {smartLiftState.faults.emergencyStop
                    ? 'STOP ACTIVO'
                    : smartLiftState.overloadSensor
                      ? 'SOBRECARGA'
                      : smartLiftState.displayFault
                        ? 'PROTECCIÓN'
                        : smartLiftState.alarmActive
                          ? 'ALARMA ACTIVA'
                          : 'NORMAL'}
                </span>
              </div>
            </div>

            <div className="px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-slate-700">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
                CPU 8086
              </div>
              <div
                className={`text-sm font-black font-mono ${
                  isRunning ? 'text-emerald-400' : cpuStatus === 'error' ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {cpuLabel}
              </div>
            </div>
          </div>

          {/* Essential Presentation Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={isRunning ? onPause : onRun}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-extrabold shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                isRunning
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isRunning ? (
                <>
                  <Pause className="w-4 h-4" aria-hidden="true" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Ejecutar</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onReset}
              aria-label="Reiniciar CPU 8086"
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
            >
              <RotateCcw className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Reiniciar</span>
            </button>
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            >
              {isFullscreen ? (
                <Minimize className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Maximize className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isFullscreen ? 'Salir' : 'Completa'}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }
);

PresentationHud.displayName = 'PresentationHud';
