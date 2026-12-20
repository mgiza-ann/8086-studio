/**
 * 8086 Studio - SmartLift 8086
 * Integrated Laboratory View: ~45% Left (ASM + Registers + Tech Tabs) | ~25% Center (2.5D Building) | ~30% Right (Perspective + Hardware)
 * + Full-width Bottom Section (Consola ASCII + Monitor IN/OUT)
 * Supports both Dark Mode (matching visual reference) and Light Mode.
 */

import React, { useState } from 'react';
import { Registers } from '../models/Registers';
import { Flags } from '../models/Flags';
import { Memory } from '../models/Memory';
import { ExecutionStatus } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { ParseError } from '../core/Parser';
import { PortIOEvent } from '../core/IOPortBus';
import { ConsoleLogEntry } from '../controllers/SimulatorController';
import {
  SmartLiftDevice,
  SmartLiftState,
  FaultType,
  FloorNumber,
} from '../devices/SmartLiftDevice';
import { SoundService } from '../services/SoundService';
import { AsmEditor } from '../components/editor/AsmEditor';
import { CompactRegistersPanel } from '../components/smartlift/CompactRegistersPanel';
import { SmartLiftTechTabs } from '../components/smartlift/SmartLiftTechTabs';
import { BuildingShaftView } from '../components/smartlift/BuildingShaftView';
import { PassengerPerspectiveView } from '../components/smartlift/PassengerPerspectiveView';
import { HardwarePanel } from '../components/smartlift/HardwarePanel';
import { BottomConsoleAndPorts } from '../components/smartlift/BottomConsoleAndPorts';
import { MemoryJumpTarget } from '../components/memory/MemoryPanel';

interface SmartLiftLayoutProps {
  code: string;
  registers: Registers;
  flags: Flags;
  memory: Memory;
  memoryVersion: number;
  screenOutput: string;
  status: ExecutionStatus;
  waitingForInput: boolean;
  executedLine: number | null;
  nextLine: number | null;
  selectedLine: number | null;
  nextInstructionText?: string;
  radix: 'HEX' | 'DEC' | 'BIN';
  history: HistoryStep[];
  instructions: Instruction[];
  variables: VariableSymbol[];
  programRegions: ProgramMemoryRegions;
  consoleLogs: ConsoleLogEntry[];
  validationErrors: ParseError[];
  portEvents: PortIOEvent[];
  portChangeEvents: PortIOEvent[];
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  isMobile: boolean;
  externalMemoryJump: MemoryJumpTarget | null;
  smartLift: SmartLiftDevice;
  smartLiftState: SmartLiftState;
  onCodeChange: (newCode: string) => void;
  onSelectLine: (line: number) => void;
  onClearCode: () => void;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onLocateInMemory: (segment: number, offset: number) => void;
  onClearConsole: () => void;
  onSendConsoleInput: (text: string) => void;
  onClearPortLog: () => void;
  onRadixChange: (r: 'HEX' | 'DEC' | 'BIN') => void;
  onRun: () => void;
  onOpenExamples: () => void;
  onOpenComparison: () => void;
}

export const SmartLiftLayout: React.FC<SmartLiftLayoutProps> = ({
  code,
  registers,
  flags,
  memory,
  memoryVersion,
  screenOutput,
  status,
  waitingForInput,
  executedLine,
  nextLine,
  selectedLine,
  nextInstructionText,
  radix,
  history,
  instructions,
  variables,
  programRegions,
  consoleLogs,
  validationErrors,
  portEvents,
  portChangeEvents,
  lastStep,
  theme,
  isMobile,
  externalMemoryJump,
  smartLift,
  smartLiftState,
  onCodeChange,
  onSelectLine,
  onClearCode,
  onEditMemoryByte,
  onLocateInMemory,
  onClearConsole,
  onSendConsoleInput,
  onClearPortLog,
  onRadixChange,
  onRun,
  onOpenExamples,
  onOpenComparison,
}) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => SoundService.isEnabled());

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    SoundService.setEnabled(next);
  };

  return (
    <div className="max-w-[1680px] mx-auto px-2 sm:px-3 py-2 flex flex-col gap-2 font-sans">
      {/* MAIN 3-COLUMN WORKSPACE: ~36% CPU (LEFT) | ~30% 3D BUILDING (CENTER) | ~34% 3D PERSPECTIVE + HARDWARE (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,36fr)_minmax(0,30fr)_minmax(0,34fr)] gap-2.5 items-stretch">
        {/* ==================== LEFT COLUMN (~36%): ASM + REGISTERS/FLAGS + COLLAPSIBLE TECH TABS ==================== */}
        <div className="flex flex-col gap-2 min-w-0">
          <div className="flex-1 min-h-[250px]">
            <AsmEditor
              code={code}
              executedLine={executedLine}
              nextLine={nextLine}
              selectedLine={selectedLine}
              nextInstructionText={nextInstructionText}
              lastStep={lastStep}
              validationErrors={validationErrors}
              theme={theme}
              isMobile={isMobile}
              compact
              programTitle="Editor ASM (Intel 8086) — ascensor.asm"
              exportFileName="ascensor.asm"
              onCodeChange={onCodeChange}
              onSelectLine={onSelectLine}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
            />
          </div>

          <CompactRegistersPanel
            registers={registers}
            flags={flags}
            radix={radix}
            onRadixChange={onRadixChange}
          />

          {/* Collapsible 1-click technical tools: Memoria (+ Desensamblado) | Pila | Variables | Código máquina | Historial | Pasajeros */}
          <SmartLiftTechTabs
            registers={registers}
            memory={memory}
            memoryVersion={memoryVersion}
            instructions={instructions}
            variables={variables}
            programRegions={programRegions}
            history={history}
            validationErrors={validationErrors}
            executedLine={executedLine}
            nextLine={nextLine}
            selectedLine={selectedLine}
            externalMemoryJump={externalMemoryJump}
            smartLiftState={smartLiftState}
            onSelectLine={onSelectLine}
            onEditMemoryByte={onEditMemoryByte}
            onLocateInMemory={onLocateInMemory}
            onOpenComparison={onOpenComparison}
            onAddPassenger={(name, weight, origin, dest) => smartLift.addPassenger(name, weight, origin, dest, true)}
            onRemovePassenger={id => smartLift.removePassenger(id)}
            onLoadScenario={sc => smartLift.loadScenario(sc)}
            onSelectFollowedPassenger={id => smartLift.setFollowedPassenger(id)}
            onUnloadOnePassenger={() => smartLift.unloadOnePassenger()}
          />
        </div>

        {/* ==================== CENTER COLUMN (~25%): 2.5D SEMIREALISTIC BUILDING ==================== */}
        <div className="min-w-0 min-h-[505px]">
          <BuildingShaftView
            state={smartLiftState}
            cpuStatus={status}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onRunCpu={onRun}
            onPressHallCall={(floor: FloorNumber, dir: 'up' | 'down') => smartLift.pressHallCall(floor, dir)}
            onSelectPassenger={id => smartLift.setFollowedPassenger(id)}
            onSelectHallFloor={floor => {
              smartLift.setViewedHallFloor(floor);
              smartLift.setPerspective('hallway');
            }}
            onSetFault={(type: FaultType, active: boolean, floor?: FloorNumber) =>
              smartLift.setFault(type, active, floor)
            }
          />
        </div>

        {/* ==================== RIGHT COLUMN (~30%): PERSPECTIVE + HARDWARE ==================== */}
        <div className="flex flex-col gap-2.5 min-w-0">
          <PassengerPerspectiveView
            state={smartLiftState}
            onSetPerspective={mode => smartLift.setPerspective(mode)}
            onSetViewedHallFloor={floor => smartLift.setViewedHallFloor(floor)}
            onSetAutoFollow={enabled => smartLift.setAutoFollow(enabled)}
            onSelectPassenger={id => smartLift.setFollowedPassenger(id)}
            onPressCabinButton={floor => smartLift.pressCabinButton(floor)}
            onPressHallCall={(floor, dir) => smartLift.pressHallCall(floor, dir)}
            onPressDoorOpen={() => smartLift.pressDoorOpenButton()}
            onPressDoorClose={() => smartLift.pressDoorCloseButton()}
            onPressAlarm={() => smartLift.pressCabinAlarmButton()}
            onToggleEmergencyStop={() => smartLift.toggleEmergencyStop()}
            onSetFault={(type: FaultType, active: boolean, floor?: FloorNumber) =>
              smartLift.setFault(type, active, floor)
            }
            onAddQuickPassenger={() => smartLift.addQuickPassengerAtCurrentFloor()}
            onUnloadOnePassenger={() => smartLift.unloadOnePassenger()}
          />

          <HardwarePanel
            state={smartLiftState}
            onSetFault={(type: FaultType, active: boolean, floor?: FloorNumber) =>
              smartLift.setFault(type, active, floor)
            }
            onClearAllFaults={() => smartLift.clearAllFaults()}
            onToggleEmergencyStop={() => smartLift.toggleEmergencyStop()}
            onPressMaintenanceReset={() => smartLift.pressMaintenanceReset()}
            onToggleFan={() => smartLift.toggleFanRequest()}
            onAddQuickPassenger={() => smartLift.addQuickPassengerAtCurrentFloor()}
            onUnloadOnePassenger={() => smartLift.unloadOnePassenger()}
          />
        </div>
      </div>

      {/* BOTTOM FULL-WIDTH TECHNICAL BAR: CONSOLA ASCII + MONITOR IN/OUT */}
      <BottomConsoleAndPorts
        screenOutput={screenOutput}
        consoleLogs={consoleLogs}
        waitingForInput={waitingForInput}
        portEvents={portEvents}
        portChangeEvents={portChangeEvents}
        onSendInput={onSendConsoleInput}
        onClearConsole={onClearConsole}
        onClearPortLog={onClearPortLog}
      />
    </div>
  );
};
