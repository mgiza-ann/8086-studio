/**
 * 8086 Studio - SmartLift 8086
 * Center Panel (~25%): Semirealistic 2.5D Building Cross-Section & Elevator Shaft
 * Synchronized 1:1 with SmartLiftDevice physical state and 8086 IN/OUT ports.
 */

import React from 'react';
import {
  SmartLiftState,
  FloorNumber,
  FaultType,
  formatFloorName,
} from '../../devices/SmartLiftDevice';
import { PassengerFigure } from './PassengerFigure';
import { Volume2, VolumeX, Building2, Zap } from 'lucide-react';

interface BuildingShaftViewProps {
  state: SmartLiftState;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onPressHallCall: (floor: FloorNumber, dir: 'up' | 'down') => void;
  onSelectPassenger: (id: number) => void;
  onSelectHallFloor: (floor: FloorNumber) => void;
  onSetFault: (type: FaultType, active: boolean, floor?: FloorNumber) => void;
}

const FLOORS_TOP_DOWN: FloorNumber[] = [4, 3, 2, 1, 0];

/** Decorative architectural SVG potted plant (no emojis) */
const PottedPlant: React.FC = () => (
  <svg width="22" height="34" viewBox="0 0 26 40" fill="none" className="shrink-0 opacity-90">
    {/* Foliage */}
    <path d="M13 24 C7 22 4 16 7 10 C10 13 12 18 13 24Z" fill="#2f6f3e" />
    <path d="M13 24 C19 22 22 16 19 10 C16 13 14 18 13 24Z" fill="#3b824b" />
    <path d="M13 23 C9 17 9 9 13 4 C17 9 17 17 13 23Z" fill="#4d9a5c" />
    <path d="M13 24 C6 25 3 21 4 17 C8 18 11 21 13 24Z" fill="#255a31" />
    <path d="M13 24 C20 25 23 21 22 17 C18 18 15 21 13 24Z" fill="#2f6f3e" />
    {/* Terracotta/ceramic pot */}
    <path d="M7 26 H19 L17.5 38 H8.5 L7 26Z" fill="#57534e" stroke="#292524" strokeWidth="1" />
    <rect x="6" y="24" width="14" height="3" rx="1" fill="#78716c" />
  </svg>
);

export const BuildingShaftView: React.FC<BuildingShaftViewProps> = ({
  state,
  soundEnabled,
  onToggleSound,
  onPressHallCall,
  onSelectPassenger,
  onSelectHallFloor,
  onSetFault,
}) => {
  // Position percentages inside the 5-floor shaft area (0 = PB bottom, 4 = Floor 4 top)
  const cabinBottomPct = (state.cabinPos / 5) * 100;
  const counterweightPos = 4 - state.cabinPos;
  const cwBottomPct = (counterweightPos / 5) * 100;

  // Cable vertical lengths (percentage from top of shaft)
  const cabinCableHeightPct = Math.max(2, ((4 - state.cabinPos) / 5) * 100);
  const cwCableHeightPct = Math.max(2, ((4 - counterweightPos) / 5) * 100);

  const passengersInside = state.passengers.filter(
    p => p.state === 'inside' || p.state === 'traveling'
  );

  const statusBadge = !state.powerOk
    ? { label: 'Corte eléctrico', color: 'bg-rose-500/20 text-rose-400 border-rose-500/40', dot: 'bg-rose-500' }
    : state.faults.emergencyStop
    ? { label: 'STOP Emergencia', color: 'bg-rose-500/20 text-rose-400 border-rose-500/40', dot: 'bg-rose-500 animate-ping' }
    : state.displayFault
    ? { label: 'Protección / Falla', color: 'bg-amber-500/20 text-amber-400 border-amber-500/40', dot: 'bg-amber-500 animate-pulse' }
    : state.displayOverload
    ? { label: 'Sobrecarga', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400 animate-ping' }
    : { label: 'En línea', color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35', dot: 'bg-emerald-400' };

  const dirSymbol = state.displayDirection === 1 ? '▲' : state.displayDirection === 2 ? '▼' : '•';

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col h-full">
      {/* Header matching reference image */}
      <div className="px-3 py-2 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Building2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            SmartLift — Elevador didáctico
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
            {statusBadge.label}
          </span>
          <button
            type="button"
            onClick={onToggleSound}
            className="p-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            title={soundEnabled ? 'Silenciar sonidos electromecánicos' : 'Activar sonidos de motor, llegada, puertas y alarma'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-cyan-500" /> : <VolumeX className="w-3.5 h-3.5 opacity-60" />}
          </button>
        </div>
      </div>

      {/* Building Outer Structural Frame */}
      <div className="flex-1 p-2 bg-gradient-to-b from-slate-200 to-slate-300 dark:from-[#121a2a] dark:to-[#0a101d] flex flex-col">
        <div
          className="relative flex-1 rounded-lg overflow-hidden border-2 border-slate-400 dark:border-slate-600 shadow-inner flex flex-col"
          style={{
            background: state.powerOk
              ? 'linear-gradient(180deg, #b8b3a8 0%, #9f9a90 100%)'
              : 'linear-gradient(180deg, #4b4a48 0%, #2f2f30 100%)',
          }}
        >
          {/* MACHINE ROOM TOP BAR (Motor + Pulley) */}
          <div className="h-[52px] bg-gradient-to-b from-[#3b4250] via-[#2b313d] to-[#1e232c] border-b-4 border-slate-500 dark:border-slate-600 relative flex items-center justify-between px-2 shrink-0">
            {/* Machine room label, live display & interactive 220V electrical breaker */}
            <div className="flex items-center gap-1.5 z-10">
              <div className="px-1.5 py-0.5 rounded bg-black/80 border border-slate-600 font-mono text-[11px] font-bold text-emerald-400 shadow-inner flex items-center gap-1">
                <span>{state.powerOk ? formatFloorName(state.displayFloor) : '--'}</span>
                <span className={state.displayDirection !== 0 && state.powerOk ? 'text-amber-400' : 'text-slate-500'}>
                  {state.powerOk ? dirSymbol : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSetFault('power_cut', !state.faults.powerCut)}
                title={
                  state.powerOk
                    ? 'Interruptor eléctrico 220V ON — Clic para simular corte eléctrico'
                    : 'CORTE ELÉCTRICO ACTIVO — Clic para restaurar energía 220V'
                }
                className={`px-1.5 py-0.5 rounded border font-mono text-[9px] font-black flex items-center gap-0.5 transition-all active:scale-95 ${
                  state.powerOk
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
                    : 'bg-rose-600 border-rose-300 text-white animate-pulse'
                }`}
              >
                <Zap className="w-2.5 h-2.5" />
                <span>{state.powerOk ? '220V' : 'OFF'}</span>
              </button>
            </div>

            {/* Industrial Blue Traction Motor + Spinning Yellow Pulley (Clickable to simulate motor fault!) */}
            <button
              type="button"
              onClick={() => onSetFault('motor_fault', !state.faults.motorFault)}
              title={
                state.faults.motorFault
                  ? 'Fallo de motor activo (trabado) — Clic para reparar motor'
                  : 'Motor de tracción operativo — Clic para simular fallo de motor'
              }
              className="w-[46%] flex items-center justify-center relative h-full cursor-pointer hover:brightness-110 transition"
            >
              <svg width="86" height="46" viewBox="0 0 96 50" fill="none" className="drop-shadow-md">
                {/* Base steel mount */}
                <rect x="10" y="38" width="76" height="6" rx="1.5" fill="#475569" stroke="#1e293b" strokeWidth="1" />
                {/* Electric motor blue ribbed housing */}
                <rect x="16" y="14" width="44" height="25" rx="4" fill="url(#motorBlue)" stroke="#1e3a5f" strokeWidth="1.2" />
                {/* Cooling fins */}
                <line x1="22" y1="18" x2="52" y2="18" stroke="#60a5fa" strokeWidth="1.2" strokeOpacity="0.6" />
                <line x1="22" y1="22" x2="52" y2="22" stroke="#1e3a8a" strokeWidth="1.4" />
                <line x1="22" y1="26" x2="52" y2="26" stroke="#60a5fa" strokeWidth="1.2" strokeOpacity="0.6" />
                <line x1="22" y1="30" x2="52" y2="30" stroke="#1e3a8a" strokeWidth="1.4" />
                <line x1="22" y1="34" x2="52" y2="34" stroke="#60a5fa" strokeWidth="1.2" strokeOpacity="0.5" />
                {/* Top junction box */}
                <rect x="30" y="7" width="16" height="7" rx="1.5" fill="#2563eb" stroke="#1e3a5f" strokeWidth="1" />
                {/* Drive shaft */}
                <rect x="60" y="23" width="10" height="7" fill="#94a3b8" stroke="#334155" strokeWidth="1" />
                {/* Spinning Yellow/Brass Traction Pulley */}
                <g transform={`rotate(${state.pulleyAngle} 74 26.5)`}>
                  <circle cx="74" cy="26.5" r="14" fill="#eab308" stroke="#854d0e" strokeWidth="2" />
                  <circle cx="74" cy="26.5" r="10.5" fill="#ca8a04" stroke="#fef08a" strokeWidth="0.8" />
                  <line x1="74" y1="14" x2="74" y2="39" stroke="#713f12" strokeWidth="2" />
                  <line x1="61.5" y1="26.5" x2="86.5" y2="26.5" stroke="#713f12" strokeWidth="2" />
                  <line x1="65" y1="17.5" x2="83" y2="35.5" stroke="#713f12" strokeWidth="1.5" />
                  <line x1="83" y1="17.5" x2="65" y2="35.5" stroke="#713f12" strokeWidth="1.5" />
                  <circle cx="74" cy="26.5" r="3.5" fill="#334155" stroke="#f8fafc" strokeWidth="0.8" />
                </g>
                {/* Fault spark/warning dot on motor if motorFault */}
                {state.faults.motorFault && (
                  <circle cx="38" cy="26" r="5" fill="#ef4444" className="animate-ping" />
                )}
                <defs>
                  <linearGradient id="motorBlue" x1="16" y1="14" x2="16" y2="39" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#3b82f6" />
                    <stop offset="0.5" stopColor="#1d4ed8" />
                    <stop offset="1" stopColor="#1e3a8a" />
                  </linearGradient>
                </defs>
              </svg>
            </button>
          </div>

          {/* 5-STORY BUILDING + SHAFT CONTAINER */}
          <div className="relative flex-1 flex min-h-[420px]">
            {/* LEFT 54%: 5 ARCHITECTURAL FLOORS (4 down to PB) */}
            <div className="w-[54%] flex flex-col border-r-[5px] border-slate-500 dark:border-slate-600 relative">
              {FLOORS_TOP_DOWN.map(floor => {
                const upActive = (state.hallUpMask & (1 << floor)) !== 0;
                const downActive = (state.hallDownMask & (1 << floor)) !== 0;
                const isCabinHere = Math.abs(state.cabinPos - floor) <= 0.09;
                const isViewed = state.perspective === 'hallway' && state.viewedHallFloor === floor;

                // Passengers currently on this floor's hallway (walking, waiting, entering, exiting)
                const hallPassengers = state.passengers.filter(p => {
                  if (p.state === 'walking' || p.state === 'waiting' || p.state === 'entering') {
                    return p.originFloor === floor;
                  }
                  if (p.state === 'exiting') {
                    return p.destFloor === floor;
                  }
                  return false;
                });

                return (
                  <div
                    key={floor}
                    onClick={() => onSelectHallFloor(floor)}
                    className={`flex-1 relative flex items-end justify-between px-1.5 pb-1 border-b-[5px] last:border-b-0 border-slate-500/90 dark:border-slate-600 cursor-pointer transition-colors overflow-hidden ${
                      isViewed ? 'ring-1 ring-inset ring-cyan-400/70' : ''
                    }`}
                    style={{
                      background: state.powerOk
                        ? 'radial-gradient(ellipse at 50% 8%, rgba(254,243,199,0.55) 0%, rgba(214,209,198,0.88) 48%, rgba(168,162,152,0.95) 100%)'
                        : 'linear-gradient(180deg, #3a3a3d 0%, #262629 100%)',
                    }}
                  >
                    {/* Recessed Warm Ceiling Lamp */}
                    <div
                      className={`absolute top-0 left-1/2 -translate-x-1/2 w-10 h-1.5 rounded-b-full transition-opacity ${
                        state.powerOk
                          ? 'bg-amber-100 shadow-[0_3px_14px_rgba(253,224,71,0.85)]'
                          : 'bg-slate-600 opacity-30'
                      }`}
                    />

                    {/* Floor Number Plaque */}
                    <div
                      className={`absolute top-2.5 left-2 px-1.5 py-0.5 rounded text-[11px] font-black font-mono border shadow-sm ${
                        isCabinHere
                          ? 'bg-slate-900 text-emerald-400 border-emerald-500/60'
                          : 'bg-slate-700/90 text-slate-100 border-slate-500/80'
                      }`}
                    >
                      {formatFloorName(floor)}
                    </div>

                    {/* Left potted plant */}
                    <div className="z-10 -ml-0.5">
                      <PottedPlant />
                    </div>

                    {/* Hallway Passengers (smooth horizontal walk toward shaft when entering/exiting) */}
                    <div className="flex-1 flex items-end justify-center gap-0.5 h-full relative z-10">
                      {hallPassengers.slice(0, 3).map(p => {
                        let translateX = 0;
                        if (p.state === 'walking') translateX = (p.progress - 1) * 18;
                        else if (p.state === 'entering') translateX = p.progress * 32;
                        else if (p.state === 'exiting') translateX = (1 - p.progress) * 28;
                        return (
                          <div
                            key={p.id}
                            style={{ transform: `translateX(${translateX}px)` }}
                            className="transition-transform duration-75"
                          >
                            <PassengerFigure
                              passenger={p}
                              size="sm"
                              facing={p.state === 'exiting' ? 'left' : 'right'}
                              isFollowed={state.followedPassengerId === p.id}
                              onClick={() => onSelectPassenger(p.id)}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Exterior Hall Call Button Plate (Real elevator rules: PB=↑, 1-3=↑↓, 4=↓) */}
                    <div
                      onClick={e => e.stopPropagation()}
                      className="z-20 self-center bg-gradient-to-b from-slate-300 to-slate-400 dark:from-slate-600 dark:to-slate-800 border border-slate-500 rounded px-1 py-1 shadow-md flex flex-col items-center gap-1"
                      title={`Botones exteriores de llamada — ${formatFloorName(floor)} (Puertos 11h / 12h)`}
                    >
                      {floor < 4 && (
                        <button
                          type="button"
                          onClick={() => onPressHallCall(floor, 'up')}
                          className={`w-4 h-4 rounded-sm flex items-center justify-center text-[8px] font-bold border transition-all active:scale-90 ${
                            upActive
                              ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                              : 'bg-slate-800 text-slate-300 border-slate-600 hover:bg-slate-700'
                          }`}
                          title={`Llamar subida ↑ desde ${formatFloorName(floor)} (Puerto 11h bit ${floor})`}
                        >
                          ▲
                        </button>
                      )}
                      {floor > 0 && (
                        <button
                          type="button"
                          onClick={() => onPressHallCall(floor, 'down')}
                          className={`w-4 h-4 rounded-sm flex items-center justify-center text-[8px] font-bold border transition-all active:scale-90 ${
                            downActive
                              ? 'bg-cyan-400 text-slate-950 border-cyan-200 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                              : 'bg-slate-800 text-slate-300 border-slate-600 hover:bg-slate-700'
                          }`}
                          title={`Llamar bajada ↓ desde ${formatFloorName(floor)} (Puerto 12h bit ${floor})`}
                        >
                          ▼
                        </button>
                      )}
                    </div>

                    {/* Floor slab bevel line */}
                    <div className="absolute bottom-0 inset-x-0 h-1 bg-black/15 pointer-events-none" />
                  </div>
                );
              })}
            </div>

            {/* RIGHT 46%: ELEVATOR SHAFT (Rails, Sensors, Cables, Counterweight, Single Cabin) */}
            <div className="w-[46%] relative bg-gradient-to-r from-[#1c2331] via-[#273142] to-[#1a202d] overflow-hidden">
              {/* Vertical steel guide rails */}
              <div className="absolute inset-y-0 left-[14%] w-1 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600 opacity-70" />
              <div className="absolute inset-y-0 right-[12%] w-1 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-600 opacity-70" />

              {/* Floor divider marks & magnetic position sensor LEDs along shaft left wall */}
              {FLOORS_TOP_DOWN.map(floor => {
                const sensorFault = state.faults.floorSensorsDisabled[floor];
                const sensorActive = (state.positionSensorMask & (1 << floor)) !== 0;
                const bottomPct = (floor / 5) * 100;
                return (
                  <div
                    key={floor}
                    style={{ bottom: `${bottomPct}%`, height: '20%' }}
                    className="absolute inset-x-0 border-t border-slate-600/35 pointer-events-none"
                  >
                    {/* Magnetic Floor Position Sensor Indicator (Clickable to toggle floor sensor fault!) */}
                    <button
                      type="button"
                      onClick={() => onSetFault('floor_sensor', !sensorFault, floor)}
                      className={`pointer-events-auto absolute left-0.5 bottom-1.5 w-3 h-3 rounded-full border flex items-center justify-center text-[7px] font-black transition-transform hover:scale-125 ${
                        sensorFault
                          ? 'bg-rose-600 border-rose-200 text-white animate-pulse'
                          : sensorActive
                          ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                          : 'bg-slate-700 border-slate-500 hover:border-cyan-400'
                      }`}
                      title={`Sensor piso ${formatFloorName(floor)}: ${sensorFault ? 'AVERIADO (clic para reparar)' : sensorActive ? 'DETECTANDO (clic para simular avería)' : 'Operativo (clic para simular avería)'}`}
                    >
                      {sensorFault ? '✕' : ''}
                    </button>
                  </div>
                );
              })}

              {/* Steel Traction Cables to Cabin (animated metallic dash texture) */}
              <div
                style={{ height: `${cabinCableHeightPct}%` }}
                className="absolute top-0 left-[44%] -translate-x-1/2 flex gap-1 pointer-events-none z-10"
              >
                <div
                  className="w-[2px] h-full bg-slate-300/80"
                  style={{
                    backgroundImage: 'repeating-linear-gradient(180deg, #e2e8f0 0px, #64748b 4px, #e2e8f0 8px)',
                    backgroundPositionY: `${state.cabinPos * 40}px`,
                  }}
                />
                <div
                  className="w-[2px] h-full bg-slate-400/80"
                  style={{
                    backgroundImage: 'repeating-linear-gradient(180deg, #cbd5e1 0px, #475569 4px, #cbd5e1 8px)',
                    backgroundPositionY: `${state.cabinPos * 40}px`,
                  }}
                />
              </div>

              {/* Steel Cable to Counterweight */}
              <div
                style={{ height: `${cwCableHeightPct}%` }}
                className="absolute top-0 right-[18%] w-[2px] bg-slate-400/75 pointer-events-none z-10"
              />

              {/* COUNTERWEIGHT (moves inversely to cabinPos) */}
              <div
                style={{ bottom: `${cwBottomPct + 3}%` }}
                className="absolute right-[10%] w-[22%] h-[13%] z-10 flex flex-col justify-between p-0.5 rounded-sm bg-slate-700 border border-slate-400/70 shadow-md"
                title="Contrapeso sincronizado en sentido inverso a la cabina"
              >
                {[0, 1, 2, 3, 4].map(slab => (
                  <div
                    key={slab}
                    className="w-full h-[16%] bg-gradient-to-r from-slate-500 via-slate-300 to-slate-500 rounded-[1px]"
                  />
                ))}
              </div>

              {/* Pit safety buffers at shaft bottom */}
              <div className="absolute bottom-0 inset-x-0 h-2 flex items-end justify-around px-4 pointer-events-none">
                <div className="w-2.5 h-2 bg-amber-600/70 border-t border-amber-300 rounded-t-sm" />
                <div className="w-2.5 h-2 bg-amber-600/70 border-t border-amber-300 rounded-t-sm" />
              </div>

              {/* SINGLE ELEVATOR CABIN (Smooth continuous motion, NO teleportation) */}
              <div
                style={{
                  bottom: `${cabinBottomPct}%`,
                  height: '19.2%',
                }}
                className="absolute left-[10%] w-[64%] z-20 flex flex-col rounded-[3px] border-2 border-slate-300 dark:border-slate-300 shadow-[0_6px_18px_rgba(0,0,0,0.65)] overflow-hidden"
              >
                {/* Cabin Top Beam & Door Mechanism Header */}
                <div className="h-3 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-500 border-b border-slate-600 flex items-center justify-between px-1 shrink-0">
                  <div className="flex items-center gap-0.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        state.alarmActive
                          ? 'bg-rose-500 animate-ping'
                          : state.brakeApplied
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                      }`}
                    />
                  </div>
                  <span className="text-[7px] font-mono font-bold text-slate-900 leading-none">
                    {state.totalWeightKg}kg
                  </span>
                </div>

                {/* Cabin Interior (Illuminated by Port 23h) + Passengers inside */}
                <div
                  className="relative flex-1 flex items-end justify-center overflow-hidden"
                  style={{
                    background:
                      !state.powerOk || state.lightMode === 0
                        ? 'linear-gradient(180deg, #1e293b 0%, #0f172a 100%)'
                        : state.lightMode === 2
                        ? 'linear-gradient(180deg, #78350f 0%, #451a03 100%)'
                        : 'radial-gradient(ellipse at 50% 0%, #fef9c3 0%, #cbd5e1 45%, #64748b 100%)',
                  }}
                >
                  {/* Ceiling Light Bar */}
                  <div
                    className={`absolute top-0 inset-x-3 h-1 rounded-b ${
                      state.powerOk && state.lightMode === 1
                        ? 'bg-amber-100 shadow-[0_2px_10px_rgba(254,240,138,0.95)]'
                        : state.lightMode === 2
                        ? 'bg-amber-500/80'
                        : 'bg-slate-700'
                    }`}
                  />

                  {/* Interior Handrail */}
                  <div className="absolute bottom-[40%] inset-x-1 h-[2px] bg-slate-300/80 shadow-sm pointer-events-none" />

                  {/* Passengers physically inside the cabin */}
                  <div className="relative z-10 flex items-end justify-center -space-x-1.5 pb-0.5">
                    {passengersInside.slice(0, 4).map(p => (
                      <PassengerFigure
                        key={p.id}
                        passenger={p}
                        size="sm"
                        facing="front"
                        isFollowed={state.followedPassengerId === p.id}
                        onClick={() => onSelectPassenger(p.id)}
                      />
                    ))}
                  </div>

                  {/* Synchronized Bi-Parting Metallic Glass Doors (0 = closed, 1 = fully open) */}
                  <div
                    style={{ width: `${(1 - state.doorOpen) * 50}%` }}
                    className="absolute inset-y-0 left-0 z-20 bg-gradient-to-r from-slate-400/75 via-slate-200/45 to-slate-400/80 border-r border-slate-700/80 backdrop-blur-[0.5px] pointer-events-none"
                  />
                  <div
                    style={{ width: `${(1 - state.doorOpen) * 50}%` }}
                    className="absolute inset-y-0 right-0 z-20 bg-gradient-to-l from-slate-400/75 via-slate-200/45 to-slate-400/80 border-l border-slate-700/80 backdrop-blur-[0.5px] pointer-events-none"
                  />

                  {/* Overload / Alarm overlay bar inside cabin */}
                  {state.displayOverload && (
                    <div className="absolute top-1 inset-x-1 z-30 bg-rose-600/90 text-white text-[7px] font-mono font-bold text-center rounded py-0.5 animate-pulse">
                      SOBRECARGA
                    </div>
                  )}
                </div>

                {/* Cabin Bottom Platform */}
                <div className="h-1.5 bg-gradient-to-r from-slate-700 via-slate-500 to-slate-700 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
