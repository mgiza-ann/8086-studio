/**
 * 8086 Studio - Intel 8086 Simulator
 * Hook: Simulator State & Controller bridge for React
 */

import { useState, useEffect, useRef, useMemo } from 'react';
import { SimulatorController, ConsoleLogEntry } from '../controllers/SimulatorController';
import { CPUStateSnapshot } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { ParseError } from '../core/Parser';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { EXAMPLE_PROGRAMS } from '../services/ExamplePrograms';
import { LocalStorageDAO } from '../dao/LocalStorageDAO';

export function useSimulator() {
  const controllerRef = useRef<SimulatorController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new SimulatorController();
  }
  const controller = controllerRef.current;

  const [code, setCode] = useState<string>(() => {
    const saved = LocalStorageDAO.getCurrentCode();
    return saved || EXAMPLE_PROGRAMS[0].code;
  });

  const [snapshot, setSnapshot] = useState<CPUStateSnapshot>(() => controller.getCPU().getSnapshot());
  const [lastStep, setLastStep] = useState<HistoryStep | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogEntry[]>([]);
  const [validationErrors, setValidationErrors] = useState<ParseError[]>([]);
  const [instructions, setInstructions] = useState<Instruction[]>([]);
  const [variables, setVariables] = useState<VariableSymbol[]>([]);
  const [screenOutput, setScreenOutput] = useState<string>('');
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

  // Subscribe controller changes to state
  useEffect(() => {
    const unsubscribe = controller.subscribe((snap, step) => {
      setSnapshot(snap);
      setLastStep(step);
      setConsoleLogs(controller.getConsoleLogs());
      setValidationErrors(controller.getValidationErrors());
      setInstructions(controller.getCPU().getInstructions());
      setVariables(controller.getCPU().getVariables());
      setScreenOutput(controller.getCPU().getScreenOutput());
      setProgramRegions(controller.getCPU().getProgramRegions());
    });
    return unsubscribe;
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
  const handleClearCode = () => {
    handleCodeChange('');
    controller.reset();
  };

  const handleValidate = () => {
    return controller.validateCode(code);
  };

  const handleAssemble = () => {
    return controller.assembleCode(code);
  };

  const handleEditMemoryByte = (physicalAddress: number, value: number) => {
    controller.editMemoryByte(physicalAddress, value);
  };

  const handleClearConsole = () => {
    controller.clearConsole();
  };

  const handleSpeedChange = (newSpeed: number) => {
    setSpeedMs(newSpeed);
    controller.setExecutionSpeed(newSpeed);
    LocalStorageDAO.savePreferences({ executionSpeedMs: newSpeed });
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

  const cpu = controller.getCPU();
  const history = useMemo(() => cpu.getHistory(), [snapshot.stepCount, snapshot.memoryVersion]);

  return {
    controller,
    cpu,
    code,
    snapshot,
    lastStep,
    history,
    instructions,
    variables,
    screenOutput,
    programRegions,
    consoleLogs,
    validationErrors,
    speedMs,
    radix,
    setCode: handleCodeChange,
    run: handleRun,
    pause: handlePause,
    stepForward: handleStepForward,
    stepBackward: handleStepBackward,
    stop: handleStop,
    reset: handleReset,
    clearCode: handleClearCode,
    validate: handleValidate,
    assemble: handleAssemble,
    editMemoryByte: handleEditMemoryByte,
    clearConsole: handleClearConsole,
    setSpeed: handleSpeedChange,
    setRadix: handleRadixChange,
    loadExample: handleLoadExample,
  };
}
