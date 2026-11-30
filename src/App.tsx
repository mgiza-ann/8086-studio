/**
 * 8086 Studio - Intel 8086 Simulator
 * Main View Orchestrator (MVC Architecture adapted to React)
 */

import React, { useState } from 'react';
import { useSimulator } from './hooks/useSimulator';
import { useTheme } from './hooks/useTheme';
import { useResponsive } from './hooks/useResponsive';
import { Header } from './views/Header';
import { DesktopLayout } from './views/DesktopLayout';
import { MobileLayout } from './views/MobileLayout';
import { ExamplesModal } from './components/examples/ExamplesModal';
import { QuickReferenceModal } from './components/reference/QuickReferenceModal';
import { StateComparisonModal } from './components/history/StateComparisonModal';

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const { isDesktop } = useResponsive();

  const {
    cpu,
    code,
    snapshot,
    lastStep,
    history,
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
    setSpeed,
    setRadix,
    loadExample,
  } = useSimulator();

  // Modal dialog states
  const [isExamplesOpen, setIsExamplesOpen] = useState(false);
  const [isReferenceOpen, setIsReferenceOpen] = useState(false);
  const [isComparisonOpen, setIsComparisonOpen] = useState(false);

  const handleValidateClick = () => {
    const res = validate();
    if (res.valid) {
      alert('¡Código validado correctamente! No se detectaron errores sintácticos.');
    } else {
      alert(`Errores de validación:\n${res.errors.map(e => `Línea ${e.line}: ${e.message}`).join('\n')}`);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      {/* Navigation Header */}
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenReference={() => setIsReferenceOpen(true)}
        onOpenExamples={() => setIsExamplesOpen(true)}
      />

      {/* Main View Area: Responsive Layout Switcher */}
      <main className="flex-1">
        {isDesktop ? (
          <DesktopLayout
            code={code}
            registers={cpu.registers}
            flags={cpu.flags}
            memory={cpu.memory}
            status={snapshot.status}
            currentLine={snapshot.currentLine}
            nextLine={snapshot.nextLine}
            speedMs={speedMs}
            radix={radix}
            history={history}
            lastStep={lastStep}
            theme={theme}
            errorMessage={snapshot.errorMessage}
            onCodeChange={setCode}
            onRun={run}
            onPause={pause}
            onStepForward={stepForward}
            onStepBackward={stepBackward}
            onStop={stop}
            onReset={reset}
            onClearCode={clearCode}
            onValidate={handleValidateClick}
            onSpeedChange={setSpeed}
            onRadixChange={setRadix}
            onOpenExamples={() => setIsExamplesOpen(true)}
            onOpenComparison={() => setIsComparisonOpen(true)}
          />
        ) : (
          <MobileLayout
            code={code}
            registers={cpu.registers}
            flags={cpu.flags}
            memory={cpu.memory}
            status={snapshot.status}
            currentLine={snapshot.currentLine}
            nextLine={snapshot.nextLine}
            speedMs={speedMs}
            radix={radix}
            history={history}
            lastStep={lastStep}
            theme={theme}
            errorMessage={snapshot.errorMessage}
            onCodeChange={setCode}
            onRun={run}
            onPause={pause}
            onStepForward={stepForward}
            onStepBackward={stepBackward}
            onStop={stop}
            onReset={reset}
            onClearCode={clearCode}
            onValidate={handleValidateClick}
            onSpeedChange={setSpeed}
            onRadixChange={setRadix}
            onOpenExamples={() => setIsExamplesOpen(true)}
            onOpenComparison={() => setIsComparisonOpen(true)}
          />
        )}
      </main>

      {/* Educational Modals */}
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
