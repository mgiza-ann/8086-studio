/**
 * 8086 Studio - SmartLift 8086
 * Modular Workspace Orchestrator: Single-row compact dock/presets bar + 8 single-header panels
 * that fit cleanly on 100% of the desktop screen with zero double headers or wasted vertical space.
 */

import React, { useState, useCallback, useEffect } from 'react';
import {
  Upload,
  Download,
  Trash2,
  CircleDot,
  Volume2,
  VolumeX,
  Eye,
  Fan,
  ArrowDownToLine,
  HardDrive,
  Layers,
  Braces,
  Binary,
  History,
  Users,
} from 'lucide-react';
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
import { CodeDraft } from '../dao/LocalStorageDAO';
import {
  SmartLiftDevice,
  SmartLiftState,
  FaultType,
  FloorNumber,
} from '../devices/SmartLiftDevice';
import { PanelId, TechPanelTab } from '../types/workspace';
import { SoundService } from '../services/SoundService';
import { AsmFileService } from '../services/AsmFileService';
import { exportPortMonitorToCsv } from '../utils/ExportUtils';
import { toHex } from '../utils/Formatters';
import { useWorkspaceLayout } from '../hooks/useWorkspaceLayout';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { WorkspaceToolbar } from '../components/workspace/WorkspaceToolbar';
import { PanelIcon } from '../components/workspace/ModularPanelDock';
import { WorkspacePanel } from '../components/workspace/WorkspacePanel';
import { WorkspaceGrid } from '../components/workspace/WorkspaceGrid';
import { PresentationHud } from '../components/workspace/PresentationHud';
import { AsmEditor } from '../components/editor/AsmEditor';
import { CompactRegistersPanel } from '../components/smartlift/CompactRegistersPanel';
import { SmartLiftTechTabs } from '../components/smartlift/SmartLiftTechTabs';
import { BuildingShaftView } from '../components/smartlift/BuildingShaftView';
import { PassengerPerspectiveView } from '../components/smartlift/PassengerPerspectiveView';
import { HardwarePanel } from '../components/smartlift/HardwarePanel';
import {
  AsciiConsolePanel,
  PortsMonitorPanel,
} from '../components/smartlift/BottomConsoleAndPorts';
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
  breakpoints: number[];
  ips: number;
  hasUnsavedChanges: boolean;
  recoverableDraft: CodeDraft | null;
  lastStep: HistoryStep | null;
  theme: 'dark' | 'light';
  isMobile: boolean;
  allowScroll?: boolean;
  externalMemoryJump: MemoryJumpTarget | null;
  smartLift: SmartLiftDevice;
  smartLiftState: SmartLiftState;
  onCodeChange: (newCode: string) => void;
  onSelectLine: (line: number) => void;
  onToggleBreakpoint: (line: number) => void;
  onClearBreakpoints: () => void;
  onRestoreDraft: () => void;
  onDismissDraft: () => void;
  onClearCode: () => void;
  onEditMemoryByte: (physicalAddress: number, value: number) => void;
  onLocateInMemory: (segment: number, offset: number) => void;
  onClearConsole: () => void;
  onSendConsoleInput: (text: string) => void;
  onClearPortLog: () => void;
  onRadixChange: (r: 'HEX' | 'DEC' | 'BIN') => void;
  onSetLowPowerMode: (enabled: boolean) => void;
  onRun: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onReset: () => void;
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
  breakpoints,
  ips,
  hasUnsavedChanges,
  recoverableDraft,
  lastStep,
  theme,
  isMobile,
  allowScroll = false,
  externalMemoryJump,
  smartLift,
  smartLiftState,
  onCodeChange,
  onSelectLine,
  onToggleBreakpoint,
  onClearBreakpoints,
  onRestoreDraft,
  onDismissDraft,
  onClearCode,
  onEditMemoryByte,
  onLocateInMemory,
  onClearConsole,
  onSendConsoleInput,
  onClearPortLog,
  onRadixChange,
  onSetLowPowerMode,
  onRun,
  onPause,
  onStepForward,
  onStepBackward,
  onReset,
  onOpenExamples,
  onOpenComparison,
}) => {
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => SoundService.isEnabled());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const {
    state,
    uiState,
    effectiveZones,
    panelsByZone,
    dispatch,
    updateUiState,
    setIsDraggingSplitter,
    flushPersistence,
  } = useWorkspaceLayout();

  useEffect(() => {
    onSetLowPowerMode(state.settings.lowPowerMode);
  }, [state.settings.lowPowerMode, onSetLowPowerMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      SoundService.setEnabled(next);
      return next;
    });
  }, []);

  const handleImportAsm = useCallback(async () => {
    if (
      hasUnsavedChanges &&
      typeof window !== 'undefined' &&
      typeof window.confirm === 'function' &&
      !window.confirm('Tienes cambios sin guardar en el editor ASM. ¿Deseas cargar otro archivo .asm?')
    ) {
      return;
    }
    try {
      const fileData = await AsmFileService.importFile();
      if (fileData) onCodeChange(fileData.content);
    } catch {
      // handled silently
    }
  }, [hasUnsavedChanges, onCodeChange]);

  const handleDragStart = useCallback(() => {
    setIsDraggingSplitter(true);
  }, [setIsDraggingSplitter]);

  const handleDragEnd = useCallback(() => {
    setIsDraggingSplitter(false);
    flushPersistence();
  }, [setIsDraggingSplitter, flushPersistence]);

  const handleRevealConsole = useCallback(() => {
    dispatch({ type: 'SET_VISIBLE', panelId: 'console', visible: true });
    updateUiState({ consoleTab: 'ascii' });
  }, [dispatch, updateUiState]);

  useKeyboardShortcuts({
    shortcuts: state.settings.shortcuts,
    isRunning: status === 'running',
    hasMaximizedPanel: state.maximizedPanel !== null,
    onRun,
    onPause,
    onStep: onStepForward,
    onStepBack: onStepBackward,
    onReset,
    onToggleFullscreen: handleToggleFullscreen,
    onRestoreLayout: () => dispatch({ type: 'RESET_LAYOUT' }),
    onExitMaximize: () => dispatch({ type: 'EXIT_MAXIMIZE' }),
  });

  const activePassengers = smartLiftState.passengers.filter(p => p.state !== 'arrived');

  const buildingStatus = !smartLiftState.powerOk
    ? { label: 'Corte 220V', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/40', dot: 'bg-rose-500' }
    : smartLiftState.faults.emergencyStop
      ? { label: 'STOP', cls: 'bg-rose-500/20 text-rose-400 border-rose-500/40', dot: 'bg-rose-500' }
      : smartLiftState.displayFault
        ? { label: 'Protección', cls: 'bg-amber-500/20 text-amber-400 border-amber-500/40', dot: 'bg-amber-500' }
        : smartLiftState.displayOverload
          ? { label: 'Sobrecarga', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40', dot: 'bg-amber-400' }
          : { label: 'En línea', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/35', dot: 'bg-emerald-400' };

  const activeFaultCount =
    smartLiftState.faults.floorSensorsDisabled.filter(Boolean).length +
    Number(smartLiftState.faults.doorClosedSensorDisabled) +
    Number(smartLiftState.faults.doorOpenSensorDisabled) +
    Number(smartLiftState.faults.obstacleActive) +
    Number(smartLiftState.faults.overloadInjected) +
    Number(smartLiftState.faults.motorFault) +
    Number(smartLiftState.faults.powerCut) +
    Number(smartLiftState.faults.emergencyStop);

  const renderPanelContent = useCallback(
    (panelId: PanelId): React.ReactNode => {
      switch (panelId) {
        case 'editor':
          return (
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
              hideTitleBar
              fontSize={state.settings.editorFontSize}
              breakpoints={breakpoints}
              hasUnsavedChanges={hasUnsavedChanges}
              recoverableDraft={recoverableDraft}
              programTitle="ascensor.asm"
              exportFileName="ascensor.asm"
              onCodeChange={onCodeChange}
              onSelectLine={onSelectLine}
              onToggleBreakpoint={onToggleBreakpoint}
              onClearBreakpoints={onClearBreakpoints}
              onRestoreDraft={onRestoreDraft}
              onDismissDraft={onDismissDraft}
              onOpenExamples={onOpenExamples}
              onClear={onClearCode}
            />
          );

        case 'registers':
          return (
            <CompactRegistersPanel
              registers={registers}
              flags={flags}
              radix={radix}
              lastStep={lastStep}
              hideTitleBar
              onRadixChange={onRadixChange}
            />
          );

        case 'tech':
          return (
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
              activeTab={uiState.techActiveTab}
              fullMemoryView={uiState.fullMemoryView}
              passengerDraft={uiState.passengerDraft}
              historySearch={uiState.historySearch}
              historyFilter={uiState.historyFilter}
              hideTabBar
              onActiveTabChange={tab => updateUiState({ techActiveTab: tab })}
              onFullMemoryViewChange={full => updateUiState({ fullMemoryView: full })}
              onPassengerDraftChange={draft => updateUiState({ passengerDraft: draft })}
              onHistorySearchChange={q => updateUiState({ historySearch: q })}
              onHistoryFilterChange={f => updateUiState({ historyFilter: f })}
              onSelectLine={onSelectLine}
              onEditMemoryByte={onEditMemoryByte}
              onLocateInMemory={onLocateInMemory}
              onOpenComparison={onOpenComparison}
              onAddPassenger={(name, weight, origin, dest) =>
                smartLift.addPassenger(name, weight, origin, dest, true)
              }
              onRemovePassenger={id => smartLift.removePassenger(id)}
              onLoadScenario={sc => smartLift.loadScenario(sc)}
              onSelectFollowedPassenger={id => smartLift.setFollowedPassenger(id)}
              onUnloadOnePassenger={() => smartLift.unloadOnePassenger()}
            />
          );

        case 'building':
          return (
            <BuildingShaftView
              state={smartLiftState}
              cpuStatus={status}
              soundEnabled={soundEnabled}
              hideHeader
              onToggleSound={handleToggleSound}
              onRunCpu={onRun}
              onPressHallCall={(floor: FloorNumber, dir: 'up' | 'down') =>
                smartLift.pressHallCall(floor, dir)
              }
              onSelectPassenger={id => smartLift.setFollowedPassenger(id)}
              onSelectHallFloor={floor => {
                smartLift.setViewedHallFloor(floor);
                smartLift.setPerspective('hallway');
              }}
              onSetFault={(type: FaultType, active: boolean, floor?: FloorNumber) =>
                smartLift.setFault(type, active, floor)
              }
            />
          );

        case 'perspective':
          return (
            <PassengerPerspectiveView
              state={smartLiftState}
              hideHeader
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
          );

        case 'hardware':
          return (
            <HardwarePanel
              state={smartLiftState}
              selectedFault={uiState.hardwareSelectedFault}
              selectedFloor={uiState.hardwareSelectedFloor}
              hideTitleBar
              onSelectedFaultChange={f => updateUiState({ hardwareSelectedFault: f })}
              onSelectedFloorChange={fl => updateUiState({ hardwareSelectedFloor: fl })}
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
          );

        case 'console':
          return (
            <AsciiConsolePanel
              screenOutput={screenOutput}
              consoleLogs={consoleLogs}
              waitingForInput={waitingForInput}
              consoleTab={uiState.consoleTab}
              inputDraft={uiState.consoleInputDraft}
              autoScroll={state.settings.consoleAutoScroll}
              hideHeader
              onConsoleTabChange={tab => updateUiState({ consoleTab: tab })}
              onInputDraftChange={text => updateUiState({ consoleInputDraft: text })}
              onAutoScrollChange={enabled =>
                dispatch({ type: 'UPDATE_SETTINGS', patch: { consoleAutoScroll: enabled } })
              }
              onSendInput={onSendConsoleInput}
              onClearConsole={onClearConsole}
            />
          );

        case 'ports':
          return (
            <PortsMonitorPanel
              portEvents={portEvents}
              portChangeEvents={portChangeEvents}
              portFilter={uiState.portFilter}
              hideHeader
              onPortFilterChange={f => updateUiState({ portFilter: f })}
              onClearPortLog={onClearPortLog}
            />
          );
      }
    },
    [
      code,
      executedLine,
      nextLine,
      selectedLine,
      nextInstructionText,
      lastStep,
      validationErrors,
      theme,
      isMobile,
      state.settings.editorFontSize,
      state.settings.consoleAutoScroll,
      breakpoints,
      hasUnsavedChanges,
      recoverableDraft,
      onCodeChange,
      onSelectLine,
      onToggleBreakpoint,
      onClearBreakpoints,
      onRestoreDraft,
      onDismissDraft,
      onOpenExamples,
      onClearCode,
      registers,
      flags,
      radix,
      onRadixChange,
      memory,
      memoryVersion,
      instructions,
      variables,
      programRegions,
      history,
      externalMemoryJump,
      smartLiftState,
      uiState,
      updateUiState,
      onEditMemoryByte,
      onLocateInMemory,
      onOpenComparison,
      smartLift,
      status,
      soundEnabled,
      handleToggleSound,
      onRun,
      screenOutput,
      consoleLogs,
      waitingForInput,
      dispatch,
      onSendConsoleInput,
      onClearConsole,
      portEvents,
      portChangeEvents,
      onClearPortLog,
    ]
  );

  const renderPanel = useCallback(
    (panelId: PanelId) => {
      const pState = state.panels[panelId];
      const isMax = state.maximizedPanel === panelId;

      let customHeaderLeft: React.ReactNode = undefined;
      let headerExtra: React.ReactNode = undefined;

      if (panelId === 'editor') {
        headerExtra = (
          <div className="flex items-center gap-1">
            <span className="hidden sm:inline text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25">
              ASM 8086
            </span>
            {breakpoints.length > 0 && (
              <button
                type="button"
                onClick={onClearBreakpoints}
                title="Limpiar puntos de interrupción"
                className="inline-flex items-center gap-0.5 text-[10px] px-1 rounded bg-rose-500/15 text-rose-500 font-mono font-bold"
              >
                <CircleDot className="w-3 h-3" />
                {breakpoints.length}
              </button>
            )}
            <button
              type="button"
              onClick={handleImportAsm}
              aria-label="Cargar archivo .asm"
              title="Cargar .asm"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-cyan-500"
            >
              <Upload className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => AsmFileService.exportFile(code, 'ascensor.asm')}
              aria-label="Descargar archivo .asm"
              title="Descargar ascensor.asm"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 hover:text-cyan-500"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearCode}
              aria-label="Limpiar editor ASM"
              title="Limpiar editor"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:bg-rose-500/15 hover:text-rose-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      } else if (panelId === 'registers') {
        headerExtra = (
          <div className="flex items-center gap-1.5">
            <span className="hidden sm:inline text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
              FLAGS <strong className="text-cyan-600 dark:text-cyan-400">{toHex(flags.toWord(), 4)}</strong>
            </span>
            <div className="flex items-center bg-slate-200 dark:bg-slate-950 p-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-mono font-bold">
              {(['HEX', 'DEC', 'BIN'] as const).map(r => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRadixChange(r)}
                  className={`px-1 rounded ${
                    radix === r
                      ? 'bg-cyan-500 text-slate-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        );
      } else if (panelId === 'tech') {
        const techTabs: { id: TechPanelTab; label: string; icon: React.ReactNode; badge?: number }[] = [
          { id: 'memory', label: 'Mem', icon: <HardDrive className="w-3 h-3" /> },
          { id: 'stack', label: 'Pila', icon: <Layers className="w-3 h-3" /> },
          { id: 'variables', label: 'Vars', icon: <Braces className="w-3 h-3" />, badge: variables.length || undefined },
          { id: 'machinecode', label: 'Cód.', icon: <Binary className="w-3 h-3" /> },
          { id: 'history', label: 'Hist', icon: <History className="w-3 h-3" />, badge: history.length || undefined },
          { id: 'passengers', label: 'Pasaj.', icon: <Users className="w-3 h-3" />, badge: activePassengers.length || undefined },
        ];
        customHeaderLeft = (
          <div className="flex items-center gap-0.5 overflow-x-auto no-scrollbar">
            {techTabs.map(t => {
              const active = !pState.minimized && uiState.techActiveTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    updateUiState({ techActiveTab: t.id });
                    if (pState.minimized) {
                      dispatch({ type: 'TOGGLE_MINIMIZE', panelId: 'tech' });
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge !== undefined && (
                    <span className="text-[9.5px] font-mono opacity-80">{t.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        );
      } else if (panelId === 'building') {
        headerExtra = (
          <div className="flex items-center gap-1">
            <span className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-bold border ${buildingStatus.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${buildingStatus.dot}`} />
              {buildingStatus.label}
            </span>
            <button
              type="button"
              onClick={handleToggleSound}
              aria-label={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
              title={soundEnabled ? 'Silenciar sonidos electromecánicos' : 'Activar sonidos'}
              className="p-0.5 rounded text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-cyan-500" /> : <VolumeX className="w-3.5 h-3.5 opacity-60" />}
            </button>
          </div>
        );
      } else if (panelId === 'perspective') {
        headerExtra = (
          <div className="flex items-center gap-1">
            <label
              className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              title="Seguimiento automático de pasajero (Pasillo ↔ Cabina)"
            >
              <input
                type="checkbox"
                checked={smartLiftState.autoFollowEnabled}
                onChange={e => smartLift.setAutoFollow(e.target.checked)}
                className="accent-cyan-500 w-3 h-3 rounded"
              />
              <Eye className="w-3 h-3 text-cyan-500" />
            </label>
            {activePassengers.length > 0 && (
              <select
                aria-label="Pasajero seguido"
                value={smartLiftState.followedPassengerId ?? ''}
                onChange={e => smartLift.setFollowedPassenger(e.target.value ? Number(e.target.value) : null)}
                className="text-[10.5px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-1 py-0 text-slate-800 dark:text-slate-200 max-w-[82px]"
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
        );
      } else if (panelId === 'hardware') {
        headerExtra = (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => smartLift.toggleFanRequest()}
              aria-pressed={smartLiftState.fanActive}
              title="Ventilador de cabina (1Ah b2 → OUT 25h)"
              className={`px-1.5 py-0.2 rounded border text-[10px] font-mono font-bold flex items-center gap-0.5 ${
                smartLiftState.fanActive
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-600 dark:text-cyan-300'
                  : 'bg-slate-200/70 dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-500'
              }`}
            >
              <Fan className={`w-3 h-3 ${smartLiftState.fanActive ? 'animate-spin' : ''}`} />
              <span>Vent</span>
            </button>
            {activeFaultCount > 0 && (
              <button
                type="button"
                onClick={() => smartLift.clearAllFaults()}
                className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
              >
                Limpiar ({activeFaultCount})
              </button>
            )}
          </div>
        );
      } else if (panelId === 'console') {
        customHeaderLeft = (
          <div className="flex items-center gap-1">
            <PanelIcon panelId="console" className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateUiState({ consoleTab: 'ascii' });
              }}
              className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                uiState.consoleTab === 'ascii'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              Consola ASCII
            </button>
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                updateUiState({ consoleTab: 'events' });
              }}
              className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                uiState.consoleTab === 'events'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              Eventos ({consoleLogs.length})
            </button>
          </div>
        );
        headerExtra = (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                dispatch({
                  type: 'UPDATE_SETTINGS',
                  patch: { consoleAutoScroll: !state.settings.consoleAutoScroll },
                })
              }
              aria-pressed={state.settings.consoleAutoScroll}
              aria-label="Desplazamiento automático de consola"
              title="Auto-scroll de consola"
              className={`p-0.5 rounded ${
                state.settings.consoleAutoScroll
                  ? 'text-cyan-500 bg-cyan-500/15'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearConsole}
              aria-label="Limpiar consola"
              title="Limpiar consola"
              className="p-0.5 rounded text-slate-500 hover:text-rose-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      } else if (panelId === 'ports') {
        headerExtra = (
          <div className="flex items-center gap-1">
            <div className="flex items-center bg-slate-200 dark:bg-slate-950 p-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] font-bold">
              {(
                [
                  { id: 'changes', label: 'Cambios' },
                  { id: 'all', label: 'Todos' },
                  { id: 'in', label: 'IN' },
                  { id: 'out', label: 'OUT' },
                ] as const
              ).map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updateUiState({ portFilter: f.id })}
                  className={`px-1.5 rounded ${
                    uiState.portFilter === f.id
                      ? 'bg-cyan-600 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                exportPortMonitorToCsv(
                  uiState.portFilter === 'all' ? portEvents : portChangeEvents
                )
              }
              aria-label="Exportar monitor de puertos a CSV"
              title="Exportar CSV"
              className="p-0.5 rounded text-slate-500 dark:text-slate-400 hover:text-cyan-500"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClearPortLog}
              aria-label="Limpiar monitor IN/OUT"
              title="Limpiar monitor"
              className="p-0.5 rounded text-slate-500 hover:text-rose-500"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      }

      return (
        <WorkspacePanel
          key={panelId}
          panelId={panelId}
          icon={<PanelIcon panelId={panelId} className="w-3.5 h-3.5" />}
          customHeaderLeft={customHeaderLeft}
          headerExtra={headerExtra}
          scale={pState.scale}
          uiFontSize={state.settings.uiFontSize}
          minimized={pState.minimized}
          maximized={isMax}
          layoutLocked={state.settings.layoutLocked}
          animationsEnabled={state.settings.animationsEnabled}
          lowPowerMode={state.settings.lowPowerMode}
          onScaleChange={scale => dispatch({ type: 'SET_PANEL_SCALE', panelId, scale })}
          onResetSize={() => dispatch({ type: 'RESET_PANEL_SIZE', panelId })}
          onToggleMinimize={() => dispatch({ type: 'TOGGLE_MINIMIZE', panelId })}
          onToggleMaximize={() => dispatch({ type: 'TOGGLE_MAXIMIZE', panelId })}
          onHide={() => dispatch({ type: 'SET_VISIBLE', panelId, visible: false })}
          onReorderDrop={(sourceId, targetId) =>
            dispatch({ type: 'REORDER_PANEL', sourceId, targetId })
          }
        >
          {renderPanelContent(panelId)}
        </WorkspacePanel>
      );
    },
    [
      state.panels,
      state.maximizedPanel,
      state.settings,
      breakpoints,
      onClearBreakpoints,
      handleImportAsm,
      code,
      onClearCode,
      flags,
      radix,
      onRadixChange,
      variables.length,
      history.length,
      activePassengers,
      uiState.techActiveTab,
      uiState.consoleTab,
      uiState.portFilter,
      updateUiState,
      dispatch,
      buildingStatus,
      soundEnabled,
      handleToggleSound,
      smartLiftState.autoFollowEnabled,
      smartLiftState.followedPassengerId,
      smartLiftState.fanActive,
      smartLift,
      activeFaultCount,
      consoleLogs.length,
      onClearConsole,
      portEvents,
      portChangeEvents,
      onClearPortLog,
      renderPanelContent,
    ]
  );

  const isConsoleHidden = !state.panels.console.visible || state.panels.console.minimized;

  return (
    <div
      className={`flex flex-col font-sans ${
        isMobile
          ? 'min-h-screen'
          : allowScroll
            ? 'min-h-[660px] flex-1'
            : 'h-full min-h-0 overflow-hidden'
      }`}
    >
      {/* Single Compact Unified Dock + Presets + Settings Row */}
      <WorkspaceToolbar
        panels={state.panels}
        maximizedPanel={state.maximizedPanel}
        activePreset={state.activePreset}
        customPresets={state.customPresets}
        settings={state.settings}
        ips={ips}
        isFullscreen={isFullscreen}
        waitingForInput={waitingForInput}
        isConsoleHidden={isConsoleHidden}
        onToggleVisible={panelId => dispatch({ type: 'TOGGLE_VISIBLE', panelId })}
        onToggleMinimize={panelId => dispatch({ type: 'TOGGLE_MINIMIZE', panelId })}
        onShowAllPanels={() => dispatch({ type: 'SHOW_ALL_PANELS' })}
        onApplyPreset={presetId => dispatch({ type: 'APPLY_PRESET', presetId })}
        onSaveCustomPreset={name => dispatch({ type: 'SAVE_CUSTOM_PRESET', name })}
        onRenameCustomPreset={(id, name) => dispatch({ type: 'RENAME_CUSTOM_PRESET', id, name })}
        onDuplicateCustomPreset={id => dispatch({ type: 'DUPLICATE_CUSTOM_PRESET', id })}
        onDeleteCustomPreset={id => dispatch({ type: 'DELETE_CUSTOM_PRESET', id })}
        onResetLayout={() => dispatch({ type: 'RESET_LAYOUT' })}
        onToggleLock={() => dispatch({ type: 'TOGGLE_LOCK_LAYOUT' })}
        onUpdateSettings={patch => dispatch({ type: 'UPDATE_SETTINGS', patch })}
        onUpdateShortcuts={patch => dispatch({ type: 'UPDATE_SHORTCUTS', patch })}
        onToggleFullscreen={handleToggleFullscreen}
        onRevealConsole={handleRevealConsole}
      />

      {/* Large University Presentation Telemetry HUD (Exposición Preset) */}
      {state.activePreset === 'presentation' && (
        <PresentationHud
          smartLiftState={smartLiftState}
          cpuStatus={status}
          isFullscreen={isFullscreen}
          onRun={onRun}
          onPause={onPause}
          onReset={onReset}
          onToggleFullscreen={handleToggleFullscreen}
        />
      )}

      {/* Adaptive Modular Workspace Grid */}
      <WorkspaceGrid
        state={state}
        effectiveZones={effectiveZones}
        panelsByZone={panelsByZone}
        isMobile={isMobile}
        dispatch={dispatch}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        renderPanel={renderPanel}
      />
    </div>
  );
};
