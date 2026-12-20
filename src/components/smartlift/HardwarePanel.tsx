/**
 * 8086 Studio - SmartLift 8086
 * Right-Bottom Panel: Clean Compact Hardware Control (Position Sensors, Status, Fault Simulator, STOP & RESET)
 * Zero visual duplication — the 3D motor & 220V breaker live directly in the Building Machine Room.
 */

import React, { useState } from 'react';
import {
  SmartLiftState,
  FaultType,
  FloorNumber,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';
import { Settings, RotateCcw, OctagonAlert, Fan } from 'lucide-react';

interface HardwarePanelProps {
  state: SmartLiftState;
  onSetFault: (type: FaultType, active: boolean, floor?: FloorNumber) => void;
  onClearAllFaults: () => void;
  onToggleEmergencyStop: () => void;
  onPressMaintenanceReset: () => void;
  onToggleFan: () => void;
  onAddQuickPassenger: () => void;
  onUnloadOnePassenger: () => void;
}

const FLOORS: FloorNumber[] = [0, 1, 2, 3, 4];

const FAULT_OPTIONS: { value: FaultType; label: string }[] = [
  { value: 'none', label: 'Ninguna' },
  { value: 'floor_sensor', label: 'Sensor de piso deshabilitado' },
  { value: 'door_closed_sensor', label: 'Sensor puerta cerrada deshab.' },
  { value: 'door_open_sensor', label: 'Sensor puerta abierta deshab.' },
  { value: 'obstacle', label: 'Obstáculo en puertas' },
  { value: 'overload', label: 'Sobrecarga (>450 kg)' },
  { value: 'motor_fault', label: 'Fallo del motor' },
  { value: 'power_cut', label: 'Corte eléctrico' },
  { value: 'emergency_stop', label: 'Parada de emergencia' },
];

export const HardwarePanel: React.FC<HardwarePanelProps> = ({
  state,
  onSetFault,
  onClearAllFaults,
  onToggleEmergencyStop,
  onPressMaintenanceReset,
  onToggleFan,
  onAddQuickPassenger,
  onUnloadOnePassenger,
}) => {
  const [selectedFault, setSelectedFault] = useState<FaultType>('none');
  const [selectedFloor, setSelectedFloor] = useState<FloorNumber>(3);

  const isSelectedFaultActive = (() => {
    switch (selectedFault) {
      case 'floor_sensor':
        return state.faults.floorSensorsDisabled[selectedFloor];
      case 'door_closed_sensor':
        return state.faults.doorClosedSensorDisabled;
      case 'door_open_sensor':
        return state.faults.doorOpenSensorDisabled;
      case 'obstacle':
        return state.faults.obstacleActive;
      case 'overload':
        return state.faults.overloadInjected;
      case 'motor_fault':
        return state.faults.motorFault;
      case 'power_cut':
        return state.faults.powerCut;
      case 'emergency_stop':
        return state.faults.emergencyStop;
      default:
        return false;
    }
  })();

  const activeFaultTags: { key: string; label: string; clear: () => void }[] = [];
  state.faults.floorSensorsDisabled.forEach((disabled, idx) => {
    if (disabled) {
      const f = idx as FloorNumber;
      activeFaultTags.push({
        key: `fs-${f}`,
        label: `Sens.${formatFloorName(f)} ✕`,
        clear: () => onSetFault('floor_sensor', false, f),
      });
    }
  });
  if (state.faults.doorClosedSensorDisabled) {
    activeFaultTags.push({ key: 'dcs', label: 'P.Cerrada ✕', clear: () => onSetFault('door_closed_sensor', false) });
  }
  if (state.faults.doorOpenSensorDisabled) {
    activeFaultTags.push({ key: 'dos', label: 'P.Abierta ✕', clear: () => onSetFault('door_open_sensor', false) });
  }
  if (state.faults.obstacleActive) {
    activeFaultTags.push({ key: 'obs', label: 'Obstáculo', clear: () => onSetFault('obstacle', false) });
  }
  if (state.faults.overloadInjected) {
    activeFaultTags.push({ key: 'ovl', label: 'Sobrecarga', clear: () => onSetFault('overload', false) });
  }
  if (state.faults.motorFault) {
    activeFaultTags.push({ key: 'mot', label: 'Fallo Motor', clear: () => onSetFault('motor_fault', false) });
  }
  if (state.faults.powerCut) {
    activeFaultTags.push({ key: 'pwr', label: 'Corte 220V', clear: () => onSetFault('power_cut', false) });
  }
  if (state.faults.emergencyStop) {
    activeFaultTags.push({ key: 'stop', label: 'STOP', clear: () => onSetFault('emergency_stop', false) });
  }

  const motorText = state.faults.motorFault
    ? 'Averiado'
    : state.motorCommand === 1
    ? 'Subiendo ↑'
    : state.motorCommand === 2
    ? 'Bajando ↓'
    : 'Detenido';

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col flex-1">
      {/* Clean Header */}
      <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Settings className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            Hardware y Fallos (IN / OUT)
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleFan}
            title="Ventilador de cabina (Puerto 1Ah b2 → OUT 25h)"
            className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono font-bold flex items-center gap-1 transition-colors ${
              state.fanActive
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-600 dark:text-cyan-300'
                : 'bg-slate-200/70 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-500'
            }`}
          >
            <Fan className={`w-3 h-3 ${state.fanActive ? 'animate-spin' : ''}`} />
            <span>Vent</span>
          </button>

          {activeFaultTags.length > 0 && (
            <button
              type="button"
              onClick={onClearAllFaults}
              className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25"
            >
              Limpiar ({activeFaultTags.length})
            </button>
          )}
        </div>
      </div>

      {/* Compact 2-Column Laboratory Body */}
      <div className="p-2.5 flex-1 grid grid-cols-12 gap-2.5 items-center">
        {/* LEFT 7 COLS: Position Sensor LEDs + Essential Status */}
        <div className="col-span-7 flex flex-col gap-2">
          {/* Position Sensors PB..P4 (Port 13h) */}
          <div className="bg-slate-50 dark:bg-[#080f1d] border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                Sensores de piso (13h)
              </span>
              <span className="text-[9.5px] font-mono text-cyan-600 dark:text-cyan-400 font-bold">
                {state.positionSensorMask.toString(16).toUpperCase().padStart(2, '0')}h
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {FLOORS.map(f => {
                const disabled = state.faults.floorSensorsDisabled[f];
                const active = (state.positionSensorMask & (1 << f)) !== 0;
                return (
                  <button
                    key={f}
                    type="button"
                    onClick={() => onSetFault('floor_sensor', !disabled, f)}
                    title={`Sensor ${formatFloorName(f)} — Clic para simular falla / reparar`}
                    className="flex flex-col items-center gap-0.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/70"
                  >
                    <span className="text-[9.5px] font-mono font-bold text-slate-700 dark:text-slate-300">
                      {formatFloorName(f)}
                    </span>
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center text-[8px] font-black transition-all ${
                        disabled
                          ? 'bg-rose-600 border-rose-300 text-white shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                          : active
                          ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                          : 'bg-slate-300 dark:bg-slate-700 border-slate-400 dark:border-slate-600'
                      }`}
                    >
                      {disabled ? '✕' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Essential Live Readouts: Carga, Puerta, Motor/Freno */}
          <div className="bg-slate-50 dark:bg-[#080f1d] border border-slate-200 dark:border-slate-800 rounded-lg px-2 py-1.5 flex flex-col gap-1 text-[10.5px]">
            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500 dark:text-slate-400">Carga (14h):</span>
              <div className="flex items-center gap-1">
                <span className={`font-mono font-bold ${state.overloadSensor ? 'text-rose-500 animate-pulse' : 'text-slate-900 dark:text-slate-100'}`}>
                  {state.totalWeightKg}/{SMARTLIFT_MAX_CAPACITY_KG} kg
                </span>
                <button
                  type="button"
                  onClick={onAddQuickPassenger}
                  className="px-1.5 py-0 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[8.5px] font-bold"
                  title="Subir 1 persona más (clic repetido para probar umbral de sobrecarga >450 kg)"
                >
                  +1
                </button>
                {state.passengers.some(p => p.state === 'inside' || p.state === 'traveling') && (
                  <button
                    type="button"
                    onClick={onUnloadOnePassenger}
                    className={`px-1 py-0 rounded text-white text-[8.5px] font-bold ${
                      state.overloadSensor ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-slate-600 hover:bg-slate-500'
                    }`}
                    title="Bajar 1 pasajero para reducir carga"
                  >
                    -1
                  </button>
                )}
              </div>
            </div>
            <div className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${Math.min(100, state.capacityPercent)}%` }}
                className={`h-full transition-all duration-300 ${
                  state.overloadSensor ? 'bg-rose-500' : state.capacityPercent >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
                }`}
              />
            </div>

            <div className="flex items-center justify-between gap-1 pt-0.5">
              <span className="text-slate-500 dark:text-slate-400">Puerta / Sens.:</span>
              <div className="flex items-center gap-1 font-mono">
                <span className="font-bold text-slate-900 dark:text-slate-100">{state.doorStatusLabel}</span>
                <button
                  type="button"
                  onClick={() => onSetFault('door_open_sensor', !state.faults.doorOpenSensorDisabled)}
                  title="Sensor Puerta Abierta (16h b0)"
                  className={`px-1 rounded text-[8.5px] font-bold border ${
                    state.faults.doorOpenSensorDisabled
                      ? 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  PA{state.faults.doorOpenSensorDisabled ? '✕' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => onSetFault('door_closed_sensor', !state.faults.doorClosedSensorDisabled)}
                  title="Sensor Puerta Cerrada (16h b1)"
                  className={`px-1 rounded text-[8.5px] font-bold border ${
                    state.faults.doorClosedSensorDisabled
                      ? 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                  }`}
                >
                  PC{state.faults.doorClosedSensorDisabled ? '✕' : ''}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="text-slate-500 dark:text-slate-400">Motor / Freno:</span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                <span className={state.faults.motorFault ? 'text-rose-500' : state.motorCommand !== 0 ? 'text-cyan-500' : ''}>
                  {motorText}
                </span>
                <span className="opacity-40 mx-1">·</span>
                <span>{state.brakeApplied ? 'Freno ON' : 'Libre'}</span>
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT 5 COLS: Fault Simulator + Physical 3D STOP & RESET */}
        <div className="col-span-5 flex flex-col gap-2">
          <div className="bg-slate-50 dark:bg-[#080f1d] border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex flex-col gap-1.5">
            <label className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
              Simular falla:
            </label>
            <select
              value={selectedFault}
              onChange={e => setSelectedFault(e.target.value as FaultType)}
              className="w-full text-[10px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1.5 py-1 text-slate-800 dark:text-slate-200 font-medium"
            >
              {FAULT_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            {selectedFault === 'floor_sensor' && (
              <div className="flex items-center justify-between gap-0.5 text-[9.5px]">
                {FLOORS.map(f => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSelectedFloor(f)}
                    className={`flex-1 py-0.5 rounded font-mono font-bold ${
                      selectedFloor === f
                        ? 'bg-rose-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {formatFloorName(f)}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                Activar falla
              </span>
              <button
                type="button"
                disabled={selectedFault === 'none'}
                onClick={() => onSetFault(selectedFault, !isSelectedFaultActive, selectedFloor)}
                className={`relative w-9 h-5 rounded-full transition-colors disabled:opacity-40 ${
                  isSelectedFaultActive ? 'bg-rose-600' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                    isSelectedFaultActive ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {/* 3D Embossed Physical STOP + RESET Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleEmergencyStop}
              title="Parada de emergencia STOP (Puerto 17h bit 0)"
              className={`py-2 px-2 rounded-lg border-2 font-mono text-[11px] font-black flex items-center justify-center gap-1 shadow-[0_3px_0_rgba(127,29,29,0.85)] active:translate-y-0.5 transition-all ${
                state.faults.emergencyStop
                  ? 'bg-rose-600 text-white border-rose-200 shadow-[0_0_14px_rgba(244,63,94,0.95)] animate-pulse'
                  : 'bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 text-white border-rose-900'
              }`}
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>STOP</span>
            </button>

            <button
              type="button"
              onClick={onPressMaintenanceReset}
              title="RESET de mantenimiento (envía pulso al Puerto 17h bit 2 — no teletransporta la cabina)"
              className={`py-2 px-2 rounded-lg border-2 font-mono text-[11px] font-black flex items-center justify-center gap-1 shadow-[0_3px_0_rgba(30,41,59,0.75)] active:translate-y-0.5 transition-all ${
                state.resetRequested
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 border-rose-500/60'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-rose-500" />
              <span>RESET</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Fault Pills Bar */}
      {activeFaultTags.length > 0 && (
        <div className="px-2.5 pb-2 flex flex-wrap gap-1">
          {activeFaultTags.map(tag => (
            <button
              key={tag.key}
              type="button"
              onClick={tag.clear}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 text-rose-600 dark:text-rose-300 text-[9px] font-mono font-bold hover:bg-rose-500/25"
              title="Clic para desactivar esta falla"
            >
              <span>{tag.label}</span>
              <span>✕</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
