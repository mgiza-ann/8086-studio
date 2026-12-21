/**
 * 8086 Studio - SmartLift 8086
 * Modular Workspace Orchestrator: Connects the 8 independent panels, built-in & custom presets,
 * resizable grid, presentation HUD, keyboard shortcuts, and preserved UI state to the single synchronized 8086 CPU.
 */

import React, { useState, useCallback, useEffect } from 'react';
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
import { PanelId } from '../types/workspace';
import { SoundService } from '../services/SoundService';
import { useWorkspaceLayout } from '../hooks/useWorkspaceLayout';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { WorkspaceToolbar } from '../components/workspace/WorkspaceToolbar';
import { ModularPanelDock, PanelIcon } from '../components/workspace/ModularPanelDock';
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

  // Keep controller low-power mode synchronized with workspace setting
  useEffect(() => {
    onSetLowPowerMode(state.settings.lowPowerMode);
  }, [state.settings.lowPowerMode, onSetLowPowerMode]);

  // Keep fullscreen state synchronized with browser API
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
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
      return (
        <WorkspacePanel
          key={panelId}
          panelId={panelId}
          icon={<PanelIcon panelId={panelId} />}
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
    [state.panels, state.maximizedPanel, state.settings, dispatch, renderPanelContent]
  );

  const isConsoleHidden = !state.panels.console.visible || state.panels.console.minimized;

  return (
    <div
      className={`flex flex-col font-sans ${
        isMobile ? 'min-h-screen' : 'h-full min-h-0 overflow-hidden'
      }`}
    >
      {/* Presets, Custom Layouts, IPS, Font Size, Lock, Eco & Fullscreen Bar */}
      <WorkspaceToolbar
        activePreset={state.activePreset}
        customPresets={state.customPresets}
        settings={state.settings}
        ips={ips}
        isFullscreen={isFullscreen}
        waitingForInput={waitingForInput}
        isConsoleHidden={isConsoleHidden}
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

      {/* Compact 8-Panel Visibility & State Dock */}
      <ModularPanelDock
        panels={state.panels}
        maximizedPanel={state.maximizedPanel}
        waitingForInput={waitingForInput}
        onToggleVisible={panelId => dispatch({ type: 'TOGGLE_VISIBLE', panelId })}
        onToggleMinimize={panelId => dispatch({ type: 'TOGGLE_MINIMIZE', panelId })}
        onShowAll={() => dispatch({ type: 'SHOW_ALL_PANELS' })}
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
