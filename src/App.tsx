/**
 * 8086 Studio - Intel 8086 Simulator | SmartLift 8086
 * Main View Orchestrator (MVC Architecture adapted to React)
 * Supports SmartLift 8086 Electromechanical View + Classic EMU8086 Layout + Expanded Studio Layout + Dark & Light Themes
 */

import React, { useState, useEffect } from 'react';
import { useSimulator } from './hooks/useSimulator';
import { useTheme } from './hooks/useTheme';
import { useResponsive } from './hooks/useResponsive';
import { Header, AppLayoutMode } from './views/Header';
import { SmartLiftLayout } from './views/SmartLiftLayout';
import { Emu8086Layout } from './views/Emu8086Layout';
import { DesktopLayout } from './views/DesktopLayout';
import { MobileLayout } from './views/MobileLayout';
import { ExamplesModal } from './components/examples/ExamplesModal';
import { QuickReferenceModal } from './components/reference/QuickReferenceModal';
import { StateComparisonModal } from './components/history/StateComparisonModal';
import { VariablesWindow } from './components/variables/VariablesWindow';
import { MemoryJumpTarget } from './components/memory/MemoryPanel';

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isDesktop } = useResponsive();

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
    setSpeed,
    setSmartLiftSpeed,
    setContinuousDeviceMode,
    setRadix,
    loadExample,
    loadSmartLiftProgram,
  } = useSimulator();

  // Interactive UI states — starts on SmartLift 8086 integrated view while preserving Emulador & Extendida
  const [layoutMode, setLayoutMode] = useState<AppLayoutMode>('smartlift');
  const [isExamplesOpen, setIsExamplesOpen] = useState(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isVariablesWindowOpen, setIsVariablesWindowOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [externalMemoryJump, setExternalMemoryJump] = useState<MemoryJumpTarget | null>(null);

  // Synchronize continuous virtual device mode with active layout
  useEffect(() => {
    setContinuousDeviceMode(layoutMode === 'smartlift');
  }, [layoutMode]);

  const handleValidateClick = () => {
    validate();
  };

  const handleLocateInMemory = (segment: number, offset: number) => {
    setExternalMemoryJump({ segment, offset, nonce: Date.now() });
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-[#060c17] text-slate-900 dark:text-slate-100 flex flex-col font-sans">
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
      <main className="flex-1">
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
            lastStep={lastStep}
            theme={theme}
            isMobile={!isDesktop}
            externalMemoryJump={externalMemoryJump}
            smartLift={smartLift}
            smartLiftState={smartLiftState}
            onCodeChange={setCode}
            onSelectLine={setSelectedLine}
            onClearCode={clearCode}
            onEditMemoryByte={editMemoryByte}
            onLocateInMemory={handleLocateInMemory}
            onClearConsole={clearConsole}
            onSendConsoleInput={sendConsoleInput}
            onClearPortLog={clearPortLog}
            onRadixChange={setRadix}
            onRun={run}
            onOpenExamples={() => setIsExamplesOpen(true)}
            onOpenComparison={() => setIsComparisonOpen(true)}
          />
        ) : isDesktop ? (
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
      </main>

      {/* Ventana Flotante Compacta y Redimensionable de Variables */}
      <VariablesWindow
        isOpen={isVariablesWindowOpen}
        variables={variables}
        memory={cpu.memory}
        registers={cpu.registers}
        memoryVersion={snapshot.memoryVersion}
        onClose={() => setIsVariablesWindowOpen(false)}
        onLocateInMemory={handleLocateInMemory}
      />

      {/* Modales Educativos */}
      <ExamplesModal
        isOpen={isExamplesOpen}
        onClose={() => setIsExamplesOpen(false)}
        onSelectExample={loadExample}
      />

      <QuickReferenceModal
        isOpen={isReferenceOpen}
        onClose={() => setIsReferenceOpen(false)}
      />

      <StateComparisonModal
        isOpen={isComparisonOpen}
        onClose={() => setIsComparisonOpen(false)}
        registers={cpu.registers}
        flags={cpu.flags}
        memory={cpu.memory}
        stepCount={snapshot.stepCount}
      />
    </div>
  );
};

export default App;
