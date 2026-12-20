/**
 * 8086 Studio - SmartLift 8086
 * Right-Top Panel (~30%): Dynamic Passenger Perspective (Hallway <-> Cabin)
 * Smoothly transitions between exterior hallway and interior brushed-steel cabin
 * while remaining synchronized 1:1 with the single SmartLiftDevice state.
 */

import React from 'react';
import {
  SmartLiftState,
  FloorNumber,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';
import { PassengerFigure } from './PassengerFigure';
import { User, DoorOpen, Bell, Eye, AlertTriangle } from 'lucide-react';

interface PassengerPerspectiveViewProps {
  state: SmartLiftState;
  onSetPerspective: (mode: 'hallway' | 'cabin') => void;
  onSetViewedHallFloor: (floor: FloorNumber) => void;
  onSetAutoFollow: (enabled: boolean) => void;
  onSelectPassenger: (id: number | null) => void;
  onPressCabinButton: (floor: FloorNumber) => void;
  onPressHallCall: (floor: FloorNumber, dir: 'up' | 'down') => void;
  onPressDoorOpen: () => void;
  onPressDoorClose: () => void;
  onPressAlarm: () => void;
}

const CABIN_BUTTON_FLOORS: FloorNumber[] = [4, 3, 2, 1, 0];

export const PassengerPerspectiveView: React.FC<PassengerPerspectiveViewProps> = ({
  state,
  onSetPerspective,
  onSetViewedHallFloor,
  onSetAutoFollow,
  onSelectPassenger,
  onPressCabinButton,
  onPressHallCall,
  onPressDoorOpen,
  onPressDoorClose,
  onPressAlarm,
}) => {
  const isCabin = state.perspective === 'cabin';
  const hallFloor = state.viewedHallFloor;
  const cabinAtHallFloor = Math.abs(state.cabinPos - hallFloor) <= 0.09;
  const hallDoorOpen = cabinAtHallFloor ? state.doorOpen : 0;

  const dirSymbol = state.displayDirection === 1 ? '▲' : state.displayDirection === 2 ? '▼' : '';
  const displayFloorStr = formatFloorName(state.displayFloor);

  const upLatched = (state.hallUpMask & (1 << hallFloor)) !== 0;
  const downLatched = (state.hallDownMask & (1 << hallFloor)) !== 0;

  // Passengers visible in the currently viewed hallway
  const visibleHallPassengers = state.passengers.filter(p => {
    if (p.state === 'walking' || p.state === 'waiting' || p.state === 'entering') {
      return p.originFloor === hallFloor;
    }
    if (p.state === 'exiting' || p.state === 'arrived') {
      return p.destFloor === hallFloor && p.state === 'exiting';
    }
    return false;
  });

  const activePassengers = state.passengers.filter(p => p.state !== 'arrived');

  return (
    <div className="bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col">
      {/* Header matching reference image */}
      <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <User className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
            Perspectiva del pasajero
          </span>
        </div>

        {/* Auto-follow toggle + Passenger selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          <label
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none"
            title="Cambiar automáticamente entre Pasillo y Cabina al seguir al pasajero"
          >
            <input
              type="checkbox"
              checked={state.autoFollowEnabled}
              onChange={e => onSetAutoFollow(e.target.checked)}
              className="accent-cyan-500 w-3 h-3 rounded"
            />
            <Eye className="w-3 h-3 text-cyan-500" />
            <span className="hidden sm:inline">Auto</span>
          </label>

          {activePassengers.length > 0 && (
            <select
              value={state.followedPassengerId ?? ''}
              onChange={e => onSelectPassenger(e.target.value ? Number(e.target.value) : null)}
              className="text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1 py-0.5 text-slate-800 dark:text-slate-200 max-w-[82px]"
              title="Seleccionar pasajero a seguir"
            >
              <option value="">Libre</option>
              {activePassengers.map(p => (
                <option key={p.id} value={p.id}>
                  #{p.id} {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Perspective Tabs: Pasillo | Cabina */}
      <div className="grid grid-cols-2 bg-slate-200/70 dark:bg-[#09101d] border-b border-slate-300 dark:border-cyan-500/20 p-1 gap-1">
        <button
          type="button"
          onClick={() => onSetPerspective('hallway')}
          className={`flex items-center justify-center gap-1.5 py-1 rounded-md text-xs font-bold transition-all ${
            !isCabin
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <DoorOpen className="w-3.5 h-3.5" />
          <span>Pasillo</span>
        </button>
        <button
          type="button"
          onClick={() => onSetPerspective('cabin')}
          className={`flex items-center justify-center gap-1.5 py-1 rounded-md text-xs font-bold transition-all ${
            isCabin
              ? 'bg-cyan-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60'
          }`}
        >
          <User className="w-3.5 h-3.5" />
          <span>Cabina</span>
        </button>
      </div>

      {/* 2.5D VIEWPORT WITH SMOOTH TRANSITION BETWEEN HALLWAY AND CABIN */}
      <div className="relative h-[245px] overflow-hidden bg-slate-900 select-none">
        {/* ================= VIEW 1: CABINA (INTERIOR) ================= */}
        <div
          className={`absolute inset-0 transition-all duration-500 ease-out flex ${
            isCabin
              ? 'opacity-100 scale-100 pointer-events-auto z-10'
              : 'opacity-0 scale-105 pointer-events-none z-0'
          }`}
        >
          {/* Left 72%: Brushed Stainless Steel Elevator Cabin Interior */}
          <div
            className="relative flex-1 overflow-hidden border-r border-slate-500/80"
            style={{
              background:
                !state.powerOk || state.lightMode === 0
                  ? 'linear-gradient(180deg, #111827 0%, #1f2937 50%, #0f172a 100%)'
                  : state.lightMode === 2
                  ? 'radial-gradient(ellipse at 50% 10%, #92400e 0%, #451a03 65%, #1c1917 100%)'
                  : 'linear-gradient(90deg, #4b5563 0%, #9ca3af 16%, #d1d5db 24%, #6b7280 28%, #9ca3af 72%, #d1d5db 80%, #4b5563 100%)',
            }}
          >
            {/* Ceiling Perspective Trapezoid + Warm Downlights */}
            <div
              className="absolute top-0 inset-x-0 h-[42px] border-b border-slate-500/70"
              style={{
                background: state.powerOk && state.lightMode === 1
                  ? 'linear-gradient(180deg, #64748b 0%, #cbd5e1 100%)'
                  : 'linear-gradient(180deg, #1e293b 0%, #334155 100%)',
                clipPath: 'polygon(0 0, 100% 0, 84% 100%, 16% 100%)',
              }}
            >
              {/* Recessed LED spotlights */}
              <div className="flex items-center justify-around px-8 pt-2">
                {[0, 1, 2].map(lamp => (
                  <div
                    key={lamp}
                    className={`w-6 h-2 rounded-full transition-all ${
                      state.powerOk && state.lightMode === 1
                        ? 'bg-amber-50 shadow-[0_2px_14px_rgba(254,243,199,0.95)]'
                        : state.lightMode === 2
                        ? 'bg-amber-500/70 shadow-[0_0_8px_rgba(245,158,11,0.8)]'
                        : 'bg-slate-700'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Perspective Side Wall Seams */}
            <div className="absolute top-[42px] bottom-[34px] left-[16%] w-[1px] bg-slate-900/40" />
            <div className="absolute top-[42px] bottom-[34px] right-[16%] w-[1px] bg-slate-900/40" />

            {/* Polished Steel Handrails on Left and Right Walls */}
            <div
              className="absolute left-0 top-[63%] w-[17%] h-2.5 rounded-r-full shadow-md"
              style={{
                background: 'linear-gradient(180deg, #f8fafc 0%, #94a3b8 55%, #475569 100%)',
                transform: 'skewY(-14deg)',
              }}
            />
            <div
              className="absolute right-0 top-[63%] w-[17%] h-2.5 rounded-l-full shadow-md"
              style={{
                background: 'linear-gradient(180deg, #f8fafc 0%, #94a3b8 55%, #475569 100%)',
                transform: 'skewY(14deg)',
              }}
            />

            {/* Dark Reflective Granite Cabin Floor */}
            <div
              className="absolute bottom-0 inset-x-0 h-[36px] border-t border-slate-500"
              style={{
                background: 'linear-gradient(180deg, #334155 0%, #1e293b 55%, #0f172a 100%)',
              }}
            >
              {/* Metallic door sill track */}
              <div className="mx-auto w-[68%] h-1.5 bg-gradient-to-r from-slate-500 via-slate-300 to-slate-500 border-b border-slate-700" />
            </div>

            {/* DOOR FRAME + SYNCHRONIZED AUTOMATIC SLIDING DOORS */}
            <div className="absolute top-[40px] bottom-[34px] left-[17%] right-[17%] border-x-[4px] border-t-[4px] border-slate-400/90 bg-slate-900 shadow-inner overflow-hidden">
              {/* Hallway Backdrop Visible When Doors Slide Open */}
              <div
                className="absolute inset-0 flex flex-col items-center justify-between py-3"
                style={{
                  background: state.powerOk
                    ? 'radial-gradient(ellipse at 50% 15%, #fef3c7 0%, #d6d3d1 50%, #78716c 100%)'
                    : 'linear-gradient(180deg, #27272a 0%, #18181b 100%)',
                }}
              >
                <span className="px-2 py-0.5 rounded bg-slate-900/80 text-emerald-400 font-mono text-[11px] font-bold border border-slate-600">
                  {formatFloorName(Math.round(state.cabinPos))}
                </span>
                <span className="text-[9px] font-mono text-slate-700 dark:text-slate-800 font-semibold bg-white/60 px-1.5 rounded">
                  Pasillo exterior
                </span>
              </div>

              {/* Left Sliding Brushed Stainless Door Leaf */}
              <div
                style={{ transform: `translateX(-${state.doorOpen * 92}%)` }}
                className="absolute inset-y-0 left-0 w-1/2 border-r-2 border-slate-700 shadow-lg"
              >
                <div
                  className="w-full h-full"
                  style={{
                    background:
                      'linear-gradient(90deg, #64748b 0%, #cbd5e1 35%, #94a3b8 65%, #e2e8f0 92%, #475569 100%)',
                  }}
                />
              </div>

              {/* Right Sliding Brushed Stainless Door Leaf */}
              <div
                style={{ transform: `translateX(${state.doorOpen * 92}%)` }}
                className="absolute inset-y-0 right-0 w-1/2 border-l-2 border-slate-700 shadow-lg"
              >
                <div
                  className="w-full h-full"
                  style={{
                    background:
                      'linear-gradient(90deg, #475569 0%, #e2e8f0 8%, #94a3b8 35%, #cbd5e1 65%, #64748b 100%)',
                  }}
                />
              </div>

              {/* Obstacle beam indicator across doorway */}
              {state.obstacleSensor && (
                <div className="absolute bottom-5 inset-x-0 h-1 bg-rose-500/90 shadow-[0_0_8px_rgba(244,63,94,0.95)] animate-pulse z-20" />
              )}
            </div>

            {/* Overload / Fan / Load Micro HUD inside Cabin */}
            <div className="absolute bottom-1 left-2 right-2 flex items-center justify-between text-[9px] font-mono text-slate-300 z-20 pointer-events-none">
              <span className="bg-black/55 px-1.5 py-0.5 rounded">
                Carga: {state.totalWeightKg}/{SMARTLIFT_MAX_CAPACITY_KG} kg
              </span>
              {state.fanActive && (
                <span className="bg-cyan-500/30 text-cyan-200 px-1.5 py-0.5 rounded border border-cyan-400/40">
                  VENT ON
                </span>
              )}
            </div>
          </div>

          {/* Right 28%: Brushed Steel Car Operating Panel (COP) — Matches Reference Image! */}
          <div
            className="w-[96px] sm:w-[104px] shrink-0 flex flex-col items-center justify-between py-1.5 px-1.5 border-l-2 border-slate-600"
            style={{
              background: 'linear-gradient(180deg, #64748b 0%, #475569 50%, #334155 100%)',
            }}
          >
            {/* Top Digital Floor Display (Port 22h) */}
            <div className="w-full bg-[#090d14] border-2 border-slate-700 rounded-md py-0.5 px-1.5 flex flex-col items-center shadow-inner">
              <div className="flex items-center justify-center gap-1 leading-none">
                <span
                  className={`font-mono text-base font-black tracking-tight ${
                    !state.powerOk
                      ? 'text-slate-700'
                      : state.displayFault || state.displayOverload
                      ? 'text-rose-400 animate-pulse'
                      : 'text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.8)]'
                  }`}
                >
                  {!state.powerOk ? '--' : displayFloorStr}
                </span>
                {state.powerOk && dirSymbol && (
                  <span className="text-[10px] text-amber-400 font-bold">{dirSymbol}</span>
                )}
              </div>
              {(state.displayOverload || state.displayFault) && state.powerOk && (
                <span className="text-[7px] font-mono font-bold text-rose-400 tracking-wider uppercase">
                  {state.displayOverload ? 'SOBRECARGA' : 'FALLA'}
                </span>
              )}
            </div>

            {/* Physical Circular Metallic Floor Buttons (4, 3, 2, 1, PB -> Port 10h) */}
            <div className="flex flex-col items-center gap-0.5">
              {CABIN_BUTTON_FLOORS.map(floor => {
                const isSelected = (state.cabinButtonsMask & (1 << floor)) !== 0;
                const isHere = Math.abs(state.cabinPos - floor) <= 0.09;
                return (
                  <button
                    key={floor}
                    type="button"
                    onClick={() => onPressCabinButton(floor)}
                    title={`Seleccionar ${formatFloorName(floor)} en cabina (Puerto 10h bit ${floor})`}
                    className={`w-6 h-6 rounded-full font-mono text-[9.5px] font-black flex items-center justify-center border-2 transition-all active:scale-90 ${
                      isSelected
                        ? 'bg-emerald-500 text-slate-950 border-emerald-200 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                        : isHere
                        ? 'bg-gradient-to-b from-slate-200 to-slate-400 text-slate-900 border-emerald-400/80'
                        : 'bg-gradient-to-b from-slate-300 to-slate-500 text-slate-900 border-slate-700 hover:from-slate-200 hover:to-slate-400'
                    }`}
                  >
                    {formatFloorName(floor)}
                  </button>
                );
              })}
            </div>

            {/* Bottom Physical Door Open / Door Close + Alarm Bell Buttons */}
            <div className="w-full flex flex-col gap-0.5 items-center">
              <div className="grid grid-cols-2 gap-1 w-full">
                <button
                  type="button"
                  onClick={onPressDoorOpen}
                  title="Abrir puertas (Puerto 1Ah bit 0)"
                  className={`py-0.5 rounded border text-[9px] font-black tracking-tighter transition-all active:scale-90 ${
                    state.doorOpenButtonTimer > 0
                      ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                      : 'bg-gradient-to-b from-slate-300 to-slate-400 text-slate-900 border-slate-600 hover:from-slate-200'
                  }`}
                >
                  ◄►
                </button>
                <button
                  type="button"
                  onClick={onPressDoorClose}
                  title="Cerrar puertas (Puerto 1Ah bit 1)"
                  className={`py-0.5 rounded border text-[9px] font-black tracking-tighter transition-all active:scale-90 ${
                    state.doorCloseButtonTimer > 0
                      ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_8px_rgba(34,211,238,0.9)]'
                      : 'bg-gradient-to-b from-slate-300 to-slate-400 text-slate-900 border-slate-600 hover:from-slate-200'
                  }`}
                >
                  ►◄
                </button>
              </div>

              <div className="flex items-center gap-1 w-full">
                <button
                  type="button"
                  onClick={onPressAlarm}
                  title="Botón de alarma interior (Puerto 17h bit 3)"
                  className={`flex-1 py-0.5 rounded border flex items-center justify-center transition-all active:scale-90 ${
                    state.cabinAlarmButton || state.alarmActive
                      ? 'bg-amber-400 text-slate-950 border-amber-100 shadow-[0_0_10px_rgba(251,191,36,0.95)] animate-pulse'
                      : 'bg-gradient-to-b from-amber-500/80 to-amber-700/80 text-amber-100 border-amber-900 hover:from-amber-400'
                  }`}
                >
                  <Bell className="w-3 h-3" />
                </button>

                {/* Overload LED */}
                <div
                  title={`Indicador de sobrecarga (> ${SMARTLIFT_MAX_CAPACITY_KG} kg)`}
                  className={`px-1 py-0.5 rounded border flex items-center justify-center ${
                    state.displayOverload || state.overloadSensor
                      ? 'bg-rose-600 text-white border-rose-300 animate-pulse'
                      : 'bg-slate-800 text-slate-500 border-slate-700'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ================= VIEW 2: PASILLO (EXTERIOR) ================= */}
        <div
          className={`absolute inset-0 transition-all duration-500 ease-out flex flex-col ${
            !isCabin
              ? 'opacity-100 scale-100 pointer-events-auto z-10'
              : 'opacity-0 scale-95 pointer-events-none z-0'
          }`}
          style={{
            background: state.powerOk
              ? 'radial-gradient(ellipse at 50% 10%, #f5f0e6 0%, #cfc8bc 52%, #8e877c 100%)'
              : 'linear-gradient(180deg, #27272a 0%, #18181b 100%)',
          }}
        >
          {/* Ceiling Light Strip + Floor Selector Bar */}
          <div className="px-2 py-1 flex items-center justify-between bg-slate-900/55 backdrop-blur-sm border-b border-white/10 z-20">
            <span className="text-[10px] font-mono font-bold text-slate-100">
              Pasillo — {formatFloorName(hallFloor)}
            </span>
            <div className="flex items-center gap-0.5">
              {([0, 1, 2, 3, 4] as FloorNumber[]).map(f => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onSetViewedHallFloor(f)}
                  className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold transition-colors ${
                    hallFloor === f
                      ? 'bg-cyan-500 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {formatFloorName(f)}
                </button>
              ))}
            </div>
          </div>

          {/* Hallway Main Area */}
          <div className="relative flex-1 flex items-end justify-center pb-5 overflow-hidden">
            {/* Digital Transom Display Above Exterior Doors */}
            <div className="absolute top-2 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded bg-slate-950 border border-slate-500 shadow-md flex items-center gap-1.5 z-20">
              <span
                className={`font-mono text-xs font-black ${
                  !state.powerOk
                    ? 'text-slate-600'
                    : state.displayFault
                    ? 'text-rose-400'
                    : 'text-emerald-400'
                }`}
              >
                {state.powerOk ? displayFloorStr : '--'}
              </span>
              {state.powerOk && dirSymbol && (
                <span className="text-[10px] text-amber-400 font-bold">{dirSymbol}</span>
              )}
            </div>

            {/* Brushed Steel Exterior Elevator Entrance + Synchronized Doors */}
            <div className="relative w-[132px] h-[168px] border-x-[6px] border-t-[6px] border-slate-400 bg-slate-900 shadow-xl overflow-hidden">
              {/* Inside cabin visible ONLY when cabin is here and doors open */}
              <div
                className="absolute inset-0 flex items-center justify-center"
                style={{
                  background: cabinAtHallFloor
                    ? 'radial-gradient(ellipse at 50% 10%, #fef9c3 0%, #94a3b8 65%, #334155 100%)'
                    : '#0f172a',
                }}
              >
                {cabinAtHallFloor && (
                  <div className="text-[9px] font-mono font-bold text-slate-800 bg-white/75 px-1.5 py-0.5 rounded shadow">
                    Cabina lista
                  </div>
                )}
              </div>

              {/* Left Exterior Metallic Door */}
              <div
                style={{ transform: `translateX(-${hallDoorOpen * 92}%)` }}
                className="absolute inset-y-0 left-0 w-1/2 border-r border-slate-700"
              >
                <div
                  className="w-full h-full"
                  style={{
                    background:
                      'linear-gradient(90deg, #64748b 0%, #cbd5e1 40%, #94a3b8 75%, #475569 100%)',
                  }}
                />
              </div>

              {/* Right Exterior Metallic Door */}
              <div
                style={{ transform: `translateX(${hallDoorOpen * 92}%)` }}
                className="absolute inset-y-0 right-0 w-1/2 border-l border-slate-700"
              >
                <div
                  className="w-full h-full"
                  style={{
                    background:
                      'linear-gradient(90deg, #475569 0%, #94a3b8 25%, #cbd5e1 60%, #64748b 100%)',
                  }}
                />
              </div>
            </div>

            {/* Exterior Hall Call Plate (ONLY ↑ on PB, ↑↓ on 1-3, ONLY ↓ on 4) */}
            <div
              className="ml-3 mb-12 bg-gradient-to-b from-slate-300 to-slate-500 border-2 border-slate-600 rounded-md px-2 py-2.5 shadow-lg flex flex-col items-center gap-2 z-20"
              title={`Panel exterior real — ${formatFloorName(hallFloor)} (sin botones numéricos ni de puerta)`}
            >
              <span className="text-[8px] font-mono font-bold text-slate-900">
                {formatFloorName(hallFloor)}
              </span>

              {hallFloor < 4 && (
                <button
                  type="button"
                  onClick={() => onPressHallCall(hallFloor, 'up')}
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black transition-all active:scale-90 ${
                    upLatched
                      ? 'bg-amber-400 text-slate-950 border-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.95)]'
                      : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                  }`}
                  title={`Llamar ascensor (Subir ↑) — Puerto 11h bit ${hallFloor}`}
                >
                  ▲
                </button>
              )}

              {hallFloor > 0 && (
                <button
                  type="button"
                  onClick={() => onPressHallCall(hallFloor, 'down')}
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-black transition-all active:scale-90 ${
                    downLatched
                      ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.95)]'
                      : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                  }`}
                  title={`Llamar ascensor (Bajar ↓) — Puerto 12h bit ${hallFloor}`}
                >
                  ▼
                </button>
              )}
            </div>

            {/* Hallway Waiting / Entering / Exiting Passenger Figure */}
            <div className="absolute left-5 bottom-3 flex items-end gap-1 z-20">
              {visibleHallPassengers.slice(0, 2).map(p => {
                const shiftX =
                  p.state === 'entering'
                    ? p.progress * 70
                    : p.state === 'exiting'
                    ? (1 - p.progress) * 70
                    : 0;
                return (
                  <div key={p.id} style={{ transform: `translateX(${shiftX}px)` }}>
                    <PassengerFigure
                      passenger={p}
                      size="lg"
                      facing={p.state === 'exiting' ? 'left' : 'right'}
                      isFollowed={state.followedPassengerId === p.id}
                      onClick={() => onSelectPassenger(p.id)}
                    />
                  </div>
                );
              })}
            </div>

            {/* Tiled Hallway Floor */}
            <div
              className="absolute bottom-0 inset-x-0 h-[22px] border-t border-slate-500/70"
              style={{
                background: 'linear-gradient(180deg, #78716c 0%, #57534e 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
