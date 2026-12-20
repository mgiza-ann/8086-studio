/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: AsmEditor - Dual Mode (Monaco Desktop + Touch Mobile) with Executed/Next Highlighting & Live Step Tracker
 */

import React, { useRef, useEffect } from 'react';
import MonacoEditor, { OnMount } from '@monaco-editor/react';
import { AsmFileService } from '../../services/AsmFileService';
import { HistoryStep } from '../../models/HistoryStep';
import { ParseError } from '../../core/Parser';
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
} from 'lucide-react';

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
  programTitle?: string;
  exportFileName?: string;
  onCodeChange: (newCode: string) => void;
  onSelectLine?: (line: number) => void;
  onOpenExamples: () => void;
  onClear: () => void;
}

export const AsmEditor: React.FC<AsmEditorProps> = ({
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
  programTitle,
  exportFileName = 'programa_8086.asm',
  onCodeChange,
  onSelectLine,
  onOpenExamples,
  onClear,
}) => {
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onSelectLineRef = useRef(onSelectLine);
  onSelectLineRef.current = onSelectLine;

  const handleImport = async () => {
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

    if (!monaco.languages.getLanguages().some((l: any) => l.id === '8086asm')) {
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
        provideCompletionItems: () => {
          const suggestions = [
            ...['MOV', 'IN', 'OUT', 'ADD', 'SUB', 'MUL', 'DIV', 'INC', 'DEC', 'CMP', 'TEST', 'AND', 'OR', 'XOR', 'JMP', 'JE', 'JNE', 'JZ', 'JNZ', 'JA', 'JB', 'JL', 'JG', 'LOOP', 'PUSH', 'POP', 'CALL', 'RET', 'INT', 'LEA', 'XCHG', 'HLT'].map(k => ({
              label: k,
              kind: monaco.languages.CompletionItemKind.Keyword,
              insertText: k,
              documentation: `Instrucción Intel 8086 ${k}`,
            })),
            ...['AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL', 'SP', 'BP', 'SI', 'DI'].map(r => ({
              label: r,
              kind: monaco.languages.CompletionItemKind.Variable,
              insertText: r,
              documentation: `Registro Intel 8086 ${r}`,
            })),
          ];
          return { suggestions };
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
        'editorLineNumber.foreground': '#334155',
        'editorLineNumber.activeForeground': '#38bdf8',
        'editor.lineHighlightBackground': '#1e293b35',
        'editorGutter.background': '#090d16',
      },
    });

    monaco.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');

    editor.onDidChangeCursorPosition((e: any) => {
      if (e?.position?.lineNumber) {
        onSelectLineRef.current?.(e.position.lineNumber);
      }
    });
  };

  // Update decorations: Executed (Green), Next (Blue), Errors (Red) + Monaco diagnostic markers
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    const model = editor.getModel();

    const newDecorations: any[] = [];

    // Highlight syntax/compile errors in Red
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

    // Highlight last executed instruction in Green
    if (executedLine && executedLine > 0 && executedLine !== nextLine) {
      newDecorations.push({
        range: new monaco.Range(executedLine, 1, executedLine, 1),
        options: {
          isWholeLine: true,
          className: 'asm-line-executed',
          glyphMarginClassName: 'asm-glyph-executed',
          hoverMessage: { value: lastStep ? `**Ejecutada:** ${lastStep.explanation}` : 'Instrucción ejecutada' },
        },
      });
    }

    // Highlight next instruction in Blue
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

    // Highlight selected line (bidirectional sync with Machine Code panel)
    if (selectedLine && selectedLine > 0 && selectedLine !== nextLine && selectedLine !== executedLine) {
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
  }, [executedLine, nextLine, selectedLine, validationErrors, lastStep]);

  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');
    }
  }, [theme]);

  const codeLines = code.split('\n');
  const errorLinesSet = new Set(validationErrors.map(e => e.line));

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-full font-sans">
      {/* Editor Toolbar */}
      <div className={`bg-slate-50 dark:bg-[#0c1424] ${compact ? 'px-2.5 py-1.5' : 'p-2.5'} border-b border-slate-200 dark:border-cyan-500/20 flex flex-wrap items-center justify-between gap-1.5`}>
        <div className="flex items-center gap-2 min-w-0">
          <div className={`${compact ? 'p-1' : 'p-1.5'} rounded-lg bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 shrink-0`}>
            <Code2 className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
          </div>
          <div className="min-w-0">
            <h2 className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 truncate`}>
              <span className="truncate">{programTitle || 'Editor Assembly 8086'}</span>
              <span className="text-[10px] bg-cyan-100 dark:bg-cyan-950/80 text-cyan-700 dark:text-cyan-300 px-1.5 py-0.2 rounded font-mono shrink-0 border border-cyan-500/20">
                ASM 8086
              </span>
              {validationErrors.length > 0 && (
                <span className="flex items-center gap-1 text-[10px] bg-rose-500/15 text-rose-600 dark:text-rose-400 px-1.5 py-0.5 rounded font-semibold shrink-0">
                  <AlertCircle className="w-3 h-3" />
                  {validationErrors.length}
                </span>
              )}
            </h2>
          </div>
        </div>

        {/* Single Examples Button + Import + Export + Clear */}
        <div className="flex items-center gap-1 flex-wrap">
          {!compact && (
            <button
              onClick={onOpenExamples}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-black font-semibold text-xs shadow-sm transition-colors"
              title="Abrir biblioteca de ejemplos educativos"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Ejemplos</span>
            </button>
          )}

          <button
            onClick={handleImport}
            className={`flex items-center gap-1 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors`}
            title="Cargar archivo .asm local"
          >
            <Upload className="w-3 h-3" />
            <span className="hidden sm:inline">Cargar</span>
          </button>

          <button
            onClick={handleExport}
            className={`flex items-center gap-1 ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-medium transition-colors`}
            title="Descargar código como archivo .asm"
          >
            <Download className="w-3 h-3" />
            <span className="hidden sm:inline">Descargar</span>
          </button>

          <button
            onClick={onClear}
            className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-500 hover:text-rose-600 transition-colors"
            title="Limpiar editor"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Editor Content Area */}
      <div className={`relative flex-1 ${compact ? 'min-h-[165px]' : 'min-h-[280px] sm:min-h-[340px]'}`}>
        {isMobile ? (
          <div className="flex flex-col h-full bg-[#090d16] text-slate-100 font-mono text-xs">
            <div className="flex items-center gap-1 p-1.5 bg-slate-900 border-b border-slate-800 overflow-x-auto text-[11px] no-scrollbar">
              {['MOV', 'ADD', 'SUB', 'CMP', 'JMP', 'LOOP', 'AX', 'BX', 'CX', 'DX', '[', ']', ',', ';'].map(token => (
                <button
                  key={token}
                  onClick={() => insertToken(token + (['MOV', 'ADD', 'SUB', 'CMP', 'JMP', 'LOOP'].includes(token) ? ' ' : ''))}
                  className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400 font-bold shrink-0 border border-slate-700 active:scale-95"
                >
                  {token}
                </button>
              ))}
            </div>

            <div className="relative flex-1 p-2 overflow-auto">
              <div className="absolute inset-0 pointer-events-none p-2 font-mono text-xs leading-5">
                {codeLines.map((_, idx) => {
                  const lineNum = idx + 1;
                  const isErr = errorLinesSet.has(lineNum);
                  const isNext = lineNum === nextLine;
                  const isExec = lineNum === executedLine;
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
                          : ''
                      }`}
                    />
                  );
                })}
              </div>

              <div className="relative z-10 flex">
                <div className="select-none text-right pr-2 text-slate-600 font-mono text-xs leading-5">
                  {codeLines.map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                </div>
                <textarea
                  ref={textareaRef}
                  value={code}
                  onChange={e => onCodeChange(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoComplete="off"
                  autoCorrect="off"
                  className="flex-1 bg-transparent resize-none outline-none font-mono text-xs text-slate-100 leading-5 caret-cyan-400 min-h-[260px]"
                />
              </div>
            </div>
          </div>
        ) : (
          <MonacoEditor
            height="100%"
            language="8086asm"
            theme={theme === 'dark' ? '8086-dark' : 'vs'}
            value={code}
            onChange={(val) => onCodeChange(val || '')}
            onMount={handleEditorDidMount}
            options={{
              fontSize: 13,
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
      <div className={`bg-slate-50 dark:bg-slate-950/90 border-t border-slate-200 dark:border-slate-800 ${compact ? 'px-2 py-1 text-[10.5px]' : 'px-3 py-2 text-xs'} flex flex-col gap-1 shrink-0`}>
        {lastStep ? (
          compact ? (
            <div className="flex items-center justify-between gap-1.5 truncate">
              <div className="flex items-center gap-1 min-w-0 truncate">
                <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">L{lastStep.line}:</span>
                <code className="font-mono font-bold text-slate-900 dark:text-slate-100 truncate">
                  {lastStep.instructionText}
                </code>
              </div>
              {nextLine && nextInstructionText && (
                <div className="flex items-center gap-1 min-w-0 shrink-0">
                  <Play className="w-2.5 h-2.5 text-blue-500 fill-current shrink-0" />
                  <span className="font-semibold text-blue-600 dark:text-blue-400">L{nextLine}:</span>
                  <code className="font-mono text-slate-700 dark:text-slate-300 max-w-[115px] truncate">
                    {nextInstructionText}
                  </code>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Ejecutada (L{lastStep.line}):
                  </span>
                  <code className="font-mono font-bold text-slate-900 dark:text-slate-100 bg-emerald-500/10 px-1.5 py-0.2 rounded">
                    {lastStep.instructionText}
                  </code>
                </div>

                {nextLine && nextInstructionText && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <Play className="w-3 h-3 text-blue-500 fill-current shrink-0" />
                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                      Siguiente (L{nextLine}):
                    </span>
                    <code className="font-mono text-slate-700 dark:text-slate-300 bg-blue-500/10 px-1.5 py-0.2 rounded">
                      {nextInstructionText}
                    </code>
                  </div>
                )}
              </div>

              {/* Brief explanation + changed registers inline */}
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                <span>{lastStep.explanation}</span>
                {lastStep.affectedRegisters.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap font-mono">
                    {lastStep.affectedRegisters.map(d => (
                      <span
                        key={d.register}
                        className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold"
                      >
                        {d.register}: <span className="line-through opacity-60">{toHex(d.oldValue, 4)}</span>
                        <ArrowRight className="w-2.5 h-2.5" />
                        {toHex(d.newValue, 4)}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-3 font-mono">
              <span>{codeLines.length} líneas</span>
              <span>{code.length} caracteres</span>
            </div>
            {nextLine && nextInstructionText ? (
              <div className="flex items-center gap-1.5">
                <Play className="w-3 h-3 text-blue-500 fill-current" />
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  Próxima (L{nextLine}):
                </span>
                <code className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-blue-500/10 px-1.5 py-0.2 rounded">
                  {nextInstructionText}
                </code>
              </div>
            ) : (
              <span>Listo para escribir y ejecutar código ensamblador Intel 8086</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
