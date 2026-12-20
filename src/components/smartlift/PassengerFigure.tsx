/**
 * 8086 Studio - SmartLift 8086
 * Semirealistic SVG Passenger Figure (No emojis)
 */

import React from 'react';
import { Passenger, formatFloorName } from '../../devices/SmartLiftDevice';

interface PassengerFigureProps {
  passenger: Passenger;
  size?: 'sm' | 'md' | 'lg';
  facing?: 'right' | 'left' | 'front';
  isFollowed?: boolean;
  onClick?: () => void;
}

export const PassengerFigure: React.FC<PassengerFigureProps> = ({
  passenger,
  size = 'sm',
  facing = 'right',
  isFollowed = false,
  onClick,
}) => {
  const dims =
    size === 'lg'
      ? { w: 46, h: 108 }
      : size === 'md'
      ? { w: 30, h: 68 }
      : { w: 22, h: 52 };

  const isWalking =
    passenger.state === 'walking' ||
    passenger.state === 'entering' ||
    passenger.state === 'exiting';

  const flip = facing === 'left' ? 'scale(-1, 1)' : undefined;

  return (
    <div
      onClick={onClick}
      title={`${passenger.name} (${passenger.weight} kg) · ${formatFloorName(passenger.originFloor)} → ${formatFloorName(passenger.destFloor)} [${passenger.state}]`}
      className={`relative inline-flex flex-col items-center select-none ${
        onClick ? 'cursor-pointer' : ''
      } ${isWalking ? 'animate-pulse' : ''}`}
    >
      {isFollowed && (
        <span className="mb-0.5 px-1 py-0 rounded bg-cyan-500 text-[8px] font-bold text-slate-950 leading-tight shadow">
          {passenger.name.slice(0, 6)}
        </span>
      )}
      <svg
        width={dims.w}
        height={dims.h}
        viewBox="0 0 36 84"
        fill="none"
        style={{ transform: flip }}
        className="drop-shadow-[0_2px_3px_rgba(0,0,0,0.45)]"
      >
        {/* Ground contact shadow */}
        <ellipse cx="18" cy="81" rx="9" ry="2.5" fill="rgba(0,0,0,0.35)" />

        {/* Optional backpack behind torso */}
        {passenger.accessory === 'backpack' && (
          <rect x="6" y="27" width="8" height="19" rx="3" fill="#475569" stroke="#1e293b" strokeWidth="1" />
        )}

        {/* Legs / Trousers */}
        <path
          d={isWalking ? 'M14 50 L10 77 L15 77 L18 54' : 'M13 50 L12 77 L17 77 L18 53'}
          fill={passenger.pantsColor}
        />
        <path
          d={isWalking ? 'M19 50 L25 77 L20 77 L18 54' : 'M18 50 L19 77 L24 77 L23 50'}
          fill={passenger.pantsColor}
        />

        {/* Shoes */}
        <ellipse cx={isWalking ? 12.5 : 14.5} cy="78.5" rx="3.5" ry="1.8" fill="#0f172a" />
        <ellipse cx={isWalking ? 22.5 : 21.5} cy="78.5" rx="3.5" ry="1.8" fill="#0f172a" />

        {/* Torso / Shirt / Jacket */}
        <path
          d="M11 26 C11 23 14 22 18 22 C22 22 25 23 25 26 L24 51 L12 51 Z"
          fill={passenger.shirtColor}
        />
        {/* Subtle shading highlight on torso */}
        <path
          d="M12 26 C12 24 14 23 17 23 L17 50 L12.5 50 Z"
          fill="rgba(255,255,255,0.16)"
        />
        {/* Collar */}
        <path d="M15 22 L18 26 L21 22" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" />

        {/* Arms */}
        <path
          d="M11 26 L8 44 L11 45 L13 30"
          fill={passenger.shirtColor}
        />
        <path
          d="M25 26 L28 43 L25 44 L23 30"
          fill={passenger.shirtColor}
        />
        {/* Hands */}
        <circle cx="9.5" cy="45.5" r="2" fill={passenger.skinTone} />
        <circle cx="26.5" cy="44.5" r="2" fill={passenger.skinTone} />

        {/* Optional briefcase / bag */}
        {passenger.accessory === 'briefcase' && (
          <g>
            <rect x="24" y="45" width="9" height="7" rx="1.2" fill="#78350f" stroke="#451a03" strokeWidth="0.9" />
            <path d="M27 45 L27 43.5 L30 43.5 L30 45" stroke="#451a03" strokeWidth="1" />
          </g>
        )}
        {passenger.accessory === 'bag' && (
          <rect x="24" y="45" width="7" height="8" rx="1.5" fill="#be185d" stroke="#831843" strokeWidth="0.8" />
        )}

        {/* Neck */}
        <rect x="16" y="18" width="4" height="5" rx="1.5" fill={passenger.skinTone} />

        {/* Head */}
        <circle cx="18" cy="12" r="6.5" fill={passenger.skinTone} />

        {/* Hair */}
        <path
          d="M11.5 11.5 C11.5 6.5 14.5 4.8 18 4.8 C21.5 4.8 24.5 6.8 24.5 11.5 C23 9 20.5 8.2 18 8.2 C15.2 8.2 13 9.2 11.5 11.5 Z"
          fill={passenger.hairColor}
        />

        {/* Subtle facial detail when facing front */}
        {facing === 'front' && (
          <>
            <circle cx="16" cy="12" r="0.8" fill="#1e293b" />
            <circle cx="20" cy="12" r="0.8" fill="#1e293b" />
          </>
        )}
      </svg>
    </div>
  );
};
