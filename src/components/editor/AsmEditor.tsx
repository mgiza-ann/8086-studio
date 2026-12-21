/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: AsmEditor - Dual Mode (Monaco Desktop + Touch Mobile)
 * Supports: Persistent Monaco Model & ViewState (cursor/selection/scroll/undo-redo preserved across panel toggles),
 * Breakpoints in gutter, Executed/Next/Error highlighting, Draft Auto-Recovery, Independent fontSize & Unsaved indicator.
 */

import React, { useRef, useEffect, useState } from 'react';
import MonacoEditor, { OnMount, Monaco } from '@monaco-editor/react';
import type * as monacoEditor from 'monaco-editor';
import { AsmFileService } from '../../services/AsmFileService';
import { HistoryStep } from '../../models/HistoryStep';
import { ParseError } from '../../core/Parser';
import { CodeDraft } from '../../dao/LocalStorageDAO';
import { toHex } from '../../utils/Formatters';
import {
  Upload,
  Download,
  BookOpen,
  Trash2,
  Code2,
  ArrowRight,
  CheckCircle2,
  Play,
  AlertCircle,
  CircleDot,
  RotateCcw,
  X,
} from 'lucide-react';

// Module-level view state cache so hiding/minimizing/maximizing the panel never loses cursor, selection, or scroll!
const savedMonacoViewStates = new Map<string, monacoEditor.editor.ICodeEditorViewState | null>();

interface AsmEditorProps {
  code: string;
  executedLine: number | null;
  nextLine: number | null;
  selectedLine?: number | null;
  nextInstructionText?: string;
  lastStep: HistoryStep | null;
  validationErrors: ParseError[];
  theme: 'dark' | 'light';
  isMobile: boolean;
  compact?: boolean;
  hideTitleBar?: boolean;
  fontSize?: number;
  breakpoints?: number[];
  hasUnsavedChanges?: boolean;
  recoverableDraft?: CodeDraft | null;
  programTitle?: string;
  exportFileName?: string;
  modelPath?: string;
  onCodeChange: (newCode: string) => void;
  onSelectLine?: (line: number) => void;
  onToggleBreakpoint?: (line: number) => void;
  onClearBreakpoints?: () => void;
  onRestoreDraft?: () => void;
  onDismissDraft?: () => void;
  onOpenExamples: () => void;
  onClear: () => void;
}

export const AsmEditor: React.FC<AsmEditorProps> = React.memo(
  ({
    code,
    executedLine,
    nextLine,
    selectedLine = null,
    nextInstructionText,
    lastStep,
    validationErrors,
    theme,
    isMobile,
    compact = false,
    hideTitleBar = false,
    fontSize = 13,
    breakpoints = [],
    hasUnsavedChanges = false,
    recoverableDraft = null,
    programTitle,
    exportFileName = 'programa_8086.asm',
    modelPath = 'file:///smartlift-8086-main.asm',
    onCodeChange,
    onSelectLine,
    onToggleBreakpoint,
    onClearBreakpoints,
    onRestoreDraft,
    onDismissDraft,
    onOpenExamples,
    onClear,
  }) => {
    const editorRef = useRef<monacoEditor.editor.IStandaloneCodeEditor | null>(null);
    const monacoRef = useRef<Monaco | null>(null);
    const decorationsRef = useRef<string[]>([]);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const onSelectLineRef = useRef(onSelectLine);
    const onToggleBreakpointRef = useRef(onToggleBreakpoint);
    const [editorMountedTick, setEditorMountedTick] = useState(0);

    useEffect(() => {
      onSelectLineRef.current = onSelectLine;
      onToggleBreakpointRef.current = onToggleBreakpoint;
    }, [onSelectLine, onToggleBreakpoint]);

    // Save Monaco view state (cursor, selection, scroll) on unmount so restoring panel resumes exact position
    useEffect(() => {
      return () => {
        if (editorRef.current) {
          savedMonacoViewStates.set(modelPath, editorRef.current.saveViewState());
        }
      };
    }, [modelPath]);

    const handleImport = async () => {
      if (
        hasUnsavedChanges &&
        typeof window !== 'undefined' &&
        typeof window.confirm === 'function'
      ) {
        if (
          !window.confirm(
            'Tienes cambios sin guardar en el editor ASM. ¿Deseas importar un archivo .asm y reemplazar el código actual?'
          )
        ) {
          return;
        }
      }
      try {
        const fileData = await AsmFileService.importFile();
        if (fileData) {
          onCodeChange(fileData.content);
        }
      } catch {
        // handled silently
      }
    };

    const handleExport = () => {
      AsmFileService.exportFile(code, exportFileName);
    };

    const insertToken = (token: string) => {
      if (!textareaRef.current) return;
      const textarea = textareaRef.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const text = textarea.value;
      const newText = text.substring(0, start) + token + text.substring(end);
      onCodeChange(newText);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + token.length, start + token.length);
      }, 10);
    };

    const handleEditorDidMount: OnMount = (editor, monaco) => {
      editorRef.current = editor;
      monacoRef.current = monaco;

      if (
        !monaco.languages
          .getLanguages()
          .some((l: monacoEditor.languages.ILanguageExtensionPoint) => l.id === '8086asm')
      ) {
        monaco.languages.register({ id: '8086asm' });

        monaco.languages.setMonarchTokensProvider('8086asm', {
          defaultToken: '',
          ignoreCase: true,
          keywords: [
            'MOV', 'XCHG', 'LEA', 'IN', 'OUT', 'ADD', 'ADC', 'SUB', 'SBB', 'MUL', 'IMUL', 'DIV', 'IDIV',
            'INC', 'DEC', 'NEG', 'AND', 'OR', 'XOR', 'NOT', 'TEST', 'CMP', 'JMP', 'JE', 'JZ',
            'JNE', 'JNZ', 'JC', 'JB', 'JNC', 'JAE', 'JA', 'JBE', 'JG', 'JL', 'JGE', 'JLE', 'LOOP',
            'LOOPE', 'LOOPZ', 'LOOPNE', 'LOOPNZ', 'PUSH', 'POP', 'CALL', 'RET', 'SHL', 'SAL',
            'SHR', 'SAR', 'ROL', 'ROR', 'RCL', 'RCR', 'NOP', 'HLT', 'INT', 'CLC', 'STC', 'CLI', 'STI',
            'CLD', 'STD', 'DB', 'DW', 'ORG', 'EQU', 'LABEL', 'OFFSET', 'BYTE', 'WORD', 'PTR',
            'NAME', 'TITLE', 'END',
          ],
          registers: [
            'AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL',
            'CS', 'DS', 'SS', 'ES', 'SP', 'BP', 'SI', 'DI', 'IP',
          ],
          tokenizer: {
            root: [
              [/;.*$/, 'comment'],
              [/^[a-zA-Z_@.][a-zA-Z0-9_@.]*:/, 'type.identifier'],
              [
                /[a-zA-Z_@.][a-zA-Z0-9_@.]*/,
                {
                  cases: {
                    '@keywords': 'keyword',
                    '@registers': 'variable.predefined',
                    '@default': 'identifier',
                  },
                },
              ],
              [/0[xX][0-9a-fA-F]+/, 'number.hex'],
              [/[0-9][0-9a-fA-F]*[hH]/, 'number.hex'],
              [/[01]+[bB]/, 'number.binary'],
              [/\d+/, 'number'],
              [/'[^']*'/, 'string'],
              [/"[^"]*"/, 'string'],
              [/[[\]]/, 'delimiter.bracket'],
              [/[,:]/, 'delimiter'],
            ],
          },
        });

        monaco.languages.registerCompletionItemProvider('8086asm', {
          provideCompletionItems: (
            model: monacoEditor.editor.ITextModel,
            position: monacoEditor.Position
          ) => {
            const word = model.getWordUntilPosition(position);
            const range = {
              startLineNumber: position.lineNumber,
              endLineNumber: position.lineNumber,
              startColumn: word.startColumn,
              endColumn: word.endColumn,
            };
            const suggestions: monacoEditor.languages.CompletionItem[] = [
              ...[
                'MOV', 'IN', 'OUT', 'ADD', 'SUB', 'MUL', 'DIV', 'INC', 'DEC', 'CMP', 'TEST',
                'AND', 'OR', 'XOR', 'JMP', 'JE', 'JNE', 'JZ', 'JNZ', 'JA', 'JB', 'JL', 'JG',
                'LOOP', 'PUSH', 'POP', 'CALL', 'RET', 'INT', 'LEA', 'XCHG', 'HLT',
              ].map(k => ({
                label: k,
                kind: monaco.languages.CompletionItemKind.Keyword,
                insertText: k,
                range,
                documentation: `Instrucción Intel 8086 ${k}`,
              })),
              ...[
                'AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL',
                'SP', 'BP', 'SI', 'DI',
              ].map(r => ({
                label: r,
                kind: monaco.languages.CompletionItemKind.Variable,
                insertText: r,
                range,
                documentation: `Registro Intel 8086 ${r}`,
              })),
            ];
            return { suggestions };
          },
        });

        // Contextual hover help for registers, flags, instructions & SmartLift ports
        monaco.languages.registerHoverProvider('8086asm', {
          provideHover: (
            model: monacoEditor.editor.ITextModel,
            position: monacoEditor.Position
          ) => {
            const word = model.getWordAtPosition(position);
            if (!word) return null;
            const upper = word.word.toUpperCase();
            const docs: Record<string, string> = {
              AX: '**AX (Acumulador 16 bits)** — Compuesto por `AH` (alto) y `AL` (bajo). Usado en aritmética e instrucciones `IN`/`OUT`.',
              BX: '**BX (Registro Base 16 bits)** — Direccionamiento base `[BX]` y datos generales (`BH`/`BL`).',
              CX: '**CX (Contador 16 bits)** — Usado por `LOOP` y desplazamientos (`CH`/`CL`).',
              DX: '**DX (Registro de Datos 16 bits)** — Puerto indirecto en `IN`/`OUT` (`DX`) y extensión en `MUL`/`DIV`.',
              IN: '**IN dest, puerto** — Lee un byte (`AL`) o palabra (`AX`) desde un puerto de entrada del bus virtual (`10h–1Ah`).',
              OUT: '**OUT puerto, src** — Envía un byte (`AL`) o palabra (`AX`) a un puerto de salida del dispositivo (`20h–29h`).',
              INT: '**INT vector** — Interrupción software. `INT 21h` (`AH=01h/02h/09h/0Bh`) para Consola ASCII y `INT 16h` para teclado.',
              CMP: '**CMP a, b** — Resta `a - b` sin guardar el resultado; actualiza banderas `ZF`, `CF`, `SF`, `OF`.',
              TEST: '**TEST a, b** — Realiza `AND` lógico sin modificar operandos; actualiza `ZF` y `SF` para probar bits de sensores.',
              '10H': '**Puerto IN 10h** — Botones interiores de cabina (bits 0..4 = PB..P4).',
              '11H': '**Puerto IN 11h** — Llamadas exteriores de subida ↑ (bits 0..3).',
              '12H': '**Puerto IN 12h** — Llamadas exteriores de bajada ↓ (bits 1..4).',
              '13H': '**Puerto IN 13h** — Sensores magnéticos de posición (bits 0..4 = PB..P4).',
              '14H': '**Puerto IN 14h–15h** — Peso total en cabina en kg (16 bits, límite 450 kg).',
              '16H': '**Puerto IN 16h** — Sensores de puertas y seguridad (b0 abierta, b1 cerrada, b2 obstáculo, b3 sobrecarga).',
              '17H': '**Puerto IN 17h** — Emergencia STOP (b0), energía 220V (b1), RESET (b2), alarma cabina (b3).',
              '20H': '**Puerto OUT 20h** — Motor principal (`00h` detenido, `01h` subir, `02h` bajar).',
              '21H': '**Puerto OUT 21h** — Motor de puertas (`00h` detenido, `01h` abrir, `02h` cerrar).',
              '22H': '**Puerto OUT 22h** — Display digital de piso, dirección y estado de falla/sobrecarga.',
              '26H': '**Puerto OUT 26h** — Freno electromecánico (`01h` aplicado, `00h` liberado).',
            };
            const text = docs[upper];
            if (!text) return null;
            return {
              contents: [{ value: text }],
            };
          },
        });
      }

      monaco.editor.defineTheme('8086-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
          { token: 'keyword', foreground: '38bdf8', fontStyle: 'bold' },
          { token: 'variable.predefined', foreground: '4ade80', fontStyle: 'bold' },
          { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
          { token: 'number.hex', foreground: 'f59e0b' },
          { token: 'number.binary', foreground: 'f59e0b' },
          { token: 'number', foreground: 'f59e0b' },
          { token: 'string', foreground: 'a78bfa' },
          { token: 'type.identifier', foreground: 'e879f9', fontStyle: 'bold' },
        ],
        colors: {
          'editor.background': '#090d16',
          'editorLineNumber.foreground': '#475569',
          'editorLineNumber.activeForeground': '#38bdf8',
          'editor.lineHighlightBackground': '#1e293b35',
          'editorGutter.background': '#090d16',
        },
      });

      monaco.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');

      // Restore previous cursor/selection/scroll if user hid & re-opened the editor panel
      const prevViewState = savedMonacoViewStates.get(modelPath);
      if (prevViewState) {
        editor.restoreViewState(prevViewState);
      }

      editor.onDidChangeCursorPosition(e => {
        if (e.position?.lineNumber) {
          onSelectLineRef.current?.(e.position.lineNumber);
        }
      });

      // Toggle breakpoint when clicking the glyph margin
      editor.onMouseDown(e => {
        if (
          e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN &&
          e.target.position?.lineNumber
        ) {
          onToggleBreakpointRef.current?.(e.target.position.lineNumber);
        }
      });

      setEditorMountedTick(t => t + 1);
    };

    // Update decorations: Breakpoints, Errors (Red), Executed (Green), Next (Blue), Selected
    useEffect(() => {
      if (!editorRef.current || !monacoRef.current) return;
      const editor = editorRef.current;
      const monaco = monacoRef.current;
      const model = editor.getModel();

      const newDecorations: monacoEditor.editor.IModelDeltaDecoration[] = [];

      // Breakpoints
      for (const bpLine of breakpoints) {
        if (bpLine > 0) {
          newDecorations.push({
            range: new monaco.Range(bpLine, 1, bpLine, 1),
            options: {
              isWholeLine: true,
              className: 'asm-line-breakpoint',
              glyphMarginClassName: 'asm-glyph-breakpoint',
              glyphMarginHoverMessage: { value: `**Punto de interrupción (Línea ${bpLine})** — Clic para quitar` },
            },
          });
        }
      }

      // Syntax/compile errors in Red
      if (validationErrors.length > 0) {
        for (const err of validationErrors) {
          newDecorations.push({
            range: new monaco.Range(err.line, 1, err.line, 1),
            options: {
              isWholeLine: true,
              className: 'asm-line-error',
              glyphMarginClassName: 'asm-glyph-error',
              hoverMessage: { value: `**Error:** ${err.message}` },
            },
          });
        }
        if (model) {
          monaco.editor.setModelMarkers(
            model,
            '8086asm',
            validationErrors.map(err => ({
              startLineNumber: err.line,
              startColumn: 1,
              endLineNumber: err.line,
              endColumn: model.getLineMaxColumn(Math.min(err.line, model.getLineCount())),
              message: err.message,
              severity: monaco.MarkerSeverity.Error,
            }))
          );
        }
      } else if (model) {
        monaco.editor.setModelMarkers(model, '8086asm', []);
      }

      // Last executed instruction in Green
      if (executedLine && executedLine > 0 && executedLine !== nextLine) {
        newDecorations.push({
          range: new monaco.Range(executedLine, 1, executedLine, 1),
          options: {
            isWholeLine: true,
            className: 'asm-line-executed',
            glyphMarginClassName: 'asm-glyph-executed',
            hoverMessage: {
              value: lastStep ? `**Ejecutada:** ${lastStep.explanation}` : 'Instrucción ejecutada',
            },
          },
        });
      }

      // Next instruction in Blue
      if (nextLine && nextLine > 0) {
        newDecorations.push({
          range: new monaco.Range(nextLine, 1, nextLine, 1),
          options: {
            isWholeLine: true,
            className: 'asm-line-next',
            glyphMarginClassName: 'asm-glyph-next',
            hoverMessage: { value: '**Próxima instrucción a ejecutar**' },
          },
        });
      }

      // Selected line (bidirectional sync with Machine Code panel)
      if (
        selectedLine &&
        selectedLine > 0 &&
        selectedLine !== nextLine &&
        selectedLine !== executedLine
      ) {
        newDecorations.push({
          range: new monaco.Range(selectedLine, 1, selectedLine, 1),
          options: {
            isWholeLine: true,
            className: 'asm-line-selected',
            hoverMessage: { value: 'Instrucción seleccionada (sincronizada con Código Máquina)' },
          },
        });
      }

      decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations);

      const focusLine = selectedLine || nextLine || executedLine;
      if (focusLine && focusLine > 0) {
        editor.revealLineInCenterIfOutsideViewport(focusLine);
      }
    }, [executedLine, nextLine, selectedLine, validationErrors, lastStep, breakpoints, editorMountedTick]);

    useEffect(() => {
      if (monacoRef.current) {
        monacoRef.current.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');
      }
    }, [theme]);

    const codeLines = code.split('\n');
    const errorLinesSet = new Set(validationErrors.map(e => e.line));
    const bpSet = new Set(breakpoints);
    const safeFontSize = Math.max(12, Math.min(20, fontSize));

    return (
      <div
        className={
          hideTitleBar
            ? 'bg-white dark:bg-slate-900 overflow-hidden flex flex-col h-full min-h-0 font-sans'
            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-full min-h-0 font-sans'
        }
      >
        {/* Editor Toolbar (hidden when controls live in WorkspacePanel header) */}
        {!hideTitleBar && (
        <div
          className={`bg-slate-50 dark:bg-[#0c1424] ${
            compact ? 'px-2 py-1' : 'p-2.5'
          } border-b border-slate-200 dark:border-cyan-500/20 flex flex-wrap items-center justify-between gap-1.5 shrink-0`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {!hideTitleBar && (
              <>
                <div
                  className={`${
                    compact ? 'p-1' : 'p-1.5'
                  } rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 shrink-0`}
                >
                  <Code2 className={compact ? 'w-4 h-4' : 'w-4 h-4'} aria-hidden="true" />
                </div>
                <h2 className="text-[14px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate">
                  <span className="truncate">{programTitle || 'Editor Assembly 8086'}</span>
                </h2>
              </>
            )}

            <span className="text-[11px] bg-cyan-100 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 px-1.5 py-0.5 rounded font-mono font-bold shrink-0 border border-cyan-500/20">
              ASM 8086
            </span>

            {hasUnsavedChanges && (
              <span
                className="text-[11px] bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/35 px-1.5 py-0.5 rounded font-semibold shrink-0"
                title="Cambios locales pendientes de ensamblar o descargar"
              >
                Modificado
              </span>
            )}

            {breakpoints.length > 0 && (
              <button
                type="button"
                onClick={onClearBreakpoints}
                className="inline-flex items-center gap-1 text-[11px] bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/35 px-1.5 py-0.5 rounded font-mono font-bold shrink-0 hover:bg-rose-500/25"
                title="Clic para limpiar todos los puntos de interrupción"
              >
                <CircleDot className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{breakpoints.length} BP</span>
              </button>
            )}

            {validationErrors.length > 0 && (
              <span className="flex items-center gap-1 text-[11px] bg-rose-500/15 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded font-semibold shrink-0">
                <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
                {validationErrors.length}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 flex-wrap">
            {!compact && (
              <button
                type="button"
                onClick={onOpenExamples}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-black font-semibold text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                title="Abrir biblioteca de ejemplos educativos"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>Ejemplos</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleImport}
              aria-label="Cargar archivo .asm local"
              className="flex items-center gap-1 px-2 py-0.5 text-[12px] rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Cargar archivo .asm local"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Cargar</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              aria-label="Descargar código ASM"
              className="flex items-center gap-1 px-2 py-0.5 text-[12px] rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Descargar código como archivo .asm"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Descargar</span>
            </button>

            <button
              type="button"
              onClick={onClear}
              aria-label="Limpiar editor ASM"
              className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
              title="Limpiar editor (pide confirmación si hay cambios sin guardar)"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        )}

        {/* Auto-recovered Draft Banner */}
        {recoverableDraft && onRestoreDraft && (
          <div className="px-2.5 py-1.5 bg-amber-500/15 border-b border-amber-500/35 flex flex-wrap items-center justify-between gap-2 text-[12px] text-amber-900 dark:text-amber-200 shrink-0">
            <span className="font-medium">
              Borrador recuperable disponible ({new Date(recoverableDraft.savedAt).toLocaleTimeString('es-ES')}).
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onRestoreDraft}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-[12px]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restaurar borrador</span>
              </button>
              {onDismissDraft && (
                <button
                  type="button"
                  onClick={onDismissDraft}
                  aria-label="Descartar borrador recuperable"
                  className="p-0.5 rounded hover:bg-amber-500/25"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Editor Content Area */}
        <div className={`relative flex-1 min-h-0 ${compact ? 'min-h-[140px]' : 'min-h-[260px]'}`}>
          {isMobile ? (
            <div className="flex flex-col h-full bg-[#090d16] text-slate-100 font-mono">
              <div className="flex items-center gap-1 p-1.5 bg-slate-900 border-b border-slate-800 overflow-x-auto text-[12px] no-scrollbar">
                {['MOV', 'IN', 'OUT', 'ADD', 'SUB', 'CMP', 'JMP', 'LOOP', 'AX', 'AL', 'DX', '[', ']', ',', ';'].map(
                  token => (
                    <button
                      key={token}
                      type="button"
                      onClick={() =>
                        insertToken(
                          token + (['MOV', 'IN', 'OUT', 'ADD', 'SUB', 'CMP', 'JMP', 'LOOP'].includes(token) ? ' ' : '')
                        )
                      }
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 font-bold shrink-0 border border-slate-700 active:scale-95"
                    >
                      {token}
                    </button>
                  )
                )}
              </div>

              <div className="relative flex-1 p-2 overflow-auto" style={{ fontSize: `${safeFontSize}px` }}>
                <div className="absolute inset-0 pointer-events-none p-2 font-mono leading-5">
                  {codeLines.map((_, idx) => {
                    const lineNum = idx + 1;
                    const isErr = errorLinesSet.has(lineNum);
                    const isNext = lineNum === nextLine;
                    const isExec = lineNum === executedLine;
                    const isBp = bpSet.has(lineNum);
                    return (
                      <div
                        key={idx}
                        className={`h-5 w-full ${
                          isErr
                            ? 'bg-rose-500/25 border-l-4 border-l-rose-500'
                            : isNext
                              ? 'bg-blue-500/25 border-l-4 border-l-blue-400'
                              : isExec
                                ? 'bg-emerald-500/20 border-l-4 border-l-emerald-400'
                                : isBp
                                  ? 'bg-rose-500/10 border-l-4 border-l-rose-400'
                                  : ''
                        }`}
                      />
                    );
                  })}
                </div>

                <div className="relative z-10 flex">
                  <div className="select-none text-right pr-2 text-slate-500 font-mono leading-5">
                    {codeLines.map((_, i) => {
                      const ln = i + 1;
                      const isBp = bpSet.has(ln);
                      return (
                        <button
                          key={ln}
                          type="button"
                          onClick={() => onToggleBreakpoint?.(ln)}
                          aria-label={`Alternar punto de interrupción en línea ${ln}`}
                          className={`block w-full text-right hover:text-rose-400 ${
                            isBp ? 'text-rose-400 font-black' : ''
                          }`}
                        >
                          {isBp ? '●' : ''}
                          {ln}
                        </button>
                      );
                    })}
                  </div>
                  <textarea
                    ref={textareaRef}
                    value={code}
                    onChange={e => onCodeChange(e.target.value)}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    aria-label="Editor de código ensamblador Intel 8086"
                    className="flex-1 bg-transparent resize-none outline-none font-mono text-slate-100 leading-5 caret-cyan-400 min-h-[240px]"
                    style={{ fontSize: `${safeFontSize}px` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <MonacoEditor
              height="100%"
              path={modelPath}
              keepCurrentModel
              language="8086asm"
              theme={theme === 'dark' ? '8086-dark' : 'vs'}
              value={code}
              onChange={val => onCodeChange(val ?? '')}
              onMount={handleEditorDidMount}
              options={{
                fontSize: safeFontSize,
                fontFamily: "'Fira Code', 'JetBrains Mono', Consolas, monospace",
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                lineNumbers: 'on',
                lineNumbersMinChars: 3,
                glyphMargin: true,
                renderLineHighlight: 'line',
                automaticLayout: true,
                tabSize: 4,
                suggestOnTriggerCharacters: true,
              }}
            />
          )}
        </div>

        {/* Live Instruction Highlighting & Step Explanation Bar */}
        <div
          className={`bg-slate-50 dark:bg-slate-950/90 border-t border-slate-200 dark:border-slate-800 ${
            compact ? 'px-2 py-1 text-[12px]' : 'px-3 py-2 text-[12px]'
          } flex flex-col gap-1 shrink-0`}
        >
          {lastStep ? (
            compact ? (
              <div className="flex items-center justify-between gap-2 truncate">
                <div className="flex items-center gap-1 min-w-0 truncate">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                    L{lastStep.line}:
                  </span>
                  <code className="font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                    {lastStep.instructionText}
                  </code>
                </div>
                {nextLine && nextInstructionText && (
                  <div className="flex items-center gap-1 min-w-0 shrink-0">
                    <Play className="w-3 h-3 text-blue-500 fill-current shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-blue-600 dark:text-blue-400">L{nextLine}:</span>
                    <code className="font-mono text-slate-700 dark:text-slate-300 max-w-[135px] truncate">
                      {nextInstructionText}
                    </code>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      Ejecutada (L{lastStep.line}):
                    </span>
                    <code className="font-mono font-bold text-slate-900 dark:text-slate-100 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                      {lastStep.instructionText}
                    </code>
                  </div>

                  {nextLine && nextInstructionText && (
                    <div className="flex items-center gap-1.5">
                      <Play className="w-3.5 h-3.5 text-blue-500 fill-current shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        Siguiente (L{nextLine}):
                      </span>
                      <code className="font-mono text-slate-700 dark:text-slate-300 bg-blue-500/10 px-1.5 py-0.5 rounded">
                        {nextInstructionText}
                      </code>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[12px] text-slate-600 dark:text-slate-300">
                  <span>{lastStep.explanation}</span>
                  {lastStep.affectedRegisters.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap font-mono">
                      {lastStep.affectedRegisters.map(d => (
                        <span
                          key={d.register}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold"
                        >
                          {d.register}:{' '}
                          <span className="line-through opacity-60">{toHex(d.oldValue, 4)}</span>
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                          {toHex(d.newValue, 4)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          ) : (
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              <div className="flex items-center gap-2 font-mono shrink-0">
                <span>{codeLines.length} líneas</span>
                <span className="hidden 2xl:inline">Clic margen = Breakpoint</span>
              </div>
              {nextLine && nextInstructionText ? (
                <div className="flex items-center gap-1 min-w-0 truncate">
                  <Play className="w-3 h-3 text-blue-500 fill-current shrink-0" aria-hidden="true" />
                  <span className="font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                    L{nextLine}:
                  </span>
                  <code className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-blue-500/10 px-1.5 py-0 rounded truncate">
                    {nextInstructionText}
                  </code>
                </div>
              ) : (
                <span className="truncate">Listo para ensamblar y ejecutar (8086)</span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);

AsmEditor.displayName = 'AsmEditor';
