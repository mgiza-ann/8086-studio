/**
 * 8086 Studio - SmartLift 8086
 * Right-Bottom Panel (~30%): Hardware — Entradas (IN) / Salidas (OUT), Motor Graphic, Fault Simulator, STOP & RESET
 */

import React, { useState } from 'react';
import {
  SmartLiftState,
  FaultType,
  FloorNumber,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';
import { Settings, RotateCcw, OctagonAlert, Fan, Lightbulb, Zap, Bell } from 'lucide-react';

interface HardwarePanelProps {
  state: SmartLiftState;
  onSetFault: (type: FaultType, active: boolean, floor?: FloorNumber) => void;
  onClearAllFaults: () => void;
  onToggleEmergencyStop: () => void;
  onPressMaintenanceReset: () => void;
  onToggleFan: () => void;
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
        label: `Sensor ${formatFloorName(f)} OFF`,
        clear: () => onSetFault('floor_sensor', false, f),
      });
    }
  });
  if (state.faults.doorClosedSensorDisabled) {
    activeFaultTags.push({ key: 'dcs', label: 'Sens. P.Cerrada OFF', clear: () => onSetFault('door_closed_sensor', false) });
  }
  if (state.faults.doorOpenSensorDisabled) {
    activeFaultTags.push({ key: 'dos', label: 'Sens. P.Abierta OFF', clear: () => onSetFault('door_open_sensor', false) });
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
    activeFaultTags.push({ key: 'pwr', label: 'Corte Eléctrico', clear: () => onSetFault('power_cut', false) });
  }
  if (state.faults.emergencyStop) {
    activeFaultTags.push({ key: 'stop', label: 'STOP Activo', clear: () => onSetFault('emergency_stop', false) });
  }

  const motorText = state.faults.motorFault
    ? 'Averiado'
    : state.motorCommand === 1
    ? 'Subiendo ↑'
    : state.motorCommand === 2
    ? 'Bajando ↓'
    : 'Detenido';

  const doorSensorFaulted = state.faults.doorClosedSensorDisabled || state.faults.doorOpenSensorDisabled;

  const renderLed = (mode: 'ok' | 'detecting' | 'warn' | 'fault') => {
    const cls =
      mode === 'detecting'
        ? 'bg-emerald-400 shadow-[0_0_7px_rgba(52,211,153,0.95)]'
        : mode === 'warn'
        ? 'bg-amber-400 shadow-[0_0_7px_rgba(251,191,36,0.95)] animate-pulse'
        : mode === 'fault'
        ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.95)] animate-pulse'
        : 'bg-slate-400 dark:bg-slate-600';
    return <span className={`w-2 h-2 rounded-full shrink-0 ${cls}`} />;
  };

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col flex-1">
      {/* Header matching reference image */}
      <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Settings className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            Hardware — Entradas / salidas del elevador
          </span>
        </div>
        {activeFaultTags.length > 0 && (
          <button
            type="button"
            onClick={onClearAllFaults}
            className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 transition-colors shrink-0"
          >
            Limpiar fallas ({activeFaultTags.length})
          </button>
        )}
      </div>

      {/* Main Content Grid: Left = Sensors & Actuators | Right = Motor Graphic + Fault Sim + STOP/RESET */}
      <div className="p-2.5 flex-1 grid grid-cols-12 gap-2.5 items-start">
        {/* LEFT 7 COLS: Position Sensor LEDs + Live Sensor/Actuator Readouts */}
        <div className="col-span-7 flex flex-col gap-2">
          {/* Sensores de posición (piso) — Port 13h */}
          <div className="bg-slate-50 dark:bg-[#080f1d] border border-slate-200 dark:border-slate-800 rounded-lg p-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                Sensores de posición (13h)
              </span>
              <span className="text-[9px] font-mono text-cyan-600 dark:text-cyan-400 font-bold">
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
                    title={
                      disabled
                        ? `Sensor ${formatFloorName(f)} AVERIADO (clic para reparar)`
                        : active
                        ? `Sensor ${formatFloorName(f)} DETECTANDO cabina (clic para simular avería)`
                        : `Sensor ${formatFloorName(f)} operativo (clic para simular avería)`
                    }
                    className="flex flex-col items-center gap-1 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <span className="text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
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

          {/* Core Status Rows (Puerta, Obstáculo, Carga, Motor, Freno) */}
          <div className="bg-slate-50 dark:bg-[#080f1d] border border-slate-200 dark:border-slate-800 rounded-lg p-2 flex flex-col gap-1 text-[11px]">
            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                {renderLed(doorSensorFaulted ? 'fault' : state.doorOpenSensor || state.doorClosedSensor ? 'detecting' : 'warn')}
                <span>Puerta:</span>
              </span>
              <div className="flex items-center gap-1">
                <span className={`font-mono font-bold ${doorSensorFaulted ? 'text-rose-500' : 'text-slate-900 dark:text-slate-100'}`}>
                  {state.doorStatusLabel}
                </span>
                <button
                  type="button"
                  onClick={() => onSetFault('door_open_sensor', !state.faults.doorOpenSensorDisabled)}
                  title="Sensor Puerta Abierta (16h b0) — Clic para simular falla"
                  className={`px-1 rounded text-[8.5px] font-mono font-bold border ${
                    state.faults.doorOpenSensorDisabled
                      ? 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-rose-400'
                  }`}
                >
                  PA{state.faults.doorOpenSensorDisabled ? '✕' : ''}
                </button>
                <button
                  type="button"
                  onClick={() => onSetFault('door_closed_sensor', !state.faults.doorClosedSensorDisabled)}
                  title="Sensor Puerta Cerrada (16h b1) — Clic para simular falla"
                  className={`px-1 rounded text-[8.5px] font-mono font-bold border ${
                    state.faults.doorClosedSensorDisabled
                      ? 'bg-rose-600 text-white border-rose-300'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-rose-400'
                  }`}
                >
                  PC{state.faults.doorClosedSensorDisabled ? '✕' : ''}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                {renderLed(state.obstacleSensor ? 'warn' : 'detecting')}
                <span>Obstáculo:</span>
              </span>
              <button
                type="button"
                onClick={() => onSetFault('obstacle', !state.faults.obstacleActive)}
                className={`font-mono font-bold px-1.5 py-0 rounded transition-colors ${
                  state.obstacleSensor
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                    : 'text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
                title="Clic para activar/desactivar sensor de obstáculo (Puerto 16h bit 2)"
              >
                {state.obstacleSensor ? 'Sí (Detectado)' : 'No'}
              </button>
            </div>

            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  {renderLed(state.overloadSensor ? 'fault' : 'detecting')}
                  <span>Carga:</span>
                </span>
                <div className="flex items-center gap-1">
                  <span
                    className={`font-mono font-bold ${
                      state.overloadSensor ? 'text-rose-500 animate-pulse' : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {state.totalWeightKg}/{SMARTLIFT_MAX_CAPACITY_KG} kg ({state.capacityPercent}%)
                  </span>
                  {state.overloadSensor &&
                    state.passengers.some(p => p.state === 'inside' || p.state === 'traveling') && (
                      <button
                        type="button"
                        onClick={onUnloadOnePassenger}
                        className="px-1 py-0 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[8.5px] font-bold"
                        title="Bajar 1 pasajero para aliviar sobrecarga"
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
                    state.overloadSensor
                      ? 'bg-rose-500'
                      : state.capacityPercent >= 80
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                {renderLed(state.faults.motorFault ? 'fault' : state.motorCommand !== 0 ? 'detecting' : 'ok')}
                <span>Motor (20h):</span>
              </span>
              <span
                className={`font-mono font-bold ${
                  state.faults.motorFault
                    ? 'text-rose-500'
                    : state.motorCommand !== 0
                    ? 'text-cyan-600 dark:text-cyan-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {motorText}
              </span>
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                {renderLed(state.brakeApplied ? 'detecting' : 'warn')}
                <span>Freno (26h):</span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {state.brakeApplied ? 'Aplicado' : 'Liberado'}
              </span>
            </div>
          </div>

          {/* Secondary Actuators & Safety Sensors Strip (Luz, Vent, Alarma, Energía, Límites, Mov) */}
          <div className="grid grid-cols-3 gap-1 text-[9px] font-mono">
            <div
              title="Iluminación cabina (OUT 23h)"
              className={`px-1.5 py-1 rounded border flex items-center gap-1 ${
                state.lightMode === 1 && state.powerOk
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300 font-bold'
                  : state.lightMode === 2
                  ? 'bg-orange-500/20 border-orange-500/40 text-orange-600 dark:text-orange-300 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              <Lightbulb className="w-3 h-3 shrink-0" />
              <span className="truncate">{state.lightMode === 1 && state.powerOk ? 'Luz ON' : state.lightMode === 2 ? 'Emerg.' : 'Luz OFF'}</span>
            </div>

            <button
              type="button"
              onClick={onToggleFan}
              title="Ventilador cabina (IN 1Ah b2 -> OUT 25h)"
              className={`px-1.5 py-1 rounded border flex items-center gap-1 transition-colors ${
                state.fanActive
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 hover:border-cyan-500/40'
              }`}
            >
              <Fan className={`w-3 h-3 shrink-0 ${state.fanActive ? 'animate-spin' : ''}`} />
              <span className="truncate">{state.fanActive ? 'Vent ON' : 'Vent OFF'}</span>
            </button>

            <div
              title="Alarma sonora / baliza (OUT 24h)"
              className={`px-1.5 py-1 rounded border flex items-center gap-1 ${
                state.alarmActive
                  ? 'bg-rose-500/20 border-rose-500/50 text-rose-600 dark:text-rose-300 font-bold animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              <Bell className="w-3 h-3 shrink-0" />
              <span className="truncate">{state.alarmActive ? 'Alarma!' : 'Alarma'}</span>
            </div>

            <button
              type="button"
              onClick={() => onSetFault('power_cut', !state.faults.powerCut)}
              title="Alimentación eléctrica (IN 17h bit 1) — Clic para simular corte eléctrico / restaurar 220V"
              className={`px-1.5 py-0.5 rounded border flex items-center gap-1 transition-colors ${
                state.powerOk
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:border-rose-400'
                  : 'bg-rose-500/20 border-rose-500/50 text-rose-600 dark:text-rose-300 font-bold animate-pulse'
              }`}
            >
              <Zap className="w-2.5 h-2.5 shrink-0" />
              <span>{state.powerOk ? '220V OK' : 'SIN LUZ'}</span>
            </button>

            <div
              title="Finales de carrera superior (16h b4) e inferior (16h b5)"
              className={`px-1.5 py-0.5 rounded border text-center ${
                state.upperLimitSensor || state.lowerLimitSensor
                  ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-700 dark:text-cyan-300 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              {state.upperLimitSensor ? 'Lim.SUP' : state.lowerLimitSensor ? 'Lim.INF' : 'Límites'}
            </div>

            <div
              title="Detección de movimiento real (IN 16h bit 6)"
              className={`px-1.5 py-0.5 rounded border text-center ${
                state.motionSensor
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500'
              }`}
            >
              {state.motionSensor ? 'Mov: SÍ' : 'Mov: NO'}
            </div>
          </div>
        </div>

        {/* RIGHT 5 COLS: Motor Graphic + Fault Simulator + STOP & RESET */}
        <div className="col-span-5 flex flex-col gap-2">
          {/* Animated Industrial Blue Electric Motor + Yellow Pulley (Clickable to simulate motor fault!) */}
          <button
            type="button"
            onClick={() => onSetFault('motor_fault', !state.faults.motorFault)}
            title={
              state.faults.motorFault
                ? 'Fallo de motor activo — Clic para reparar motor'
                : 'Clic sobre el motor para simular fallo mecánico/eléctrico del motor'
            }
            className={`w-full bg-slate-50 dark:bg-[#080f1d] border rounded-lg p-1.5 flex flex-col items-center cursor-pointer transition-colors ${
              state.faults.motorFault
                ? 'border-rose-500/70 bg-rose-500/5'
                : 'border-slate-200 dark:border-slate-800 hover:border-cyan-500/50'
            }`}
          >
            <svg width="108" height="58" viewBox="0 0 116 62" fill="none" className="drop-shadow">
              <rect x="8" y="48" width="98" height="7" rx="2" fill="#475569" stroke="#1e293b" strokeWidth="1" />
              {/* Motor legs */}
              <rect x="18" y="42" width="10" height="7" fill="#1e3a8a" />
              <rect x="52" y="42" width="10" height="7" fill="#1e3a8a" />
              {/* Ribbed Blue Casing */}
              <rect x="14" y="14" width="54" height="30" rx="5" fill="url(#hwMotorGrad)" stroke="#1e3a5f" strokeWidth="1.4" />
              <line x1="20" y1="20" x2="62" y2="20" stroke="#93c5fd" strokeWidth="1.4" strokeOpacity="0.65" />
              <line x1="20" y1="25" x2="62" y2="25" stroke="#172554" strokeWidth="1.8" />
              <line x1="20" y1="30" x2="62" y2="30" stroke="#93c5fd" strokeWidth="1.4" strokeOpacity="0.65" />
              <line x1="20" y1="35" x2="62" y2="35" stroke="#172554" strokeWidth="1.8" />
              <line x1="20" y1="40" x2="62" y2="40" stroke="#93c5fd" strokeWidth="1.2" strokeOpacity="0.5" />
              {/* Top terminal box */}
              <rect x="31" y="5" width="20" height="9" rx="2" fill="#2563eb" stroke="#1e3a5f" strokeWidth="1.2" />
              {/* Shaft */}
              <rect x="68" y="25" width="12" height="8" fill="#cbd5e1" stroke="#334155" strokeWidth="1" />
              {/* Spinning Yellow Pulley */}
              <g transform={`rotate(${state.pulleyAngle} 88 29)`}>
                <circle cx="88" cy="29" r="18" fill="#eab308" stroke="#854d0e" strokeWidth="2.5" />
                <circle cx="88" cy="29" r="13.5" fill="#ca8a04" stroke="#fef08a" strokeWidth="1" />
                <line x1="88" y1="13" x2="88" y2="45" stroke="#713f12" strokeWidth="2.4" />
                <line x1="72" y1="29" x2="104" y2="29" stroke="#713f12" strokeWidth="2.4" />
                <line x1="76.5" y1="17.5" x2="99.5" y2="40.5" stroke="#713f12" strokeWidth="1.8" />
                <line x1="99.5" y1="17.5" x2="76.5" y2="40.5" stroke="#713f12" strokeWidth="1.8" />
                <circle cx="88" cy="29" r="4.2" fill="#1e293b" stroke="#f8fafc" strokeWidth="1" />
              </g>
              {state.faults.motorFault && (
                <circle cx="41" cy="29" r="7" fill="#ef4444" fillOpacity="0.85" className="animate-ping" />
              )}
              <defs>
                <linearGradient id="hwMotorGrad" x1="14" y1="14" x2="14" y2="44" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#60a5fa" />
                  <stop offset="0.45" stopColor="#2563eb" />
                  <stop offset="1" stopColor="#1e3a8a" />
                </linearGradient>
              </defs>
            </svg>
            <span className={`text-[9px] font-mono ${state.faults.motorFault ? 'text-rose-500 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
              {state.faults.motorFault
                ? '✕ Motor averiado (clic reparar)'
                : state.motorCommand === 1
                ? '▲ Giro horario (Subir)'
                : state.motorCommand === 2
                ? '▼ Giro antihorario (Bajar)'
                : '● Motor en reposo (clic falla)'}
            </span>
          </button>

          {/* Fault Simulator Controls matching reference image */}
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
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="text-slate-500 dark:text-slate-400">Piso:</span>
                <div className="flex items-center gap-0.5">
                  {FLOORS.map(f => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setSelectedFloor(f)}
                      className={`px-1.5 py-0.2 rounded font-mono text-[9px] font-bold ${
                        selectedFloor === f
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {formatFloorName(f)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Toggle switch Activar falla */}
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

          {/* Physical STOP + RESET Buttons */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleEmergencyStop}
              title="Parada de emergencia STOP (Puerto 17h bit 0)"
              className={`py-1.5 px-2 rounded-lg border-2 font-mono text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95 ${
                state.faults.emergencyStop
                  ? 'bg-rose-600 text-white border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.85)] animate-pulse'
                  : 'bg-rose-600/90 hover:bg-rose-600 text-white border-rose-800'
              }`}
            >
              <OctagonAlert className="w-3.5 h-3.5" />
              <span>STOP</span>
            </button>

            <button
              type="button"
              onClick={onPressMaintenanceReset}
              title="RESET de mantenimiento (envía pulso al Puerto 17h bit 2 — no teletransporta la cabina)"
              className={`py-1.5 px-2 rounded-lg border-2 font-mono text-[11px] font-black flex items-center justify-center gap-1 transition-all active:scale-95 ${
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

      {/* Active Fault Pills Bar (if any fault is injected) */}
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
