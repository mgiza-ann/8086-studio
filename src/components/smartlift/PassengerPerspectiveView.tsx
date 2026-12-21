/**
 * 8086 Studio - SmartLift 8086
 * Right-Top Panel (~30%): Photorealistic 2.5D Dynamic Passenger Perspective (Cabina <-> Pasillo)
 * - Cabina: 1-point perspective brushed-steel interior with double handrails, linear ceiling LED,
 *   integrated right-wall COP (with STOP, alarm, door open/close, PB..4), clickable door sensors (PA/PC),
 *   clickable threshold suitcase obstacle, and live hallway + potted plant + floor sign behind open doors.
 * - Pasillo: Architectural charcoal lobby with overhead LED, transom digital display, 3D beveled steel frame,
 *   potted plant, real exterior arrows only (PB:↑, 1-3:↑↓, 4:↓), and deep perspective cabin interior behind open doors.
 * - 2.5D depth-scaled passenger animations for boarding & alighting + expandable presentation view.
 */

import React, { useState } from 'react';
import {
  SmartLiftState,
  FloorNumber,
  FaultType,
  FLOOR_DIRECTORY,
  formatFloorName,
  SMARTLIFT_MAX_CAPACITY_KG,
} from '../../devices/SmartLiftDevice';
import { PassengerFigure } from './PassengerFigure';
import {
  User,
  DoorOpen,
  Bell,
  Eye,
  AlertTriangle,
  Maximize2,
  X,
  OctagonAlert,
  Briefcase,
  UserPlus,
  UserMinus,
} from 'lucide-react';

interface PassengerPerspectiveViewProps {
  state: SmartLiftState;
  hideHeader?: boolean;
  onSetPerspective: (mode: 'hallway' | 'cabin') => void;
  onSetViewedHallFloor: (floor: FloorNumber) => void;
  onSetAutoFollow: (enabled: boolean) => void;
  onSelectPassenger: (id: number | null) => void;
  onPressCabinButton: (floor: FloorNumber) => void;
  onPressHallCall: (floor: FloorNumber, dir: 'up' | 'down') => void;
  onPressDoorOpen: () => void;
  onPressDoorClose: () => void;
  onPressAlarm: () => void;
  onToggleEmergencyStop: () => void;
  onSetFault: (type: FaultType, active: boolean, floor?: FloorNumber) => void;
  onAddQuickPassenger: () => void;
  onUnloadOnePassenger: () => void;
}

const CABIN_BUTTON_FLOORS: FloorNumber[] = [4, 3, 2, 1, 0];

/** Architectural potted ficus plant for hallway interiors & behind open cabin doors */
const LobbyPlantSvg: React.FC<{ scale?: number }> = ({ scale = 1 }) => (
  <svg
    width={Math.round(32 * scale)}
    height={Math.round(52 * scale)}
    viewBox="0 0 36 58"
    fill="none"
    className="drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)] shrink-0"
  >
    <ellipse cx="18" cy="55" rx="11" ry="2.6" fill="rgba(0,0,0,0.28)" />
    {/* Bushy layered foliage */}
    <path d="M18 34 C9 31 5 22 9 13 C13 18 16 25 18 34Z" fill="#2d6a3e" />
    <path d="M18 34 C27 31 31 22 27 13 C23 18 20 25 18 34Z" fill="#3a824d" />
    <path d="M18 32 C12 24 12 12 18 4 C24 12 24 24 18 32Z" fill="#4b9c5e" />
    <path d="M18 34 C8 35 4 29 5 23 C11 25 15 29 18 34Z" fill="#22522f" />
    <path d="M18 34 C28 35 32 29 31 23 C25 25 21 29 18 34Z" fill="#2d6a3e" />
    <path d="M18 29 C14 23 13 17 15 10 C17 16 18 22 18 29Z" fill="#65b876" fillOpacity="0.65" />
    {/* Modern matte ceramic planter */}
    <path d="M9 36 H27 L24.5 54 H11.5 L9 36Z" fill="#475569" stroke="#1e293b" strokeWidth="1.2" />
    <rect x="7.5" y="34" width="21" height="4" rx="1.5" fill="#64748b" stroke="#334155" strokeWidth="0.9" />
  </svg>
);

/** Physical suitcase obstacle placed on the door threshold when obstacleActive = true */
const ThresholdSuitcaseSvg: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <svg
    width={compact ? 30 : 42}
    height={compact ? 24 : 34}
    viewBox="0 0 44 36"
    fill="none"
    className="drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]"
  >
    <path d="M15 9 V5 C15 3.5 16.5 2.5 18 2.5 H26 C27.5 2.5 29 3.5 29 5 V9" stroke="#334155" strokeWidth="2.8" />
    <rect x="5" y="9" width="34" height="24" rx="3.5" fill="#b45309" stroke="#451a03" strokeWidth="1.6" />
    <rect x="8" y="12" width="28" height="18" rx="2" fill="#d97706" fillOpacity="0.55" />
    <line x1="14" y1="9" x2="14" y2="33" stroke="#78350f" strokeWidth="2" />
    <line x1="30" y1="9" x2="30" y2="33" stroke="#78350f" strokeWidth="2" />
    <rect x="19" y="17" width="6" height="4" rx="1" fill="#fef3c7" stroke="#78350f" strokeWidth="0.9" />
  </svg>
);

export const PassengerPerspectiveView: React.FC<PassengerPerspectiveViewProps> = React.memo(({
  state,
  hideHeader = false,
  onSetPerspective,
  onSetViewedHallFloor,
  onSetAutoFollow,
  onSelectPassenger,
  onPressCabinButton,
  onPressHallCall,
  onPressDoorOpen,
  onPressDoorClose,
  onPressAlarm,
  onToggleEmergencyStop,
  onSetFault,
  onAddQuickPassenger,
  onUnloadOnePassenger,
}) => {
  const [expandedModal, setExpandedModal] = useState(false);

  const isCabin = state.perspective === 'cabin';
  const hallFloor = state.viewedHallFloor;
  const currentCabinFloor = Math.max(0, Math.min(4, Math.round(state.cabinPos))) as FloorNumber;
  const cabinDirInfo = FLOOR_DIRECTORY[currentCabinFloor];
  const hallDirInfo = FLOOR_DIRECTORY[hallFloor];

  const cabinAtHallFloor = Math.abs(state.cabinPos - hallFloor) <= 0.09;
  const hallDoorOpen = cabinAtHallFloor ? state.doorOpen : 0;

  const dirSymbol = state.displayDirection === 1 ? '▲' : state.displayDirection === 2 ? '▼' : '';
  const displayFloorCode = state.displayFloor === 0 ? 'PB' : `0${state.displayFloor}`;

  const upLatched = (state.hallUpMask & (1 << hallFloor)) !== 0;
  const downLatched = (state.hallDownMask & (1 << hallFloor)) !== 0;

  const passengersInside = state.passengers.filter(
    p => p.state === 'inside' || p.state === 'traveling'
  );

  // Passengers seen through the open doors from inside the cabin
  const cabinDoorwayPassengers = state.passengers.filter(p => {
    if (p.state === 'entering' && p.originFloor === currentCabinFloor) return true;
    if (p.state === 'exiting' && p.destFloor === currentCabinFloor) return true;
    if ((p.state === 'waiting' || p.state === 'walking') && p.originFloor === currentCabinFloor) return true;
    return false;
  });

  // Passengers seen in the hallway perspective (waiting, entering, exiting)
  const visibleHallPassengers = state.passengers.filter(p => {
    if ((p.state === 'walking' || p.state === 'waiting' || p.state === 'entering') && p.originFloor === hallFloor) {
      return true;
    }
    if (p.state === 'exiting' && p.destFloor === hallFloor) {
      return true;
    }
    return false;
  });

  const activePassengers = state.passengers.filter(p => p.state !== 'arrived');
  const isMoving = Math.abs(state.velocity) > 0.04;
  const lightNormal = state.powerOk && state.lightMode === 1;
  const lightEmergency = !state.powerOk || state.lightMode === 2;

  const renderViewport = (large: boolean) => (
    <div
      className={`relative overflow-hidden bg-slate-950 select-none ${
        large ? 'h-[490px] w-full rounded-b-xl' : 'flex-1 min-h-[180px] w-full'
      }`}
      style={{ perspective: '900px', containerType: 'size' }}
    >
      {/* ================================================================= */}
      {/* VIEW 1: CABINA (INTERIOR — 1-Point Perspective matching Image 1)  */}
      {/* ================================================================= */}
      <div
        className={`absolute inset-0 transition-all duration-500 ease-out ${
          isCabin
            ? 'opacity-100 scale-100 pointer-events-auto z-10'
            : 'opacity-0 scale-110 pointer-events-none z-0'
        }`}
      >
        {/* 1-Point Perspective Architectural Cabin Shell (SVG) */}
        <svg
          viewBox="0 0 360 250"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <linearGradient id="cabCeiling" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lightNormal ? '#7c828d' : '#1f2430'} />
              <stop offset="100%" stopColor={lightNormal ? '#a5acb8' : '#2d3342'} />
            </linearGradient>
            <linearGradient id="cabFloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lightNormal ? '#cfd4dc' : '#252a35'} />
              <stop offset="65%" stopColor={lightNormal ? '#dfe4ec' : '#1b1f28'} />
              <stop offset="100%" stopColor={lightNormal ? '#adb5c2' : '#11151d'} />
            </linearGradient>
            <linearGradient id="cabLeftWall" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={lightNormal ? '#8b919c' : '#1d222c'} />
              <stop offset="55%" stopColor={lightNormal ? '#b8bec8' : '#2c3240'} />
              <stop offset="100%" stopColor={lightNormal ? '#7d8490' : '#181c24'} />
            </linearGradient>
            <linearGradient id="cabRightWall" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor={lightNormal ? '#8b919c' : '#1d222c'} />
              <stop offset="55%" stopColor={lightNormal ? '#b8bec8' : '#2c3240'} />
              <stop offset="100%" stopColor={lightNormal ? '#7d8490' : '#181c24'} />
            </linearGradient>
            <linearGradient id="cabFrontWall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={lightNormal ? '#b6bcc6' : '#282f3c'} />
              <stop offset="50%" stopColor={lightNormal ? '#c6ccd6' : '#313847'} />
              <stop offset="100%" stopColor={lightNormal ? '#9ea5b1' : '#1e242f'} />
            </linearGradient>
            <linearGradient id="railMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="45%" stopColor="#64748b" />
              <stop offset="100%" stopColor="#334155" />
            </linearGradient>
            <radialGradient id="ledCone" cx="50%" cy="0%" r="85%">
              <stop
                offset="0%"
                stopColor={lightNormal ? '#ffffff' : lightEmergency ? '#f59e0b' : '#000000'}
                stopOpacity={lightNormal ? '0.45' : lightEmergency ? '0.28' : '0'}
              />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Front Wall Plane */}
          <rect x="46" y="18" width="268" height="202" fill="url(#cabFrontWall)" />

          {/* Ceiling Trapezoid */}
          <polygon points="0,0 360,0 314,18 46,18" fill="url(#cabCeiling)" stroke="#475569" strokeOpacity="0.4" />

          {/* Linear Ceiling LED Lamp (matches Image 1!) */}
          <polygon
            points="106,5 254,5 246,12 114,12"
            fill={lightNormal ? '#ffffff' : lightEmergency ? '#f59e0b' : '#334155'}
          />
          {lightNormal && (
            <polygon points="106,12 254,12 290,115 70,115" fill="url(#ledCone)" />
          )}
          {lightEmergency && !lightNormal && (
            <polygon points="106,12 254,12 290,145 70,145" fill="url(#ledCone)" />
          )}

          {/* Floor Trapezoid */}
          <polygon points="0,250 360,250 314,220 46,220" fill="url(#cabFloor)" stroke="#64748b" strokeOpacity="0.45" />
          {/* Door sill metallic strip */}
          <rect x="66" y="218" width="168" height="4" fill="#64748b" />

          {/* Left Perspective Side Wall + Vertical Panel Seams */}
          <polygon points="0,0 46,18 46,220 0,250" fill="url(#cabLeftWall)" stroke="#475569" strokeOpacity="0.5" />
          <line x1="16" y1="6" x2="16" y2="239" stroke="#334155" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="31" y1="12" x2="31" y2="229" stroke="#334155" strokeOpacity="0.35" strokeWidth="1" />
          {/* Left Double Tubular Handrails (Image 1!) */}
          <polygon points="4,154 44,159 44,163 4,160" fill="url(#railMetal)" />
          <polygon points="4,167 44,170 44,174 4,173" fill="url(#railMetal)" />
          <circle cx="5" cy="157" r="3" fill="#1e293b" />
          <circle cx="5" cy="170" r="3" fill="#1e293b" />

          {/* Right Perspective Side Wall + Vertical Panel Seams */}
          <polygon points="360,0 314,18 314,220 360,250" fill="url(#cabRightWall)" stroke="#475569" strokeOpacity="0.5" />
          <line x1="344" y1="6" x2="344" y2="239" stroke="#334155" strokeOpacity="0.35" strokeWidth="1" />
          <line x1="329" y1="12" x2="329" y2="229" stroke="#334155" strokeOpacity="0.35" strokeWidth="1" />
          {/* Right Double Tubular Handrails (Image 1!) */}
          <polygon points="356,154 316,159 316,163 356,160" fill="url(#railMetal)" />
          <polygon points="356,167 316,170 316,174 356,173" fill="url(#railMetal)" />
          <circle cx="355" cy="157" r="3" fill="#1e293b" />
          <circle cx="355" cy="170" r="3" fill="#1e293b" />

          {/* Front Doorway Outer Frame Bevel */}
          <rect
            x="64"
            y="26"
            width="172"
            height="194"
            fill="none"
            stroke={lightNormal ? '#64748b' : '#334155'}
            strokeWidth="2.5"
          />
        </svg>

        {/* Subtle motion lines / emergency strobe */}
        {isMoving && (
          <div className="absolute inset-0 pointer-events-none border-2 border-cyan-400/20 animate-pulse z-20" />
        )}
        {state.alarmActive && (
          <div className="absolute top-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-rose-600/90 text-white text-[9px] font-mono font-black tracking-wider animate-pulse z-30 shadow-[0_0_14px_rgba(244,63,94,0.95)]">
            ALARMA ACTIVA
          </div>
        )}

        {/* DOOR OPENING VIEWPORT (Left-center 18%..65% matching Image 1 proportions!) */}
        <div
          className="absolute overflow-hidden border-x-2 border-t-2 border-slate-500/80 shadow-inner bg-slate-900"
          style={{
            left: '18.2%',
            width: '46.8%',
            top: '11.2%',
            bottom: '12.2%',
          }}
        >
          {/* BACKGROUND BEHIND OPEN CABIN DOORS: REAL HALLWAY + POTTED PLANT + FLOOR SIGN + PASSENGERS */}
          <div
            className="absolute inset-0 flex flex-col justify-between overflow-hidden"
            style={{
              background: state.powerOk
                ? `radial-gradient(ellipse at 50% 12%, #f1f5f9 0%, ${cabinDirInfo.wallTint} 55%, #373a42 100%)`
                : 'linear-gradient(180deg, #18181b 0%, #09090b 100%)',
            }}
          >
            {/* Hallway Ceiling Light */}
            <div
              className={`mx-auto w-16 h-1.5 rounded-b-full ${
                state.powerOk
                  ? 'bg-white shadow-[0_3px_14px_rgba(255,255,255,0.95)]'
                  : 'bg-slate-700 opacity-30'
              }`}
            />

            {/* Floor Directory Sign on Opposite Hallway Wall */}
            <div className="mx-auto mt-1 px-2 py-1 rounded bg-slate-900/80 border border-slate-400/50 text-center shadow-md backdrop-blur-[1px]">
              <div className="font-mono text-xs font-black text-emerald-400 leading-none">
                {cabinDirInfo.code}
              </div>
              <div className="text-[7.5px] font-sans font-bold tracking-wider uppercase text-slate-200 mt-0.5">
                {cabinDirInfo.area}
              </div>
            </div>

            {/* Hallway Potted Plant + 2.5D Depth-Scaled Boarding/Alighting Passengers */}
            <div className="relative flex-1 flex items-end justify-between px-2 pb-4">
              {/* Potted plant on hallway floor */}
              <div className="z-10">
                <LobbyPlantSvg scale={large ? 1.15 : 0.72} />
              </div>

              {/* Depth-scaled passengers entering (small -> large) or exiting (large -> small) */}
              <div className="absolute inset-x-0 bottom-3 flex items-end justify-center gap-1 z-20 pointer-events-auto">
                {cabinDoorwayPassengers.slice(0, 4).map(p => {
                  const depthScale =
                    p.state === 'entering'
                      ? 0.65 + p.progress * 0.42
                      : p.state === 'exiting'
                      ? 1.05 - p.progress * 0.42
                      : 0.72;
                  const yShift =
                    p.state === 'entering'
                      ? p.progress * 10
                      : p.state === 'exiting'
                      ? (1 - p.progress) * 10
                      : 0;
                  return (
                    <div
                      key={p.id}
                      style={{
                        transform: `translateY(${yShift}px) scale(${depthScale.toFixed(2)})`,
                        transformOrigin: 'bottom center',
                      }}
                      className="transition-transform duration-75"
                    >
                      <PassengerFigure
                        passenger={p}
                        size={large ? 'lg' : 'md'}
                        facing={p.state === 'exiting' ? 'left' : 'front'}
                        isFollowed={state.followedPassengerId === p.id}
                        onClick={() => onSelectPassenger(p.id)}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Subtle doorway wall trim on right */}
              <div className="w-2 h-full" />
            </div>

            {/* Hallway Baseboard & Bright Floor */}
            <div className="h-4 border-t border-white/40 bg-gradient-to-b from-slate-300 to-slate-400 dark:from-slate-400 dark:to-slate-500 shrink-0" />
          </div>

          {/* LEFT BRUSHED STAINLESS STEEL DOOR LEAF */}
          <div
            style={{ transform: `translateX(-${state.doorOpen * 95}%)` }}
            className="absolute inset-y-0 left-0 w-1/2 border-r border-slate-600/80 z-20 shadow-md"
          >
            <div
              className="w-full h-full"
              style={{
                background: lightNormal
                  ? 'linear-gradient(155deg, #c8cdd5 0%, #f8fafc 34%, #d5dbe3 58%, #9aa2b0 88%, #cfd5de 100%)'
                  : lightEmergency
                  ? 'linear-gradient(155deg, #524538 0%, #785d3c 38%, #473a2c 70%, #2a241f 100%)'
                  : 'linear-gradient(155deg, #272d38 0%, #3b4252 40%, #1f242e 100%)',
              }}
            />
          </div>

          {/* RIGHT BRUSHED STAINLESS STEEL DOOR LEAF */}
          <div
            style={{ transform: `translateX(${state.doorOpen * 95}%)` }}
            className="absolute inset-y-0 right-0 w-1/2 border-l border-slate-600/80 z-20 shadow-md"
          >
            <div
              className="w-full h-full"
              style={{
                background: lightNormal
                  ? 'linear-gradient(205deg, #c8cdd5 0%, #f8fafc 34%, #d5dbe3 58%, #9aa2b0 88%, #cfd5de 100%)'
                  : lightEmergency
                  ? 'linear-gradient(205deg, #524538 0%, #785d3c 38%, #473a2c 70%, #2a241f 100%)'
                  : 'linear-gradient(205deg, #272d38 0%, #3b4252 40%, #1f242e 100%)',
              }}
            />
          </div>

          {/* Ambient Occlusion & 3D Depth Frame Shadow on Doorway */}
          <div
            className="absolute inset-0 z-25 pointer-events-none"
            style={{
              boxShadow: 'inset 0 8px 14px rgba(0,0,0,0.28), inset 6px 0 10px rgba(0,0,0,0.18), inset -6px 0 10px rgba(0,0,0,0.18)',
            }}
          />

          {/* INTERACTIVE THRESHOLD OBSTACLE (SUITCASE + RED PHOTOCELL BEAM) */}
          <button
            type="button"
            onClick={() => onSetFault('obstacle', !state.faults.obstacleActive)}
            title={
              state.faults.obstacleActive
                ? 'Quitar maleta / obstáculo de la puerta (Puerto 16h bit 2)'
                : 'Clic en el umbral para colocar un obstáculo (maleta) bloqueando la puerta'
            }
            className="absolute bottom-0 inset-x-0 h-8 z-30 flex items-end justify-center pb-0.5 group cursor-pointer"
          >
            {state.obstacleSensor && (
              <div className="absolute bottom-3 inset-x-0 h-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,1)] animate-pulse" />
            )}
            {state.faults.obstacleActive ? (
              <div className="relative z-10">
                <ThresholdSuitcaseSvg compact={!large} />
              </div>
            ) : (
              <span className="opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 rounded bg-black/70 text-[8px] font-mono text-amber-300 border border-amber-400/40 flex items-center gap-1">
                <Briefcase className="w-2.5 h-2.5" />
                Poner obstáculo
              </span>
            )}
          </button>
        </div>

        {/* EMBEDDED BRUSHED-STEEL 3D CAR OPERATING PANEL (COP) ON RIGHT FRONT WALL (Container-scaled for ALL computers & DPI) */}
        <div
          className="absolute z-30 rounded-md border-2 border-slate-400/90 shadow-[inset_0_1px_2px_rgba(255,255,255,0.85),2px_5px_12px_rgba(0,0,0,0.45)] flex flex-col items-center overflow-hidden"
          style={{
            left: large ? '68%' : '67.5%',
            width: large ? '18.5%' : '19.5%',
            top: '48%',
            transform: 'translateY(-50%)',
            maxHeight: '84%',
            padding: large ? '9px 8px' : 'clamp(3px, 2.2cqh, 7px) clamp(3px, 1.5cqw, 6px)',
            gap: large ? '8px' : 'clamp(3px, 2cqh, 7px)',
            background: 'linear-gradient(165deg, #f1f5f9 0%, #cbd5e1 48%, #94a3b8 100%)',
          }}
        >
          {/* Black Digital Floor LED Display (Port 22h) */}
          <div className="w-full bg-[#070b10] border border-slate-600 rounded py-0.5 px-1 flex flex-col items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] shrink-0">
            <div className="flex items-center justify-center gap-1 leading-none">
              {state.powerOk && dirSymbol && (
                <span className="text-[clamp(7px,3.6cqh,11px)] text-emerald-400 font-bold">{dirSymbol}</span>
              )}
              <span
                className={`font-mono ${large ? 'text-lg' : 'text-[clamp(10px,6cqh,16px)]'} font-black leading-none ${
                  !state.powerOk
                    ? 'text-slate-700'
                    : state.displayFault || state.displayOverload
                      ? 'text-rose-400 animate-pulse'
                      : 'text-emerald-400 drop-shadow-[0_0_7px_rgba(52,211,153,0.95)]'
                }`}
              >
                {!state.powerOk ? '--' : displayFloorCode}
              </span>
            </div>
            {(state.displayOverload || state.displayFault) && state.powerOk && (
              <span className="text-[6.5px] font-mono font-bold text-rose-400 uppercase leading-none mt-0.5">
                {state.displayOverload ? 'SOBRECARGA' : 'FALLA'}
              </span>
            )}
          </div>

          {/* 2-Column 3D Embossed Metallic Round Floor Buttons (P4, P3, P2, P1, PB -> Port 10h) */}
          <div
            className={`grid grid-cols-2 place-items-center shrink-0 ${
              large ? 'gap-2' : 'gap-x-[clamp(3px,1.5cqw,8px)] gap-y-[clamp(2px,1.5cqh,6px)]'
            }`}
          >
            {CABIN_BUTTON_FLOORS.map(floor => {
              const isSelected = (state.cabinButtonsMask & (1 << floor)) !== 0;
              const isHere = currentCabinFloor === floor;
              return (
                <button
                  key={floor}
                  type="button"
                  onClick={() => onPressCabinButton(floor)}
                  title={`Ir a ${formatFloorName(floor)} (Puerto 10h bit ${floor})`}
                  className={`${
                    large
                      ? 'w-8 h-8 text-[11px] border-2'
                      : 'w-[clamp(16px,10.2cqh,26px)] h-[clamp(16px,10.2cqh,26px)] text-[clamp(7px,3.9cqh,10px)] border-[1.5px]'
                  } rounded-full font-mono font-black flex items-center justify-center leading-none transition-all active:scale-90 ${
                    floor === 0 ? 'col-span-2 mx-auto' : ''
                  } ${
                    isSelected
                      ? 'bg-emerald-400 text-slate-950 border-emerald-100 shadow-[0_0_8px_rgba(52,211,153,0.95),inset_0_1px_2px_rgba(255,255,255,0.9)]'
                      : isHere
                        ? 'bg-gradient-to-b from-white to-slate-300 text-slate-900 border-emerald-500 shadow-[0_1px_3px_rgba(0,0,0,0.35)]'
                        : 'bg-gradient-to-b from-white via-slate-200 to-slate-400 text-slate-900 border-slate-500 shadow-[0_1px_3px_rgba(0,0,0,0.35)] hover:from-white'
                  }`}
                >
                  {formatFloorName(floor)}
                </button>
              );
            })}
          </div>

          {/* Service Controls positioned right beneath PB inside the stainless-steel plate */}
          <div className="w-full grid grid-cols-2 gap-[clamp(2px,0.9cqh,4px)] pt-[clamp(2px,1.2cqh,5px)] border-t border-slate-500/35 shrink-0">
            <button
              type="button"
              onClick={onPressDoorOpen}
              aria-label="Abrir puertas de cabina"
              title="Abrir puertas (Puerto 1Ah bit 0)"
              className={`${
                large ? 'h-6 text-[9px]' : 'h-[clamp(12px,6.8cqh,20px)] text-[clamp(6.5px,3.2cqh,9px)]'
              } rounded border font-black leading-none flex items-center justify-center transition-all active:scale-90 shadow-sm ${
                state.doorOpenButtonTimer > 0
                  ? 'bg-cyan-400 text-slate-950 border-cyan-100'
                  : 'bg-gradient-to-b from-white to-slate-300 hover:from-white text-slate-900 border-slate-500'
              }`}
            >
              ◄►
            </button>
            <button
              type="button"
              onClick={onPressDoorClose}
              aria-label="Cerrar puertas de cabina"
              title="Cerrar puertas (Puerto 1Ah bit 1)"
              className={`${
                large ? 'h-6 text-[9px]' : 'h-[clamp(12px,6.8cqh,20px)] text-[clamp(6.5px,3.2cqh,9px)]'
              } rounded border font-black leading-none flex items-center justify-center transition-all active:scale-90 shadow-sm ${
                state.doorCloseButtonTimer > 0
                  ? 'bg-cyan-400 text-slate-950 border-cyan-100'
                  : 'bg-gradient-to-b from-white to-slate-300 hover:from-white text-slate-900 border-slate-500'
              }`}
            >
              ►◄
            </button>
            <button
              type="button"
              onClick={onPressAlarm}
              aria-label="Alarma interior de cabina"
              title="Alarma interior (Puerto 17h bit 3)"
              className={`${
                large ? 'h-6' : 'h-[clamp(12px,6.8cqh,20px)]'
              } rounded border flex items-center justify-center transition-all active:scale-90 shadow-sm ${
                state.cabinAlarmButton || state.alarmActive
                  ? 'bg-amber-400 text-slate-950 border-amber-100 animate-pulse'
                  : 'bg-amber-500/90 hover:bg-amber-400 text-slate-950 border-amber-800'
              }`}
            >
              <Bell className={large ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
            </button>
            <button
              type="button"
              onClick={onToggleEmergencyStop}
              aria-label="Parada de emergencia STOP en cabina"
              title="Parada de emergencia STOP en cabina (Puerto 17h bit 0)"
              className={`${
                large ? 'h-6' : 'h-[clamp(12px,6.8cqh,20px)]'
              } rounded border flex items-center justify-center transition-all active:scale-90 shadow-sm ${
                state.faults.emergencyStop
                  ? 'bg-rose-600 text-white border-rose-200 shadow-[0_0_8px_rgba(244,63,94,1)] animate-pulse'
                  : 'bg-rose-600/90 hover:bg-rose-500 text-white border-rose-900'
              }`}
            >
              <OctagonAlert className={large ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5'} />
            </button>
          </div>
        </div>

        {/* Bottom Cabin HUD: Weight + One-Click + Subir / - Bajar persona for natural overload testing */}
        <div className="absolute bottom-1.5 left-2 right-2 z-30 flex items-center justify-between gap-1 text-[9px] font-mono pointer-events-none">
          <div
            className={`px-1.5 py-0.5 rounded flex items-center gap-1 shadow ${
              state.overloadSensor
                ? 'bg-rose-600 text-white font-bold animate-pulse'
                : 'bg-slate-900/80 text-slate-100'
            }`}
          >
            {state.overloadSensor && <AlertTriangle className="w-3 h-3" />}
            <span>
              {state.totalWeightKg}/{SMARTLIFT_MAX_CAPACITY_KG} kg ({passengersInside.length} pers.)
            </span>
          </div>

          <div className="flex items-center gap-1 pointer-events-auto">
            <button
              type="button"
              onClick={onAddQuickPassenger}
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-sans font-bold text-[9px] shadow transition-colors"
              title="Subir 1 persona más en este piso (haz varios clics para llegar al umbral >450 kg y probar sobrecarga)"
            >
              <UserPlus className="w-2.5 h-2.5" />
              <span>+ Persona</span>
            </button>

            {passengersInside.length > 0 && (
              <button
                type="button"
                onClick={onUnloadOnePassenger}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-sans font-bold text-[9px] shadow transition-colors ${
                  state.overloadSensor
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-800/85 hover:bg-slate-700 text-slate-200 border border-slate-600'
                }`}
                title="Hacer bajar 1 pasajero de la cabina"
              >
                <UserMinus className="w-2.5 h-2.5" />
                <span>-1</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* VIEW 2: PASILLO (EXTERIOR — Architectural Lobby matching Image 2) */}
      {/* ================================================================= */}
      <div
        className={`absolute inset-0 transition-all duration-500 ease-out flex flex-col ${
          !isCabin
            ? 'opacity-100 scale-100 pointer-events-auto z-10'
            : 'opacity-0 scale-90 pointer-events-none z-0'
        }`}
      >
        {/* Floor Selector Top Overlay */}
        <div className="px-2 py-1 flex items-center justify-between bg-slate-950/65 backdrop-blur-sm border-b border-white/10 z-30 shrink-0">
          <span className="text-[10px] font-mono font-bold text-slate-100 truncate">
            {hallDirInfo.code} · {hallDirInfo.area}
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
                    : 'bg-slate-800/85 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {formatFloorName(f)}
              </button>
            ))}
          </div>
        </div>

        {/* Architectural Lobby Viewport (Image 2!) */}
        <div className="relative flex-1 overflow-hidden">
          {/* SVG Architectural Wall, Ceiling LED Light Cone, Baseboard & Reflective Floor */}
          <svg
            viewBox="0 0 360 225"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <defs>
              <linearGradient id="hallWall" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={state.powerOk ? '#575a64' : '#1b1d23'} />
                <stop offset="100%" stopColor={state.powerOk ? '#43464f' : '#121418'} />
              </linearGradient>
              <linearGradient id="hallFloor" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={state.powerOk ? '#d8dde5' : '#262a33'} />
                <stop offset="50%" stopColor={state.powerOk ? '#eceff4' : '#1b1f27'} />
                <stop offset="100%" stopColor={state.powerOk ? '#cbd2dc' : '#11141a'} />
              </linearGradient>
              <radialGradient id="hallLightCone" cx="50%" cy="0%" r="85%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity={state.powerOk ? '0.45' : '0'} />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="frameBevelL" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#f1f5f9" />
                <stop offset="55%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
              <linearGradient id="frameBevelR" x1="1" y1="0" x2="0" y2="0">
                <stop offset="0%" stopColor="#f1f5f9" />
                <stop offset="55%" stopColor="#94a3b8" />
                <stop offset="100%" stopColor="#475569" />
              </linearGradient>
            </defs>

            {/* Ceiling band */}
            <rect x="0" y="0" width="360" height="22" fill={state.powerOk ? '#7e838e' : '#181a20'} />
            {/* Matte Charcoal Wall */}
            <rect x="0" y="22" width="360" height="162" fill="url(#hallWall)" />
            {/* Overhead Recessed White LED Fixture */}
            <polygon
              points="108,4 252,4 244,14 116,14"
              fill={state.powerOk ? '#ffffff' : '#334155'}
            />
            {state.powerOk && <polygon points="108,14 252,14 300,140 60,140" fill="url(#hallLightCone)" />}

            {/* Crisp Light Baseboard */}
            <rect x="0" y="180" width="360" height="5" fill={state.powerOk ? '#d1d5db' : '#2d323e'} />
            {/* Bright Reflective Lobby Floor */}
            <rect x="0" y="185" width="360" height="40" fill="url(#hallFloor)" />

            {/* 3D Beveled Stainless Elevator Door Frame (Image 2!) */}
            <polygon points="102,48 258,48 246,59 114,59" fill={state.powerOk ? '#cbd5e1' : '#334155'} />
            <polygon points="102,48 114,59 114,185 102,185" fill="url(#frameBevelL)" />
            <polygon points="258,48 246,59 246,185 258,185" fill="url(#frameBevelR)" />
          </svg>

          {/* HORIZONTAL DIGITAL TRANSOM DISPLAY CENTERED ABOVE DOOR FRAME (Image 2!) */}
          <div
            className="absolute left-1/2 -translate-x-1/2 z-20 px-2.5 py-0.5 rounded bg-gradient-to-b from-slate-200 to-slate-400 border border-slate-500 shadow-md"
            style={{ top: '11.5%' }}
          >
            <div className="bg-[#090d12] px-2 py-0.5 rounded-sm flex items-center gap-1.5 border border-slate-700">
              {state.powerOk && dirSymbol && (
                <span className="text-[10px] text-emerald-400 font-bold leading-none">{dirSymbol}</span>
              )}
              <span
                className={`font-mono text-xs font-black leading-none ${
                  !state.powerOk
                    ? 'text-slate-700'
                    : state.displayFault || state.displayOverload
                    ? 'text-rose-400 animate-pulse'
                    : 'text-emerald-400 drop-shadow-[0_0_6px_rgba(52,211,153,0.9)]'
                }`}
              >
                {state.powerOk ? displayFloorCode : '--'}
              </span>
            </div>
          </div>

          {/* LEFT SIDE OF LOBBY: Potted Ficus Plant */}
          <div className="absolute left-3 bottom-4 z-10 pointer-events-none">
            <LobbyPlantSvg scale={large ? 1.45 : 0.92} />
          </div>

          {/* ELEVATOR OPENING + DEEP PERSPECTIVE CABIN INTERIOR + SYNCHRONIZED DOORS */}
          <div
            className="absolute overflow-hidden bg-slate-950 shadow-inner"
            style={{
              left: '31.7%',
              width: '36.6%',
              top: '26.2%',
              bottom: '17.8%',
            }}
          >
            {/* DEEP 1-POINT PERSPECTIVE CABIN INTERIOR VISIBLE WHEN DOORS OPEN (Image 2!) */}
            {cabinAtHallFloor ? (
              <div className="absolute inset-0 overflow-hidden">
                <svg viewBox="0 0 140 130" preserveAspectRatio="none" className="w-full h-full">
                  <defs>
                    <linearGradient id="inBack" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={lightNormal ? '#d4d9e2' : lightEmergency ? '#784e23' : '#1e2430'} />
                      <stop offset="100%" stopColor={lightNormal ? '#98a1af' : lightEmergency ? '#422911' : '#11151d'} />
                    </linearGradient>
                    <linearGradient id="inSide" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor={lightNormal ? '#7d8594' : '#191f2a'} />
                      <stop offset="100%" stopColor={lightNormal ? '#b6becb' : '#2a3140'} />
                    </linearGradient>
                  </defs>
                  {/* Ceiling */}
                  <polygon points="0,0 140,0 116,18 24,18" fill={lightNormal ? '#64748b' : '#1e2430'} />
                  {/* Interior Ceiling LED Lamp */}
                  <polygon
                    points="42,6 98,6 94,13 46,13"
                    fill={lightNormal ? '#ffffff' : lightEmergency ? '#f59e0b' : '#334155'}
                  />
                  {/* Rear Wall */}
                  <rect x="24" y="18" width="92" height="90" fill="url(#inBack)" />
                  <line x1="54" y1="18" x2="54" y2="108" stroke="#475569" strokeOpacity="0.35" />
                  <line x1="86" y1="18" x2="86" y2="108" stroke="#475569" strokeOpacity="0.35" />
                  {/* Left & Right Perspective Interior Walls */}
                  <polygon points="0,0 24,18 24,108 0,130" fill="url(#inSide)" />
                  <polygon points="140,0 116,18 116,108 140,130" fill="url(#inSide)" />
                  {/* Upper Side Ventilation Grilles (Image 2!) */}
                  <line x1="4" y1="12" x2="20" y2="23" stroke={state.fanActive ? '#38bdf8' : '#1e293b'} strokeWidth="1.6" />
                  <line x1="4" y1="16" x2="20" y2="27" stroke={state.fanActive ? '#38bdf8' : '#1e293b'} strokeWidth="1.6" />
                  <line x1="136" y1="12" x2="120" y2="23" stroke={state.fanActive ? '#38bdf8' : '#1e293b'} strokeWidth="1.6" />
                  <line x1="136" y1="16" x2="120" y2="27" stroke={state.fanActive ? '#38bdf8' : '#1e293b'} strokeWidth="1.6" />
                  {/* Wrap-Around U-Shaped Steel Handrail (Image 2!) */}
                  <polygon points="2,74 24,70 116,70 138,74 138,80 116,75 24,75 2,80" fill="#cbd5e1" stroke="#475569" strokeWidth="0.8" />
                  {/* Interior Cabin Floor */}
                  <polygon points="0,130 140,130 116,108 24,108" fill={lightNormal ? '#64748b' : '#161b24'} />
                </svg>

                {/* Passengers physically inside the cabin visible through open doors */}
                <div className={`absolute inset-x-0 bottom-2 flex items-end justify-center ${passengersInside.length > 4 ? '-space-x-3.5' : '-space-x-2'} pointer-events-auto`}>
                  {passengersInside.slice(0, 7).map(p => (
                    <div key={p.id} style={{ transform: 'scale(0.76)', transformOrigin: 'bottom center' }}>
                      <PassengerFigure
                        passenger={p}
                        size={large ? 'lg' : 'md'}
                        facing="front"
                        isFollowed={state.followedPassengerId === p.id}
                        onClick={() => onSelectPassenger(p.id)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="absolute inset-0 bg-slate-950" />
            )}

            {/* LEFT EXTERIOR METALLIC DOOR */}
            <div
              style={{ transform: `translateX(-${hallDoorOpen * 95}%)` }}
              className="absolute inset-y-0 left-0 w-1/2 border-r border-slate-700 z-20"
            >
              <div
                className="w-full h-full"
                style={{
                  background: state.powerOk
                    ? 'linear-gradient(155deg, #94a3b8 0%, #e2e8f0 38%, #94a3b8 75%, #64748b 100%)'
                    : 'linear-gradient(155deg, #272d38 0%, #3b4252 45%, #1e242e 100%)',
                }}
              />
            </div>

            {/* RIGHT EXTERIOR METALLIC DOOR */}
            <div
              style={{ transform: `translateX(${hallDoorOpen * 95}%)` }}
              className="absolute inset-y-0 right-0 w-1/2 border-l border-slate-700 z-20"
            >
              <div
                className="w-full h-full"
                style={{
                  background: state.powerOk
                    ? 'linear-gradient(205deg, #94a3b8 0%, #e2e8f0 38%, #94a3b8 75%, #64748b 100%)'
                    : 'linear-gradient(205deg, #272d38 0%, #3b4252 45%, #1e242e 100%)',
                }}
              />
            </div>

            {/* CLICKABLE THRESHOLD OBSTACLE IN HALLWAY */}
            {cabinAtHallFloor && (
              <button
                type="button"
                onClick={() => onSetFault('obstacle', !state.faults.obstacleActive)}
                title={
                  state.faults.obstacleActive
                    ? 'Quitar maleta / obstáculo'
                    : 'Clic en el umbral para colocar un obstáculo (maleta)'
                }
                className="absolute bottom-0 inset-x-0 h-7 z-30 flex items-end justify-center pb-0.5 group cursor-pointer"
              >
                {state.obstacleSensor && (
                  <div className="absolute bottom-2.5 inset-x-0 h-[2px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,1)] animate-pulse" />
                )}
                {state.faults.obstacleActive ? (
                  <ThresholdSuitcaseSvg compact={!large} />
                ) : (
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity px-1.5 py-0.5 rounded bg-black/75 text-[7.5px] font-mono text-amber-300 border border-amber-400/40">
                    + Obstáculo
                  </span>
                )}
              </button>
            )}
          </div>

          {/* RIGHT WALL: METALLIC HALL CALL PLATE (ONLY ↑ on PB, ↑↓ on 1-3, ONLY ↓ on 4 — Image 2!) */}
          <div
            className="absolute z-20 bg-gradient-to-b from-slate-200 to-slate-400 border-2 border-slate-500 rounded px-1.5 py-2 shadow-lg flex flex-col items-center gap-1.5"
            style={{
              right: large ? '14%' : '10%',
              top: '50%',
              transform: 'translateY(-45%)',
            }}
            title={`Panel exterior real — ${formatFloorName(hallFloor)} (sin botones de destino ni puertas)`}
          >
            {hallFloor < 4 && (
              <button
                type="button"
                onClick={() => onPressHallCall(hallFloor, 'up')}
                className={`${
                  large ? 'w-7 h-7 text-xs' : 'w-6 h-6 text-[10px]'
                } rounded-full border-2 flex items-center justify-center font-black transition-all active:scale-90 ${
                  upLatched
                    ? 'bg-emerald-400 text-slate-950 border-emerald-100 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                    : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                }`}
                title={`Llamar subida ↑ desde ${formatFloorName(hallFloor)} (Puerto 11h bit ${hallFloor})`}
              >
                ▲
              </button>
            )}
            {hallFloor > 0 && (
              <button
                type="button"
                onClick={() => onPressHallCall(hallFloor, 'down')}
                className={`${
                  large ? 'w-7 h-7 text-xs' : 'w-6 h-6 text-[10px]'
                } rounded-full border-2 flex items-center justify-center font-black transition-all active:scale-90 ${
                  downLatched
                    ? 'bg-cyan-400 text-slate-950 border-cyan-100 shadow-[0_0_10px_rgba(34,211,238,0.95)]'
                    : 'bg-slate-800 text-slate-200 border-slate-600 hover:bg-slate-700'
                }`}
                title={`Llamar bajada ↓ desde ${formatFloorName(hallFloor)} (Puerto 12h bit ${hallFloor})`}
              >
                ▼
              </button>
            )}
          </div>

          {/* 2.5D DEPTH-SCALED HALLWAY PASSENGERS (Foreground -> Entering shrinks -> Exiting grows) */}
          <div className="absolute inset-x-0 bottom-2 z-30 flex items-end justify-center pointer-events-none">
            {visibleHallPassengers.slice(0, 4).map((p, idx) => {
              const depthScale =
                p.state === 'entering'
                  ? 1.0 - p.progress * 0.28
                  : p.state === 'exiting'
                  ? 0.72 + p.progress * 0.28
                  : 1.0;
              const shiftY =
                p.state === 'entering'
                  ? -p.progress * 26
                  : p.state === 'exiting'
                  ? -(1 - p.progress) * 26
                  : 0;
              const shiftX =
                p.state === 'entering' || p.state === 'exiting'
                  ? (idx - 0.5) * 10
                  : -48 + idx * 24;
              return (
                <div
                  key={p.id}
                  style={{
                    transform: `translate(${shiftX}px, ${shiftY}px) scale(${depthScale.toFixed(2)})`,
                    transformOrigin: 'bottom center',
                  }}
                  className="pointer-events-auto transition-transform duration-75"
                >
                  <PassengerFigure
                    passenger={p}
                    size={large ? 'lg' : 'md'}
                    facing={p.state === 'exiting' ? 'front' : 'right'}
                    isFollowed={state.followedPassengerId === p.id}
                    onClick={() => onSelectPassenger(p.id)}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div
        className={
          hideHeader
            ? 'overflow-hidden flex flex-col flex-1 h-full min-h-0'
            : 'bg-white dark:bg-[#0b1322] border border-slate-300 dark:border-cyan-500/30 rounded-xl shadow-lg overflow-hidden flex flex-col flex-1 h-full min-h-0'
        }
      >
        {/* Header */}
        {!hideHeader && (
          <div className="px-2.5 py-1.5 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <User className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                Perspectiva del pasajero
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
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
                  className="text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1 py-0.5 text-slate-800 dark:text-slate-200 max-w-[78px]"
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

              <button
                type="button"
                onClick={() => setExpandedModal(true)}
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title="Ampliar vista de Pasillo / Cabina para exposición"
              >
                <Maximize2 className="w-3.5 h-3.5 text-cyan-500" />
              </button>
            </div>
          </div>
        )}

        {/* Tabs: Pasillo | Cabina */}
        <div className="grid grid-cols-2 bg-slate-200/70 dark:bg-[#09101d] border-b border-slate-300 dark:border-cyan-500/20 p-0.5 gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onSetPerspective('hallway')}
            className={`flex items-center justify-center gap-1.5 py-0.5 rounded-md text-[11.5px] font-bold transition-colors ${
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
            className={`flex items-center justify-center gap-1.5 py-0.5 rounded-md text-[11.5px] font-bold transition-colors ${
              isCabin
                ? 'bg-cyan-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-800/60'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Cabina</span>
          </button>
        </div>

        {renderViewport(false)}
      </div>

      {/* EXPANDED PRESENTATION MODAL (Same synchronized 8086 device, larger viewport) */}
      {expandedModal && (
        <div
          onClick={() => setExpandedModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Perspectiva ampliada del pasajero"
            onClick={e => e.stopPropagation()}
            className="w-full max-w-[720px] bg-white dark:bg-[#0b1322] border-2 border-cyan-500/40 rounded-xl shadow-2xl overflow-hidden"
          >
            <div className="px-3.5 py-2 bg-slate-100 dark:bg-[#0e1a2e] border-b border-slate-200 dark:border-cyan-500/25 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-cyan-500" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Perspectiva del pasajero — Vista ampliada (sincronizada con Intel 8086)
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetPerspective('hallway')}
                  className={`px-2.5 py-1 rounded text-xs font-bold ${
                    !isCabin ? 'bg-cyan-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Pasillo
                </button>
                <button
                  type="button"
                  onClick={() => onSetPerspective('cabin')}
                  className={`px-2.5 py-1 rounded text-xs font-bold ${
                    isCabin ? 'bg-cyan-600 text-white' : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  Cabina
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedModal(false)}
                  aria-label="Cerrar vista ampliada de perspectiva"
                  className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-500 hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {renderViewport(true)}
          </div>
        </div>
      )}
    </>
  );
});

PassengerPerspectiveView.displayName = 'PassengerPerspectiveView';
