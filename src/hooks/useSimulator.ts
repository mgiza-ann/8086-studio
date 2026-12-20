/**
 * 8086 Studio - Intel 8086 Simulator
 * Hook: Unified Simulator State & Controller bridge for React (CPU + IOPortBus + SmartLiftDevice)
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import { SimulatorController, ConsoleLogEntry, SmartLiftSpeedPreset } from '../controllers/SimulatorController';
import { CPUStateSnapshot } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { PortIOEvent } from '../core/IOPortBus';
import { SmartLiftState } from '../devices/SmartLiftDevice';
import { ParseError } from '../core/Parser';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { EXAMPLE_PROGRAMS, SMARTLIFT_ASM_CODE } from '../services/ExamplePrograms';
import { LocalStorageDAO } from '../dao/LocalStorageDAO';

export function useSimulator() {
  const controllerRef = useRef<SimulatorController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new SimulatorController();
  }
  const controller = controllerRef.current;

  const [code, setCode] = useState<string>(() => {
    const saved = LocalStorageDAO.getCurrentCode();
    if (!saved || !saved.trim()) return SMARTLIFT_ASM_CODE;
    // Auto-migrate stale default code (old datoA/datoB or previous ascensor.asm timeouts)
    // while preserving any custom user-edited SmartLift ASM programs!
    const isOldDefault =
      saved.includes('datoA db 5') ||
      (saved.includes('SMARTLIFT 8086') && saved.includes('T_LIM_VIAJE  EQU 38'));
    if (isOldDefault) {
      LocalStorageDAO.saveCurrentCode(SMARTLIFT_ASM_CODE);
      return SMARTLIFT_ASM_CODE;
    }
    return saved;
  });

  const [snapshot, setSnapshot] = useState<CPUStateSnapshot>(() => controller.getCPU().getSnapshot());
  const [lastStep, setLastStep] = useState<HistoryStep | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogEntry[]>([]);
  const [validationErrors, setValidationErrors] = useState<ParseError[]>([]);
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [variables, setVariables] = useState<VariableSymbol[]>([]);
  const [screenOutput, setScreenOutput] = useState<string>('');
  const [portEvents, setPortEvents] = useState<PortIOEvent[]>([]);
  const [portChangeEvents, setPortChangeEvents] = useState<PortIOEvent[]>([]);
  const [smartLiftState, setSmartLiftState] = useState<SmartLiftState>(() => controller.getSmartLiftState());
  const [smartLiftSpeed, setSmartLiftSpeedState] = useState<SmartLiftSpeedPreset>(() => controller.getSmartLiftSpeed());
  const [programRegions, setProgramRegions] = useState<ProgramMemoryRegions>(() =>
    controller.getCPU().getProgramRegions()
  );

  const [speedMs, setSpeedMs] = useState<number>(() => {
    const prefs = LocalStorageDAO.getPreferences();
    return prefs.executionSpeedMs || 400;
  });
  const [radix, setRadix] = useState<'HEX' | 'DEC' | 'BIN'>(() => {
    const prefs = LocalStorageDAO.getPreferences();
    return prefs.radixMode || 'HEX';
  });

  // Subscribe controller changes to React state
  useEffect(() => {
    const unsubscribe = controller.subscribe((snap, step) => {
      setSnapshot(snap);
      setLastStep(step);
      setConsoleLogs(controller.getConsoleLogs());
      setValidationErrors(controller.getValidationErrors());
      setInstructions(controller.getCPU().getInstructions());
      setVariables(controller.getCPU().getVariables());
      setScreenOutput(controller.getCPU().getScreenOutput());
      setPortEvents(controller.getPortEvents(false));
      setPortChangeEvents(controller.getPortEvents(true));
      setProgramRegions(controller.getCPU().getProgramRegions());
    });
    return unsubscribe;
  }, [controller]);

  // Subscribe directly to SmartLiftDevice so UI button presses / fault toggles reflect immediately
  useEffect(() => {
    const unsubLift = controller.getSmartLift().subscribe(st => {
      setSmartLiftState(st);
    });
    return unsubLift;
  }, [controller]);

  // Initial code load
  useEffect(() => {
    controller.loadCode(code, false);
    LocalStorageDAO.saveCurrentCode(code);
  }, []);

  const handleCodeChange = (newCode: string) => {
    setCode(newCode);
    LocalStorageDAO.saveCurrentCode(newCode);
    controller.loadCode(newCode, true);
  };

  const handleRun = () => controller.run();
  const handlePause = () => controller.pause();
  const handleStepForward = () => controller.stepForward();
  const handleStepBackward = () => controller.stepBackward();
  const handleStop = () => controller.stop();
  const handleReset = () => controller.reset();
  const handleResetFullScenario = () => controller.resetFullScenario();
  const handleClearCode = () => {
    handleCodeChange('');
    controller.reset();
  };

  const handleValidate = () => controller.validateCode(code);
  const handleAssemble = () => controller.assembleCode(code);
  const handleEditMemoryByte = (physicalAddress: number, value: number) => {
    controller.editMemoryByte(physicalAddress, value);
  };
  const handleClearConsole = () => controller.clearConsole();
  const handleSendConsoleInput = (text: string) => controller.sendConsoleInput(text);
  const handleClearPortLog = () => controller.clearPortLog();

  const handleSpeedChange = (newSpeed: number) => {
    setSpeedMs(newSpeed);
    controller.setExecutionSpeed(newSpeed);
    LocalStorageDAO.savePreferences({ executionSpeedMs: newSpeed });
  };

  const handleSmartLiftSpeedChange = (preset: SmartLiftSpeedPreset) => {
    setSmartLiftSpeedState(preset);
    controller.setSmartLiftSpeed(preset);
  };

  const handleSetContinuousDeviceMode = (enabled: boolean) => {
    controller.setContinuousDeviceMode(enabled);
  };

  const handleRadixChange = (newRadix: 'HEX' | 'DEC' | 'BIN') => {
    setRadix(newRadix);
    LocalStorageDAO.savePreferences({ radixMode: newRadix });
  };

  const handleLoadExample = (exampleId: string) => {
    const ex = EXAMPLE_PROGRAMS.find(p => p.id === exampleId);
    if (ex) {
      setCode(ex.code);
      LocalStorageDAO.saveCurrentCode(ex.code);
      controller.loadCode(ex.code, false);
    }
  };

  const handleLoadSmartLiftProgram = () => {
    setCode(SMARTLIFT_ASM_CODE);
    LocalStorageDAO.saveCurrentCode(SMARTLIFT_ASM_CODE);
    controller.loadCode(SMARTLIFT_ASM_CODE, false);
  };

  const cpu = controller.getCPU();
  const smartLift = controller.getSmartLift();
  const history = useMemo(() => cpu.getHistory(), [snapshot.stepCount, snapshot.memoryVersion]);

  return {
    controller,
    cpu,
    smartLift,
    smartLiftState,
    code,
    snapshot,
    lastStep,
    history,
    instructions,
    variables,
    screenOutput,
    portEvents,
    portChangeEvents,
    programRegions,
    consoleLogs,
    validationErrors,
    speedMs,
    smartLiftSpeed,
    radix,
    setCode: handleCodeChange,
    run: handleRun,
    pause: handlePause,
    stepForward: handleStepForward,
    stepBackward: handleStepBackward,
    stop: handleStop,
    reset: handleReset,
    resetFullScenario: handleResetFullScenario,
    clearCode: handleClearCode,
    validate: handleValidate,
    assemble: handleAssemble,
    editMemoryByte: handleEditMemoryByte,
    clearConsole: handleClearConsole,
    sendConsoleInput: handleSendConsoleInput,
    clearPortLog: handleClearPortLog,
    setSpeed: handleSpeedChange,
    setSmartLiftSpeed: handleSmartLiftSpeedChange,
    setContinuousDeviceMode: handleSetContinuousDeviceMode,
    setRadix: handleRadixChange,
    loadExample: handleLoadExample,
    loadSmartLiftProgram: handleLoadSmartLiftProgram,
  };
}
