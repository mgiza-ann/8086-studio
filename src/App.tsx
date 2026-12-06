/**
 * 8086 Studio - Intel 8086 Simulator
 * Main View Orchestrator (MVC Architecture adapted to React)
 * Supports Classic EMU8086 Classroom Layout (default) + Expanded Studio Layout + Responsive Mobile Layout
 */

import React, { useState } from 'react';
import { useSimulator } from './hooks/useSimulator';
import { useTheme } from './hooks/useTheme';
import { useResponsive } from './hooks/useResponsive';
import { Header } from './views/Header';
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
    setCode,
    run,
    pause,
    stepForward,
    stepBackward,
    stop,
    reset,
    clearCode,
    validate,
    assemble,
    editMemoryByte,
    clearConsole,
    setSpeed,
    setRadix,
    loadExample,
  } = useSimulator();

  // Interactive UI states
  const [layoutMode, setLayoutMode] = useState<'emu8086' | 'studio'>('emu8086');
  const [isExamplesOpen, setIsExamplesOpen] = useState(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);
  const [isVariablesWindowOpen, setIsVariablesWindowOpen] = useState(false);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [externalMemoryJump, setExternalMemoryJump] = useState<MemoryJumpTarget | null>(null);

  const handleValidateClick = () => {
    validate();
  };

  const handleLocateInMemory = (segment: number, offset: number) => {
    setExternalMemoryJump({ segment, offset, nonce: Date.now() });
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Barra superior */}
      <Header
        theme={theme}
        layoutMode={layoutMode}
        status={snapshot.status}
        errorMessage={snapshot.errorMessage}
        onToggleTheme={toggleTheme}
        onLayoutModeChange={setLayoutMode}
        onOpenExamples={() => setIsExamplesOpen(true)}
        onOpenReference={() => setIsReferenceOpen(true)}
      />

      {/* Área principal responsive */}
      <main className="flex-1">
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
      </main>

      {/* Ventana Flotante Compacta y Redimensionable de Variables (estilo EMU8086) */}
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
