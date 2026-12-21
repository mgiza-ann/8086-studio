/**
 * 8086 Studio - Intel 8086 Simulator | SmartLift 8086
 * Main View Orchestrator (MVC Architecture adapted to React)
 * Uses React.lazy + Suspense for secondary layouts and modals to reduce initial JS payload.
 */

import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import { useSimulator } from './hooks/useSimulator';
import { useTheme } from './hooks/useTheme';
import { useResponsive } from './hooks/useResponsive';
import { Header, AppLayoutMode } from './views/Header';
import { SmartLiftLayout } from './views/SmartLiftLayout';
import { MemoryJumpTarget } from './components/memory/MemoryPanel';

// Lazy-loaded secondary views & heavy modals (keeps initial SmartLift bundle lean)
const Emu8086Layout = lazy(() =>
  import('./views/Emu8086Layout').then(m => ({ default: m.Emu8086Layout }))
);
const DesktopLayout = lazy(() =>
  import('./views/DesktopLayout').then(m => ({ default: m.DesktopLayout }))
);
const MobileLayout = lazy(() =>
  import('./views/MobileLayout').then(m => ({ default: m.MobileLayout }))
);
const ExamplesModal = lazy(() =>
  import('./components/examples/ExamplesModal').then(m => ({ default: m.ExamplesModal }))
);
const QuickReferenceModal = lazy(() =>
  import('./components/reference/QuickReferenceModal').then(m => ({
    default: m.QuickReferenceModal,
  }))
);
const StateComparisonModal = lazy(() =>
  import('./components/history/StateComparisonModal').then(m => ({
    default: m.StateComparisonModal,
  }))
);
const VariablesWindow = lazy(() =>
  import('./components/variables/VariablesWindow').then(m => ({ default: m.VariablesWindow }))
);

const LazyFallback: React.FC = () => (
  <div className="flex-1 flex items-center justify-center p-8 text-sm font-mono text-slate-500 dark:text-slate-400">
    Cargando módulo de 8086 Studio...
  </div>
);

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isDesktop, isShortViewport } = useResponsive();

  const {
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
    setCode,
    run,
    pause,
    stepForward,
    stepBackward,
    stop,
    reset,
    resetFullScenario,
    clearCode,
    validate,
    assemble,
    editMemoryByte,
    clearConsole,
    sendConsoleInput,
    clearPortLog,
    toggleBreakpoint,
    clearBreakpoints,
    setLowPowerMode,
    setSpeed,
    setSmartLiftSpeed,
    setContinuousDeviceMode,
    setRadix,
    loadExample,
    loadSmartLiftProgram,
    restoreDraft,
    dismissDraft,
  } = useSimulator();

  const [layoutMode, setLayoutMode] = useState<AppLayoutMode>('smartlift');
  const [isExamplesOpen, setIsExamplesOpen] = useState(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isVariablesWindowOpen, setIsVariablesWindowOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [externalMemoryJump, setExternalMemoryJump] = useState<MemoryJumpTarget | null>(null);

  useEffect(() => {
    setContinuousDeviceMode(layoutMode === 'smartlift');
  }, [layoutMode, setContinuousDeviceMode]);

  const handleValidateClick = useCallback(() => {
    validate();
  }, [validate]);

  const handleLocateInMemory = useCallback((segment: number, offset: number) => {
    setExternalMemoryJump({ segment, offset, nonce: Date.now() });
  }, []);

  const isDesktopSmartLift = layoutMode === 'smartlift' && isDesktop && !isShortViewport;

  return (
    <div
      className={`${
        isDesktopSmartLift ? 'h-screen overflow-hidden' : 'min-h-screen'
      } bg-slate-100 dark:bg-[#060c17] text-slate-900 dark:text-slate-100 flex flex-col font-sans`}
    >
      {/* Barra superior integrada */}
      <Header
        theme={theme}
        layoutMode={layoutMode}
        status={snapshot.status}
        errorMessage={snapshot.errorMessage}
        smartLiftSpeed={smartLiftSpeed}
        onToggleTheme={toggleTheme}
        onLayoutModeChange={setLayoutMode}
        onOpenExamples={() => setIsExamplesOpen(true)}
        onOpenReference={() => setIsReferenceOpen(true)}
        onAssemble={assemble}
        onRun={run}
        onPause={pause}
        onStop={stop}
        onStepForward={stepForward}
        onStepBackward={stepBackward}
        onReset={reset}
        onResetFullScenario={resetFullScenario}
        onSmartLiftSpeedChange={setSmartLiftSpeed}
        onLoadSmartLiftProgram={loadSmartLiftProgram}
      />

      {/* Área principal responsive */}
      <main className={`flex-1 flex flex-col ${isDesktopSmartLift ? 'min-h-0 overflow-hidden' : ''}`}>
        {layoutMode === 'smartlift' ? (
          <SmartLiftLayout
            code={code}
            registers={cpu.registers}
            flags={cpu.flags}
            memory={cpu.memory}
            memoryVersion={snapshot.memoryVersion}
            screenOutput={screenOutput}
            status={snapshot.status}
            waitingForInput={Boolean(snapshot.waitingForInput)}
            executedLine={snapshot.executedLine}
            nextLine={snapshot.nextLine}
            selectedLine={selectedLine}
            nextInstructionText={snapshot.nextInstructionText}
            radix={radix}
            history={history}
            instructions={instructions}
            variables={variables}
            programRegions={programRegions}
            consoleLogs={consoleLogs}
            validationErrors={validationErrors}
            portEvents={portEvents}
            portChangeEvents={portChangeEvents}
            breakpoints={breakpoints}
            ips={ips}
            hasUnsavedChanges={hasUnsavedChanges}
            recoverableDraft={recoverableDraft}
            lastStep={lastStep}
            theme={theme}
            isMobile={!isDesktop}
            allowScroll={isShortViewport}
            externalMemoryJump={externalMemoryJump}
            smartLift={smartLift}
            smartLiftState={smartLiftState}
            onCodeChange={setCode}
            onSelectLine={setSelectedLine}
            onToggleBreakpoint={toggleBreakpoint}
            onClearBreakpoints={clearBreakpoints}
            onRestoreDraft={restoreDraft}
            onDismissDraft={dismissDraft}
            onClearCode={clearCode}
            onEditMemoryByte={editMemoryByte}
            onLocateInMemory={handleLocateInMemory}
            onClearConsole={clearConsole}
            onSendConsoleInput={sendConsoleInput}
            onClearPortLog={clearPortLog}
            onRadixChange={setRadix}
            onSetLowPowerMode={setLowPowerMode}
            onRun={run}
            onPause={pause}
            onStepForward={stepForward}
            onStepBackward={stepBackward}
            onReset={reset}
            onOpenExamples={() => setIsExamplesOpen(true)}
            onOpenComparison={() => setIsComparisonOpen(true)}
          />
        ) : (
          <Suspense fallback={<LazyFallback />}>
            {isDesktop ? (
              layoutMode === 'emu8086' ? (
                <Emu8086Layout
                  code={code}
                  registers={cpu.registers}
                  flags={cpu.flags}
                  memory={cpu.memory}
                  memoryVersion={snapshot.memoryVersion}
                  screenOutput={screenOutput}
                  status={snapshot.status}
                  executedLine={snapshot.executedLine}
                  nextLine={snapshot.nextLine}
                  selectedLine={selectedLine}
                  nextInstructionText={snapshot.nextInstructionText}
                  speedMs={speedMs}
                  radix={radix}
                  history={history}
                  instructions={instructions}
                  variables={variables}
                  programRegions={programRegions}
                  consoleLogs={consoleLogs}
                  validationErrors={validationErrors}
                  lastStep={lastStep}
                  theme={theme}
                  errorMessage={snapshot.errorMessage}
                  externalMemoryJump={externalMemoryJump}
                  onCodeChange={setCode}
                  onSelectLine={setSelectedLine}
                  onAssemble={assemble}
                  onRun={run}
                  onPause={pause}
                  onStepForward={stepForward}
                  onStepBackward={stepBackward}
                  onStop={stop}
                  onReset={reset}
                  onClearCode={clearCode}
                  onValidate={handleValidateClick}
                  onEditMemoryByte={editMemoryByte}
                  onLocateInMemory={handleLocateInMemory}
                  onToggleVariablesWindow={() => setIsVariablesWindowOpen(prev => !prev)}
                  onClearConsole={clearConsole}
                  onSpeedChange={setSpeed}
                  onRadixChange={setRadix}
                  onOpenExamples={() => setIsExamplesOpen(true)}
                  onOpenComparison={() => setIsComparisonOpen(true)}
                />
              ) : (
                <DesktopLayout
                  code={code}
                  registers={cpu.registers}
                  flags={cpu.flags}
                  memory={cpu.memory}
                  memoryVersion={snapshot.memoryVersion}
                  status={snapshot.status}
                  executedLine={snapshot.executedLine}
                  nextLine={snapshot.nextLine}
                  selectedLine={selectedLine}
                  nextInstructionText={snapshot.nextInstructionText}
                  speedMs={speedMs}
                  radix={radix}
                  history={history}
                  instructions={instructions}
                  variables={variables}
                  programRegions={programRegions}
                  consoleLogs={consoleLogs}
                  validationErrors={validationErrors}
                  lastStep={lastStep}
                  theme={theme}
                  errorMessage={snapshot.errorMessage}
                  isVariablesWindowOpen={isVariablesWindowOpen}
                  externalMemoryJump={externalMemoryJump}
                  onCodeChange={setCode}
                  onSelectLine={setSelectedLine}
                  onAssemble={assemble}
                  onRun={run}
                  onPause={pause}
                  onStepForward={stepForward}
                  onStepBackward={stepBackward}
                  onStop={stop}
                  onReset={reset}
                  onClearCode={clearCode}
                  onValidate={handleValidateClick}
                  onEditMemoryByte={editMemoryByte}
                  onLocateInMemory={handleLocateInMemory}
                  onToggleVariablesWindow={() => setIsVariablesWindowOpen(prev => !prev)}
                  onClearConsole={clearConsole}
                  onSpeedChange={setSpeed}
                  onRadixChange={setRadix}
                  onOpenExamples={() => setIsExamplesOpen(true)}
                  onOpenComparison={() => setIsComparisonOpen(true)}
                />
              )
            ) : (
              <MobileLayout
                code={code}
                registers={cpu.registers}
                flags={cpu.flags}
                memory={cpu.memory}
                memoryVersion={snapshot.memoryVersion}
                status={snapshot.status}
                executedLine={snapshot.executedLine}
                nextLine={snapshot.nextLine}
                selectedLine={selectedLine}
                nextInstructionText={snapshot.nextInstructionText}
                speedMs={speedMs}
                radix={radix}
                history={history}
                instructions={instructions}
                variables={variables}
                programRegions={programRegions}
                consoleLogs={consoleLogs}
                validationErrors={validationErrors}
                lastStep={lastStep}
                theme={theme}
                errorMessage={snapshot.errorMessage}
                isVariablesWindowOpen={isVariablesWindowOpen}
                externalMemoryJump={externalMemoryJump}
                onCodeChange={setCode}
                onSelectLine={setSelectedLine}
                onAssemble={assemble}
                onRun={run}
                onPause={pause}
                onStepForward={stepForward}
                onStepBackward={stepBackward}
                onStop={stop}
                onReset={reset}
                onClearCode={clearCode}
                onValidate={handleValidateClick}
                onEditMemoryByte={editMemoryByte}
                onLocateInMemory={handleLocateInMemory}
                onToggleVariablesWindow={() => setIsVariablesWindowOpen(prev => !prev)}
                onClearConsole={clearConsole}
                onSpeedChange={setSpeed}
                onRadixChange={setRadix}
                onOpenExamples={() => setIsExamplesOpen(true)}
                onOpenComparison={() => setIsComparisonOpen(true)}
              />
            )}
          </Suspense>
        )}
      </main>

      {/* Ventanas y Modales diferidos (solo cargan al abrirse) */}
      <Suspense fallback={null}>
        {isVariablesWindowOpen && (
          <VariablesWindow
            isOpen={isVariablesWindowOpen}
            variables={variables}
            memory={cpu.memory}
            registers={cpu.registers}
            memoryVersion={snapshot.memoryVersion}
            onClose={() => setIsVariablesWindowOpen(false)}
            onLocateInMemory={handleLocateInMemory}
          />
        )}

        {isExamplesOpen && (
          <ExamplesModal
            isOpen={isExamplesOpen}
            onClose={() => setIsExamplesOpen(false)}
            onSelectExample={loadExample}
          />
        )}

        {isReferenceOpen && (
          <QuickReferenceModal
            isOpen={isReferenceOpen}
            onClose={() => setIsReferenceOpen(false)}
          />
        )}

        {isComparisonOpen && (
          <StateComparisonModal
            isOpen={isComparisonOpen}
            onClose={() => setIsComparisonOpen(false)}
            registers={cpu.registers}
            flags={cpu.flags}
            memory={cpu.memory}
            stepCount={snapshot.stepCount}
          />
        )}
      </Suspense>
    </div>
  );
};

export default App;
