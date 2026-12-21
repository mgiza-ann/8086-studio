/**
 * 8086 Studio - SmartLift 8086
 * Center Panel (~30%): 3D Architectural Cutaway Building & Elevator Shaft
 * Synchronized 1:1 with SmartLiftDevice physical state and 8086 IN/OUT ports.
 */

import React from 'react';
import {
  SmartLiftState,
  FloorNumber,
  FaultType,
  FLOOR_DIRECTORY,
  formatFloorName,
} from '../../devices/SmartLiftDevice';
import { PassengerFigure } from './PassengerFigure';
import { Volume2, VolumeX, Building2, Zap, Play } from 'lucide-react';
import { ExecutionStatus } from '../../models/CPUState';

interface BuildingShaftViewProps {
  state: SmartLiftState;
  cpuStatus: ExecutionStatus;
  soundEnabled: boolean;
  hideHeader?: boolean;
  onToggleSound: () => void;
  onRunCpu: () => void;
  onPressHallCall: (floor: FloorNumber, dir: 'up' | 'down') => void;
  onSelectPassenger: (id: number) => void;
  onSelectHallFloor: (floor: FloorNumber) => void;
  onSetFault: (type: FaultType, active: boolean, floor?: FloorNumber) => void;
}

const FLOORS_TOP_DOWN: FloorNumber[] = [4, 3, 2, 1, 0];

/** Decorative architectural SVG potted plant (no emojis) */
const PottedPlant: React.FC = () => (
  <svg width="24" height="36" viewBox="0 0 26 40" fill="none" className="shrink-0 drop-shadow-[0_2px_3px_rgba(0,0,0,0.4)]">
    <ellipse cx="13" cy="38.5" rx="7" ry="1.8" fill="rgba(0,0,0,0.28)" />
    <path d="M13 24 C7 22 4 16 7 10 C10 13 12 18 13 24Z" fill="#2f6f3e" />
    <path d="M13 24 C19 22 22 16 19 10 C16 13 14 18 13 24Z" fill="#3b824b" />
    <path d="M13 23 C9 17 9 9 13 4 C17 9 17 17 13 23Z" fill="#4d9a5c" />
    <path d="M13 24 C6 25 3 21 4 17 C8 18 11 21 13 24Z" fill="#255a31" />
    <path d="M13 24 C20 25 23 21 22 17 C18 18 15 21 13 24Z" fill="#2f6f3e" />
    <path d="M7 26 H19 L17.5 38 H8.5 L7 26Z" fill="#57534e" stroke="#292524" strokeWidth="1" />
    <rect x="6" y="24" width="14" height="3" rx="1" fill="#78716c" />
  </svg>
);

export const BuildingShaftView: React.FC<BuildingShaftViewProps> = React.memo(({
  state,
  cpuStatus,
  soundEnabled,
  hideHeader = false,
  onToggleSound,
  onRunCpu,
  onPressHallCall,
  onSelectPassenger,
  onSelectHallFloor,
  onSetFault,
}) => {
  const hasPendingCall =
    state.cabinButtonsMask !== 0 ||
    state.hallUpMask !== 0 ||
    state.hallDownMask !== 0 ||
    state.doorOpenButtonTimer > 0 ||
    state.doorCloseButtonTimer > 0;
  const needsCpuStart = cpuStatus !== 'running' && hasPendingCall;
  const cabinBottomPct = (state.cabinPos / 5) * 100;
  const counterweightPos = 4 - state.cabinPos;
  const cwBottomPct = (counterweightPos / 5) * 100;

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
    <div
      className={
        hideHeader
          ? 'overflow-hidden flex flex-col h-full min-h-0'
          : 'bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col h-full min-h-0'
      }
    >
      {/* Header */}
      {!hideHeader && (
        <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <Building2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
              SmartLift — Edificio 3D (Intel 8086)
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
      )}

      {/* Helpful banner when user clicks elevator buttons while 8086 CPU is not running yet */}
      {needsCpuStart && (
        <div className="px-2.5 py-1 bg-amber-500/15 border-b border-amber-500/35 flex items-center justify-between gap-2 text-[10.5px] shrink-0">
          <span className="text-amber-700 dark:text-amber-300 font-semibold leading-tight">
            Llamada registrada en puertos IN. Inicia el 8086 para atenderla:
          </span>
          <button
            type="button"
            onClick={onRunCpu}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] shrink-0 shadow"
          >
            <Play className="w-2.5 h-2.5 fill-current" />
            <span>Ejecutar</span>
          </button>
        </div>
      )}

      {/* 3D Architectural Cutaway Structural Frame */}
      <div className="flex-1 min-h-0 p-1.5 bg-gradient-to-b from-slate-200 to-slate-300 dark:from-[#0f1726] dark:to-[#070c17] flex flex-col">
        <div
          className="relative flex-1 min-h-0 rounded-lg overflow-hidden border-[2px] border-slate-500 dark:border-slate-600 shadow-[inset_0_2px_16px_rgba(0,0,0,0.45)] flex flex-col"
          style={{
            background: state.powerOk
              ? 'linear-gradient(180deg, #b8b3a8 0%, #989389 100%)'
              : 'linear-gradient(180deg, #3a3a3d 0%, #232326 100%)',
          }}
        >
          {/* 3D MACHINE ROOM (Motor, Brass Pulley & Interactive 220V Breaker) */}
          <div className="h-[46px] bg-gradient-to-b from-[#3c4556] via-[#272f3d] to-[#1a202b] border-b-[4px] border-slate-500 dark:border-slate-600 shadow-[inset_0_-6px_12px_rgba(0,0,0,0.45)] relative flex items-center justify-between px-2 shrink-0">
            {/* Machine room live display & interactive 220V electrical breaker */}
            <div className="flex flex-col gap-1 z-10">
              <div className="flex items-center gap-1.5">
                <div className="px-2 py-0.5 rounded bg-black/85 border border-slate-600 font-mono text-xs font-black text-emerald-400 shadow-inner flex items-center gap-1">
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
                  className={`px-1.5 py-0.5 rounded border font-mono text-[9.5px] font-black flex items-center gap-0.5 shadow transition-all active:scale-95 ${
                    state.powerOk
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300 hover:bg-emerald-500/30'
                      : 'bg-rose-600 border-rose-300 text-white animate-pulse'
                  }`}
                >
                  <Zap className="w-2.5 h-2.5" />
                  <span>{state.powerOk ? '220V' : 'OFF'}</span>
                </button>
              </div>
              <span className="text-[8.5px] font-mono text-slate-300 tracking-wide">
                {state.faults.motorFault
                  ? 'MOTOR AVERIADO (clic reparar)'
                  : state.motorCommand === 1
                  ? 'MOTOR ↑ SUBIENDO'
                  : state.motorCommand === 2
                  ? 'MOTOR ↓ BAJANDO'
                  : 'SALA DE MÁQUINAS'}
              </span>
            </div>

            {/* 3D Ribbed Industrial Traction Motor + Machined Yellow Pulley (Clickable for motor fault!) */}
            <button
              type="button"
              onClick={() => onSetFault('motor_fault', !state.faults.motorFault)}
              title={
                state.faults.motorFault
                  ? 'Fallo de motor activo (trabado) — Clic para reparar motor'
                  : 'Motor de tracción 3D — Clic para simular fallo de motor'
              }
              className="w-[46%] flex items-center justify-center relative h-full cursor-pointer hover:brightness-110 transition"
            >
              <svg width="104" height="52" viewBox="0 0 112 56" fill="none" className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.65)]">
                {/* Cast shadow on machine room floor */}
                <ellipse cx="56" cy="49" rx="44" ry="4" fill="rgba(0,0,0,0.45)" />
                {/* Steel mounting plinth with 3D top bevel */}
                <polygon points="12,42 98,42 104,48 6,48" fill="#64748b" stroke="#1e293b" strokeWidth="1" />
                <rect x="6" y="48" width="98" height="3.5" fill="#334155" />
                {/* Motor legs */}
                <rect x="20" y="37" width="8" height="7" fill="#1e3a8a" />
                <rect x="52" y="37" width="8" height="7" fill="#1e3a8a" />
                {/* 3D Cylindrical Ribbed Blue Electric Motor Housing */}
                <rect x="16" y="13" width="50" height="27" rx="5" fill="url(#motor3dBlue)" stroke="#172554" strokeWidth="1.3" />
                <line x1="21" y1="18" x2="61" y2="18" stroke="#93c5fd" strokeWidth="1.5" strokeOpacity="0.7" />
                <line x1="21" y1="22" x2="61" y2="22" stroke="#1e3a8a" strokeWidth="1.7" />
                <line x1="21" y1="26" x2="61" y2="26" stroke="#93c5fd" strokeWidth="1.4" strokeOpacity="0.65" />
                <line x1="21" y1="30" x2="61" y2="30" stroke="#1e3a8a" strokeWidth="1.7" />
                <line x1="21" y1="35" x2="61" y2="35" stroke="#60a5fa" strokeWidth="1.2" strokeOpacity="0.55" />
                {/* End bell cap */}
                <path d="M16 17 C11 17 11 36 16 36 Z" fill="#1d4ed8" stroke="#172554" strokeWidth="1" />
                {/* Top junction box */}
                <rect x="33" y="6" width="17" height="7.5" rx="1.5" fill="#2563eb" stroke="#1e3a5f" strokeWidth="1" />
                {/* Machined steel drive shaft */}
                <rect x="66" y="23" width="12" height="7.5" fill="url(#shaftSteel)" stroke="#334155" strokeWidth="0.9" />
                {/* 3D Spinning Brass/Yellow Traction Pulley */}
                <g transform={`rotate(${state.pulleyAngle} 85 27)`}>
                  <circle cx="85" cy="27" r="16.5" fill="#ca8a04" stroke="#713f12" strokeWidth="2" />
                  <circle cx="85" cy="27" r="13.2" fill="url(#pulleyGold)" stroke="#fef08a" strokeWidth="0.9" />
                  <line x1="85" y1="12.5" x2="85" y2="41.5" stroke="#713f12" strokeWidth="2.3" />
                  <line x1="70.5" y1="27" x2="99.5" y2="27" stroke="#713f12" strokeWidth="2.3" />
                  <line x1="74.5" y1="16.5" x2="95.5" y2="37.5" stroke="#713f12" strokeWidth="1.7" />
                  <line x1="95.5" y1="16.5" x2="74.5" y2="37.5" stroke="#713f12" strokeWidth="1.7" />
                  <circle cx="85" cy="27" r="4" fill="#1e293b" stroke="#f8fafc" strokeWidth="1" />
                </g>
                {state.faults.motorFault && (
                  <g>
                    <circle cx="41" cy="26" r="8" fill="#ef4444" fillOpacity="0.8" className="animate-ping" />
                    <path d="M38 19 L43 25 L39 26 L44 33" stroke="#fef08a" strokeWidth="2.2" strokeLinecap="round" />
                  </g>
                )}
                <defs>
                  <linearGradient id="motor3dBlue" x1="16" y1="13" x2="16" y2="40" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#60a5fa" />
                    <stop offset="0.35" stopColor="#2563eb" />
                    <stop offset="0.8" stopColor="#1d4ed8" />
                    <stop offset="1" stopColor="#172554" />
                  </linearGradient>
                  <linearGradient id="shaftSteel" x1="66" y1="23" x2="66" y2="30.5" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#f1f5f9" />
                    <stop offset="0.5" stopColor="#94a3b8" />
                    <stop offset="1" stopColor="#334155" />
                  </linearGradient>
                  <radialGradient id="pulleyGold" cx="40%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="65%" stopColor="#eab308" />
                    <stop offset="100%" stopColor="#a16207" />
                  </radialGradient>
                </defs>
              </svg>
            </button>
          </div>

          {/* 5-STORY 3D CUTAWAY BUILDING + SHAFT */}
          <div className="relative flex-1 flex min-h-[450px]">
            {/* LEFT 53%: 5 ARCHITECTURAL 3D RECESSED FLOORS (4 down to PB) */}
            <div className="w-[53%] flex flex-col border-r-[6px] border-slate-500 dark:border-slate-600 shadow-[inset_-4px_0_10px_rgba(0,0,0,0.3)] relative">
              {FLOORS_TOP_DOWN.map(floor => {
                const upActive = (state.hallUpMask & (1 << floor)) !== 0;
                const downActive = (state.hallDownMask & (1 << floor)) !== 0;
                const isCabinHere = Math.abs(state.cabinPos - floor) <= 0.09;
                const isViewed = state.perspective === 'hallway' && state.viewedHallFloor === floor;
                const dirInfo = FLOOR_DIRECTORY[floor];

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
                    className={`flex-1 relative flex items-end justify-between px-2 pb-1.5 border-b-[6px] last:border-b-0 border-slate-500/95 dark:border-slate-600 cursor-pointer transition-colors overflow-hidden ${
                      isViewed ? 'ring-2 ring-inset ring-cyan-400/80' : ''
                    }`}
                    style={{
                      background: state.powerOk
                        ? 'linear-gradient(180deg, #c6c1b7 0%, #dcd7cd 18%, #cec8bd 72%, #8e887d 100%)'
                        : 'linear-gradient(180deg, #2d2e33 0%, #222328 75%, #16171b 100%)',
                    }}
                  >
                    {/* 3D Perspective Room Ceiling & Floor Bevel Shadows */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        boxShadow: 'inset 8px 6px 14px rgba(0,0,0,0.22), inset -6px -4px 10px rgba(0,0,0,0.18)',
                      }}
                    />

                    {/* Volumetric Ceiling Spotlight Cone */}
                    <div
                      className={`absolute top-0 left-1/2 -translate-x-1/2 w-12 h-1.5 rounded-b-full transition-opacity ${
                        state.powerOk
                          ? 'bg-amber-50 shadow-[0_4px_18px_4px_rgba(254,243,199,0.75)]'
                          : 'bg-slate-600 opacity-30'
                      }`}
                    />
                    {state.powerOk && (
                      <div
                        className="absolute top-1 left-1/2 -translate-x-1/2 w-28 h-16 pointer-events-none"
                        style={{
                          background: 'radial-gradient(ellipse at 50% 0%, rgba(254,249,195,0.45) 0%, rgba(254,249,195,0) 75%)',
                        }}
                      />
                    )}

                    {/* 3D Floor Plaque + Area Subtitle */}
                    <div className="absolute top-2 left-2 flex items-center gap-1 z-10">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] font-black font-mono border shadow-md ${
                          isCabinHere
                            ? 'bg-slate-900 text-emerald-400 border-emerald-500/70'
                            : 'bg-slate-800/90 text-slate-100 border-slate-500/80'
                        }`}
                      >
                        {dirInfo.code}
                      </span>
                      <span className="text-[8px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-800 bg-white/55 px-1 rounded hidden xl:inline">
                        {dirInfo.area}
                      </span>
                    </div>

                    {/* Left potted plant */}
                    <div className="z-10">
                      <PottedPlant />
                    </div>

                    {/* Hallway Passengers */}
                    <div className="flex-1 flex items-end justify-center gap-0.5 h-full relative z-10">
                      {hallPassengers.slice(0, 3).map(p => {
                        let translateX = 0;
                        if (p.state === 'walking') translateX = (p.progress - 1) * 20;
                        else if (p.state === 'entering') translateX = p.progress * 36;
                        else if (p.state === 'exiting') translateX = (1 - p.progress) * 32;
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

                    {/* 3D Embossed Exterior Hall Call Button Plate (PB:↑, 1-3:↑↓, 4:↓) */}
                    <div
                      onClick={e => e.stopPropagation()}
                      className="z-20 self-center bg-gradient-to-b from-slate-200 via-slate-300 to-slate-500 border border-slate-600 rounded px-1 py-1 shadow-[2px_3px_6px_rgba(0,0,0,0.4)] flex flex-col items-center gap-1"
                      title={`Botones exteriores — ${formatFloorName(floor)} (Puertos 11h / 12h)`}
                    >
                      {floor < 4 && (
                        <button
                          type="button"
                          onClick={() => onPressHallCall(floor, 'up')}
                          className={`w-4 h-4 rounded-sm flex items-center justify-center text-[8px] font-bold border transition-all active:scale-90 ${
                            upActive
                              ? 'bg-emerald-400 text-slate-950 border-emerald-100 shadow-[0_0_8px_rgba(52,211,153,0.95)]'
                              : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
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
                              ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.95)]'
                              : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                          }`}
                          title={`Llamar bajada ↓ desde ${formatFloorName(floor)} (Puerto 12h bit ${floor})`}
                        >
                          ▼
                        </button>
                      )}
                    </div>

                    {/* 3D Floor Slab Perspective Strip */}
                    <div
                      className="absolute bottom-0 inset-x-0 h-2.5 pointer-events-none border-t border-white/25"
                      style={{
                        background: state.powerOk
                          ? 'linear-gradient(180deg, rgba(168,162,152,0.5) 0%, rgba(100,96,88,0.75) 100%)'
                          : 'linear-gradient(180deg, rgba(35,37,43,0.7) 0%, rgba(18,20,24,0.9) 100%)',
                      }}
                    />
                  </div>
                );
              })}
            </div>

            {/* RIGHT 47%: 3D ELEVATOR SHAFT (I-Beam Rails, Sensors, Cables, 3D Counterweight, 3D Glass Cabin) */}
            <div
              className="w-[47%] relative overflow-hidden"
              style={{
                background: 'linear-gradient(90deg, #131926 0%, #232d40 48%, #1a2232 82%, #111622 100%)',
                boxShadow: 'inset 8px 0 16px rgba(0,0,0,0.55), inset -8px 0 16px rgba(0,0,0,0.55)',
              }}
            >
              {/* 3D Vertical Steel I-Beam Guide Rails */}
              <div className="absolute inset-y-0 left-[14%] w-1.5 bg-gradient-to-r from-slate-600 via-slate-200 to-slate-700 opacity-75 shadow" />
              <div className="absolute inset-y-0 right-[11%] w-1.5 bg-gradient-to-r from-slate-600 via-slate-200 to-slate-700 opacity-75 shadow" />

              {/* Horizontal Shaft Wall Struts & Clickable Magnetic Floor Sensors */}
              {FLOORS_TOP_DOWN.map(floor => {
                const sensorFault = state.faults.floorSensorsDisabled[floor];
                const sensorActive = (state.positionSensorMask & (1 << floor)) !== 0;
                const bottomPct = (floor / 5) * 100;
                return (
                  <div
                    key={floor}
                    style={{ bottom: `${bottomPct}%`, height: '20%' }}
                    className="absolute inset-x-0 border-t border-slate-600/40 pointer-events-none"
                  >
                    <button
                      type="button"
                      onClick={() => onSetFault('floor_sensor', !sensorFault, floor)}
                      className={`pointer-events-auto absolute left-1 bottom-2 w-3 h-3 rounded-full border flex items-center justify-center text-[7px] font-black transition-transform hover:scale-125 ${
                        sensorFault
                          ? 'bg-rose-600 border-rose-200 text-white animate-pulse'
                          : sensorActive
                          ? 'bg-emerald-400 border-emerald-200 shadow-[0_0_9px_rgba(52,211,153,0.95)]'
                          : 'bg-slate-700 border-slate-500 hover:border-cyan-400'
                      }`}
                      title={`Sensor piso ${formatFloorName(floor)}: ${sensorFault ? 'AVERIADO (clic reparar)' : sensorActive ? 'DETECTANDO (clic simular avería)' : 'Operativo (clic simular avería)'}`}
                    >
                      {sensorFault ? '✕' : ''}
                    </button>
                  </div>
                );
              })}

              {/* Steel Traction Cables to Cabin (3D braided highlight animation) */}
              <div
                style={{ height: `${cabinCableHeightPct}%` }}
                className="absolute top-0 left-[43%] -translate-x-1/2 flex gap-1.5 pointer-events-none z-10"
              >
                {[0, 1].map(c => (
                  <div
                    key={c}
                    className="w-[2.5px] h-full shadow-sm"
                    style={{
                      backgroundImage: 'repeating-linear-gradient(180deg, #f1f5f9 0px, #475569 4px, #cbd5e1 8px)',
                      backgroundPositionY: `${state.cabinPos * 45}px`,
                    }}
                  />
                ))}
              </div>

              {/* Steel Cable to Counterweight */}
              <div
                style={{ height: `${cwCableHeightPct}%` }}
                className="absolute top-0 right-[18%] w-[2px] bg-slate-300/80 pointer-events-none z-10"
              />

              {/* 3D BEVELED COUNTERWEIGHT (moves inversely to cabinPos) */}
              <div
                style={{ bottom: `${cwBottomPct + 3}%` }}
                className="absolute right-[9%] w-[22%] h-[13%] z-10 flex flex-col justify-between p-0.5 rounded-[2px] bg-slate-800 border border-slate-400/80 shadow-[3px_5px_10px_rgba(0,0,0,0.65)]"
                title="Contrapeso 3D sincronizado en sentido inverso a la cabina"
              >
                {[0, 1, 2, 3, 4].map(slab => (
                  <div
                    key={slab}
                    className="w-full h-[16%] bg-gradient-to-r from-slate-500 via-slate-200 to-slate-600 rounded-[1px] border-b border-slate-700"
                  />
                ))}
              </div>

              {/* Pit Hydraulic Shock-Absorber Buffers */}
              <div className="absolute bottom-0 inset-x-0 h-2.5 flex items-end justify-around px-4 pointer-events-none">
                <div className="w-3 h-2.5 bg-gradient-to-t from-amber-700 to-amber-400 border-t border-amber-200 rounded-t-sm shadow" />
                <div className="w-3 h-2.5 bg-gradient-to-t from-amber-700 to-amber-400 border-t border-amber-200 rounded-t-sm shadow" />
              </div>

              {/* 3D GLASS & BRUSHED-STEEL ELEVATOR CABIN */}
              <div
                style={{
                  bottom: `${cabinBottomPct}%`,
                  height: '19.4%',
                }}
                className="absolute left-[10%] w-[64%] z-20 flex flex-col rounded-[4px] border-2 border-slate-200 shadow-[0_10px_24px_rgba(0,0,0,0.75)] overflow-hidden"
              >
                {/* 3D Metallic Top Cornice & Mechanism Header */}
                <div className="h-3.5 bg-gradient-to-b from-slate-200 via-slate-400 to-slate-600 border-b border-slate-700 flex items-center justify-between px-1.5 shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      state.alarmActive
                        ? 'bg-rose-500 animate-ping'
                        : state.brakeApplied
                        ? 'bg-amber-400'
                        : 'bg-emerald-400 shadow-[0_0_5px_rgba(52,211,153,0.9)]'
                    }`}
                  />
                  <span className="text-[7.5px] font-mono font-black text-slate-950 leading-none">
                    {state.totalWeightKg} kg
                  </span>
                </div>

                {/* 3D Recessed Cabin Interior + Specular Glass Glaze + Passengers */}
                <div
                  className="relative flex-1 flex items-end justify-center overflow-hidden"
                  style={{
                    background:
                      !state.powerOk || state.lightMode === 0
                        ? 'linear-gradient(180deg, #161e2e 0%, #0b101b 100%)'
                        : state.lightMode === 2
                        ? 'radial-gradient(ellipse at 50% 0%, #b45309 0%, #451a03 75%, #1c1917 100%)'
                        : 'radial-gradient(ellipse at 50% 0%, #ffffff 0%, #dbe2ec 45%, #7b8799 100%)',
                    boxShadow: 'inset 5px 4px 10px rgba(0,0,0,0.28), inset -5px -3px 10px rgba(0,0,0,0.28)',
                  }}
                >
                  {/* Interior Ceiling Light Bar */}
                  <div
                    className={`absolute top-0 inset-x-3 h-1 rounded-b ${
                      state.powerOk && state.lightMode === 1
                        ? 'bg-white shadow-[0_2px_12px_rgba(255,255,255,0.95)]'
                        : state.lightMode === 2
                        ? 'bg-amber-400/90 shadow-[0_2px_10px_rgba(245,158,11,0.9)]'
                        : 'bg-slate-700'
                    }`}
                  />

                  {/* Rear Interior Handrail */}
                  <div className="absolute bottom-[40%] inset-x-1.5 h-[2px] bg-gradient-to-b from-white to-slate-500 shadow-sm pointer-events-none" />

                  {/* Passengers inside the cabin (crowds visibly as more passengers board!) */}
                  <div className={`relative z-10 flex items-end justify-center ${passengersInside.length > 3 ? '-space-x-3' : '-space-x-1.5'} pb-0.5`}>
                    {passengersInside.slice(0, 7).map(p => (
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

                  {/* Synchronized Bi-Parting Brushed Metallic Glass Doors */}
                  <div
                    style={{ width: `${(1 - state.doorOpen) * 50}%` }}
                    className="absolute inset-y-0 left-0 z-20 bg-gradient-to-br from-white/55 via-slate-300/35 to-slate-500/65 border-r border-slate-700/80 pointer-events-none"
                  />
                  <div
                    style={{ width: `${(1 - state.doorOpen) * 50}%` }}
                    className="absolute inset-y-0 right-0 z-20 bg-gradient-to-bl from-white/55 via-slate-300/35 to-slate-500/65 border-l border-slate-700/80 pointer-events-none"
                  />

                  {/* Diagonal Glass Specular Reflection Streak */}
                  <div
                    className="absolute inset-0 z-20 pointer-events-none opacity-25"
                    style={{
                      background:
                        'linear-gradient(125deg, transparent 20%, rgba(255,255,255,0.8) 38%, transparent 52%)',
                    }}
                  />

                  {state.displayOverload && (
                    <div className="absolute top-1 inset-x-1 z-30 bg-rose-600/95 text-white text-[7px] font-mono font-black text-center rounded py-0.5 animate-pulse shadow">
                      SOBRECARGA
                    </div>
                  )}
                </div>

                {/* 3D Cabin Bottom Steel Chassis */}
                <div className="h-2 bg-gradient-to-b from-slate-400 via-slate-600 to-slate-900 border-t border-slate-300/60 shrink-0" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

BuildingShaftView.displayName = 'BuildingShaftView';
