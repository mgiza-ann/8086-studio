/**
 * 8086 Studio - Intel 8086 Simulator
 * Hook: Unified Simulator State & Controller bridge for React (CPU + IOPortBus + SmartLiftDevice + Breakpoints + IPS + Draft Recovery)
 */

import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  SimulatorController,
  ConsoleLogEntry,
  SmartLiftSpeedPreset,
} from '../controllers/SimulatorController';
import { CPUStateSnapshot } from '../models/CPUState';
import { HistoryStep } from '../models/HistoryStep';
import { PortIOEvent } from '../core/IOPortBus';
import { SmartLiftState } from '../devices/SmartLiftDevice';
import { ParseError } from '../core/Parser';
import { Instruction } from '../models/Instruction';
import { VariableSymbol } from '../core/SymbolTable';
import { ProgramMemoryRegions } from '../core/CPU';
import { EXAMPLE_PROGRAMS, SMARTLIFT_ASM_CODE } from '../services/ExamplePrograms';
import { LocalStorageDAO, CodeDraft } from '../dao/LocalStorageDAO';

export function useSimulator() {
  const [controller] = useState<SimulatorController>(() => new SimulatorController());

  const [code, setCode] = useState<string>(() => {
    const saved = LocalStorageDAO.getCurrentCode();
    if (!saved || !saved.trim()) return SMARTLIFT_ASM_CODE;
    const isOldDefault =
      saved.includes('datoA db 5') ||
      (saved.includes('SMARTLIFT 8086') && saved.includes('T_LIM_VIAJE  EQU 38'));
    if (isOldDefault) {
      LocalStorageDAO.saveCurrentCode(SMARTLIFT_ASM_CODE);
      return SMARTLIFT_ASM_CODE;
    }
    return saved;
  });

  const [savedBaselineCode, setSavedBaselineCode] = useState<string>(code);
  const [recoverableDraft, setRecoverableDraft] = useState<CodeDraft | null>(() => {
    const draft = LocalStorageDAO.getDraft();
    const current = LocalStorageDAO.getCurrentCode();
    if (draft && draft.code.trim() && draft.code !== current && draft.code !== SMARTLIFT_ASM_CODE) {
      return draft;
    }
    return null;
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
  const [breakpoints, setBreakpoints] = useState<number[]>([]);
  const [ips, setIps] = useState<number>(0);
  const [smartLiftState, setSmartLiftState] = useState<SmartLiftState>(() =>
    controller.getSmartLiftState()
  );
  const [smartLiftSpeed, setSmartLiftSpeedState] = useState<SmartLiftSpeedPreset>(() =>
    controller.getSmartLiftSpeed()
  );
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

  const draftTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialCodeRef = useRef(code);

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
      setBreakpoints(controller.getBreakpoints());
      setIps(controller.getInstructionsPerSecond());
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
    controller.loadCode(initialCodeRef.current, false);
    LocalStorageDAO.saveCurrentCode(initialCodeRef.current);
  }, [controller]);

  // Cleanup draft debounce timer on unmount
  useEffect(() => {
    return () => {
      if (draftTimerRef.current !== null) {
        clearTimeout(draftTimerRef.current);
      }
    };
  }, []);

  const handleCodeChange = useCallback(
    (newCode: string) => {
      setCode(newCode);
      LocalStorageDAO.saveCurrentCode(newCode);
      controller.loadCode(newCode, true);
      if (draftTimerRef.current !== null) {
        clearTimeout(draftTimerRef.current);
      }
      draftTimerRef.current = setTimeout(() => {
        if (newCode.trim()) {
          LocalStorageDAO.saveDraft(newCode);
        }
        draftTimerRef.current = null;
      }, 600);
    },
    [controller]
  );

  const hasUnsavedChanges = code !== savedBaselineCode && code.trim().length > 0;

  const confirmDiscardIfDirty = useCallback(
    (actionLabel: string): boolean => {
      if (!hasUnsavedChanges) return true;
      if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true;
      return window.confirm(
        `Tienes cambios sin guardar en el editor ASM. ¿Deseas ${actionLabel} de todas formas?`
      );
    },
    [hasUnsavedChanges]
  );

  const handleRun = useCallback(() => controller.run(), [controller]);
  const handlePause = useCallback(() => controller.pause(), [controller]);
  const handleStepForward = useCallback(() => controller.stepForward(), [controller]);
  const handleStepBackward = useCallback(() => controller.stepBackward(), [controller]);
  const handleStop = useCallback(() => controller.stop(), [controller]);
  const handleReset = useCallback(() => controller.reset(), [controller]);
  const handleResetFullScenario = useCallback(() => controller.resetFullScenario(), [controller]);

  const handleClearCode = useCallback(() => {
    if (!confirmDiscardIfDirty('limpiar el editor')) return;
    if (code.trim()) {
      LocalStorageDAO.saveDraft(code);
      setRecoverableDraft({ code, savedAt: new Date().toISOString() });
    }
    setCode('');
    setSavedBaselineCode('');
    LocalStorageDAO.saveCurrentCode('');
    controller.loadCode('', true);
    controller.reset();
  }, [code, confirmDiscardIfDirty, controller]);

  const handleValidate = useCallback(() => controller.validateCode(code), [controller, code]);
  const handleAssemble = useCallback(() => {
    setSavedBaselineCode(code);
    return controller.assembleCode(code);
  }, [controller, code]);

  const handleEditMemoryByte = useCallback(
    (physicalAddress: number, value: number) => {
      controller.editMemoryByte(physicalAddress, value);
    },
    [controller]
  );
  const handleClearConsole = useCallback(() => controller.clearConsole(), [controller]);
  const handleSendConsoleInput = useCallback(
    (text: string) => controller.sendConsoleInput(text),
    [controller]
  );
  const handleClearPortLog = useCallback(() => controller.clearPortLog(), [controller]);

  const handleToggleBreakpoint = useCallback(
    (line: number) => {
      controller.toggleBreakpoint(line);
    },
    [controller]
  );

  const handleClearBreakpoints = useCallback(() => {
    controller.clearBreakpoints();
  }, [controller]);

  const handleSetLowPowerMode = useCallback(
    (enabled: boolean) => {
      controller.setLowPowerMode(enabled);
    },
    [controller]
  );

  const handleSpeedChange = useCallback(
    (newSpeed: number) => {
      setSpeedMs(newSpeed);
      controller.setExecutionSpeed(newSpeed);
      LocalStorageDAO.savePreferences({ executionSpeedMs: newSpeed });
    },
    [controller]
  );

  const handleSmartLiftSpeedChange = useCallback(
    (preset: SmartLiftSpeedPreset) => {
      setSmartLiftSpeedState(preset);
      controller.setSmartLiftSpeed(preset);
    },
    [controller]
  );

  const handleSetContinuousDeviceMode = useCallback(
    (enabled: boolean) => {
      controller.setContinuousDeviceMode(enabled);
    },
    [controller]
  );

  const handleRadixChange = useCallback((newRadix: 'HEX' | 'DEC' | 'BIN') => {
    setRadix(newRadix);
    LocalStorageDAO.savePreferences({ radixMode: newRadix });
  }, []);

  const handleLoadExample = useCallback(
    (exampleId: string) => {
      if (!confirmDiscardIfDirty('cargar otro ejemplo y reemplazar el código actual')) return;
      const ex = EXAMPLE_PROGRAMS.find(p => p.id === exampleId);
      if (ex) {
        if (code.trim() && code !== ex.code) {
          LocalStorageDAO.saveDraft(code);
        }
        setCode(ex.code);
        setSavedBaselineCode(ex.code);
        LocalStorageDAO.saveCurrentCode(ex.code);
        controller.loadCode(ex.code, false);
      }
    },
    [code, confirmDiscardIfDirty, controller]
  );

  const handleLoadSmartLiftProgram = useCallback(() => {
    if (!confirmDiscardIfDirty('recargar ascensor.asm')) return;
    setCode(SMARTLIFT_ASM_CODE);
    setSavedBaselineCode(SMARTLIFT_ASM_CODE);
    LocalStorageDAO.saveCurrentCode(SMARTLIFT_ASM_CODE);
    controller.loadCode(SMARTLIFT_ASM_CODE, false);
  }, [confirmDiscardIfDirty, controller]);

  const handleRestoreDraft = useCallback(() => {
    if (!recoverableDraft) return;
    setCode(recoverableDraft.code);
    setSavedBaselineCode(recoverableDraft.code);
    LocalStorageDAO.saveCurrentCode(recoverableDraft.code);
    controller.loadCode(recoverableDraft.code, false);
    setRecoverableDraft(null);
  }, [controller, recoverableDraft]);

  const handleDismissDraft = useCallback(() => {
    LocalStorageDAO.clearDraft();
    setRecoverableDraft(null);
  }, []);

  const cpu = controller.getCPU();
  const smartLift = controller.getSmartLift();
  const history = useMemo(
    () => cpu.getHistory(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cpu, snapshot.stepCount, snapshot.memoryVersion]
  );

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
    breakpoints,
    ips,
    hasUnsavedChanges,
    recoverableDraft,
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
    toggleBreakpoint: handleToggleBreakpoint,
    clearBreakpoints: handleClearBreakpoints,
    setLowPowerMode: handleSetLowPowerMode,
    setSpeed: handleSpeedChange,
    setSmartLiftSpeed: handleSmartLiftSpeedChange,
    setContinuousDeviceMode: handleSetContinuousDeviceMode,
    setRadix: handleRadixChange,
    loadExample: handleLoadExample,
    loadSmartLiftProgram: handleLoadSmartLiftProgram,
    restoreDraft: handleRestoreDraft,
    dismissDraft: handleDismissDraft,
  };
}
