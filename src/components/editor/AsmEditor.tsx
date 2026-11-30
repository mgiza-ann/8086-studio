/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: AsmEditor - Dual Mode (Monaco Editor for Desktop + Responsive Touch-Enhanced Mobile Editor)
 */

import React, { useRef, useEffect } from 'react';
import MonacoEditor, { OnMount } from '@monaco-editor/react';
import { AsmFileService } from '../../services/AsmFileService';
import {
  Upload,
  Download,
  BookOpen,
  Trash2,
  Code2,
  CheckCircle,
  FileCode,
} from 'lucide-react';

interface AsmEditorProps {
  code: string;
  currentLine: number | null;
  nextLine: number | null;
  theme: 'dark' | 'light';
  isMobile: boolean;
  onCodeChange: (newCode: string) => void;
  onOpenExamples: () => void;
  onClear: () => void;
  onValidate: () => void;
}

export const AsmEditor: React.FC<AsmEditorProps> = ({
  code,
  currentLine,
  nextLine,
  theme,
  isMobile,
  onCodeChange,
  onOpenExamples,
  onClear,
  onValidate,
}) => {
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<any>(null);
  const decorationsRef = useRef<string[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // File import
  const handleImport = async () => {
    try {
      const fileData = await AsmFileService.importFile();
      if (fileData) {
        onCodeChange(fileData.content);
      }
    } catch (err) {
      alert('Error al cargar archivo.');
    }
  };

  // File export
  const handleExport = () => {
    AsmFileService.exportFile(code, 'programa_8086.asm');
  };

  // Quick insertion bar on mobile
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

  // Configure Monaco Editor
  const handleEditorDidMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Register 8086 language if not already registered
    if (!monaco.languages.getLanguages().some((l: any) => l.id === '8086asm')) {
      monaco.languages.register({ id: '8086asm' });

      monaco.languages.setMonarchTokensProvider('8086asm', {
        defaultToken: '',
        ignoreCase: true,
        keywords: [
          'MOV', 'XCHG', 'LEA', 'ADD', 'ADC', 'SUB', 'SBB', 'MUL', 'IMUL', 'DIV', 'IDIV',
          'INC', 'DEC', 'NEG', 'AND', 'OR', 'XOR', 'NOT', 'TEST', 'CMP', 'JMP', 'JE', 'JZ',
          'JNE', 'JNZ', 'JC', 'JB', 'JNC', 'JA', 'JBE', 'JG', 'JL', 'JGE', 'JLE', 'LOOP',
          'LOOPE', 'LOOPNE', 'PUSH', 'POP', 'CALL', 'RET', 'SHL', 'SAL', 'SHR', 'SAR', 'ROL',
          'ROR', 'NOP', 'HLT', 'CLC', 'STC', 'CLI', 'STI', 'CLD', 'STD', 'DB', 'DW', 'ORG',
          'BYTE', 'WORD', 'PTR'
        ],
        registers: [
          'AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'CH', 'CL', 'DH', 'DL',
          'CS', 'DS', 'SS', 'ES', 'SP', 'BP', 'SI', 'DI', 'IP'
        ],
        tokenizer: {
          root: [
            [/;.*$/, 'comment'],
            [/^[a-zA-Z_@.][a-zA-Z0-9_@.]*:/, 'type.identifier'],
            [/[a-zA-Z_@.][a-zA-Z0-9_@.]*/, {
              cases: {
                '@keywords': 'keyword',
                '@registers': 'variable.predefined',
                '@default': 'identifier'
              }
            }],
            [/0[xX][0-9a-fA-F]+/, 'number.hex'],
            [/[0-9][0-9a-fA-F]*[hH]/, 'number.hex'],
            [/[01]+[bB]/, 'number.binary'],
            [/\d+/, 'number'],
            [/'[^']*'/, 'string'],
            [/"[^"]*"/, 'string'],
            [/[[\]]/, 'delimiter.bracket'],
            [/[,:]/, 'delimiter']
          ]
        }
      });

      // Autocomplete completion provider
      monaco.languages.registerCompletionItemProvider('8086asm', {
        provideCompletionItems: (model: any, position: any) => {
          const suggestions = [
            ...['MOV', 'ADD', 'SUB', 'INC', 'DEC', 'CMP', 'JMP', 'JE', 'JNE', 'LOOP', 'PUSH', 'POP', 'CALL', 'RET', 'HLT'].map(k => ({
              label: k,
              kind: monaco.languages.CompletionItemKind.Keyword,
              insertText: k,
              documentation: `Instrucción Intel 8086 ${k}`
            })),
            ...['AX', 'BX', 'CX', 'DX', 'AH', 'AL', 'BH', 'BL', 'SP', 'BP', 'SI', 'DI'].map(r => ({
              label: r,
              kind: monaco.languages.CompletionItemKind.Variable,
              insertText: r,
              documentation: `Registro Intel 8086 ${r}`
            }))
          ];
          return { suggestions };
        }
      });
    }

    // Custom dark theme for 8086 Studio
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
        { token: 'type.identifier', foreground: 'e879f9', fontStyle: 'bold' }
      ],
      colors: {
        'editor.background': '#090d16',
        'editorLineNumber.foreground': '#334155',
        'editorLineNumber.activeForeground': '#38bdf8',
        'editor.lineHighlightBackground': '#1e293b40',
        'editorGutter.background': '#090d16',
      }
    });

    monaco.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');
  };

  // Update line highlight decorations for next instruction (Blue) and executed line
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    const newDecorations: any[] = [];

    if (nextLine && nextLine > 0) {
      newDecorations.push({
        range: new monaco.Range(nextLine, 1, nextLine, 1),
        options: {
          isWholeLine: true,
          className: 'bg-blue-500/20 border-l-4 border-l-blue-500',
          glyphMarginClassName: 'text-blue-400 font-bold',
        }
      });
    }

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations);

    // Auto-scroll to visible line
    if (nextLine && nextLine > 0) {
      editor.revealLineInCenterIfOutsideViewport(nextLine);
    }
  }, [nextLine, currentLine]);

  // Update Monaco theme on theme switch
  useEffect(() => {
    if (monacoRef.current) {
      monacoRef.current.editor.setTheme(theme === 'dark' ? '8086-dark' : 'vs');
    }
  }, [theme]);

  // Split lines for mobile editor
  const codeLines = code.split('\n');

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm flex flex-col h-full font-sans">
      {/* Editor Toolbar */}
      <div className="bg-slate-50 dark:bg-slate-950 p-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Code2 className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <span>Editor Ensamblador 8086</span>
              <span className="text-[10px] bg-blue-100 dark:bg-blue-950/80 text-blue-600 dark:text-blue-400 px-1.5 py-0.2 rounded font-mono">
                ASM
              </span>
            </h2>
          </div>
        </div>

        {/* Action Buttons: Examples, Import, Export, Clear, Validate */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Library of Examples Button */}
          <button
            onClick={onOpenExamples}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-black font-semibold text-xs shadow-sm transition-colors"
            title="Abrir biblioteca de ejemplos educativos"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Ejemplos</span>
          </button>

          {/* Import ASM */}
          <button
            onClick={handleImport}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors"
            title="Cargar archivo .asm local"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cargar</span>
          </button>

          {/* Export / Download ASM */}
          <button
            onClick={handleExport}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium transition-colors"
            title="Descargar código como archivo .asm"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Descargar</span>
          </button>

          {/* Clear Editor */}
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
      <div className="relative flex-1 min-h-[360px] sm:min-h-[460px]">
        {isMobile ? (
          /* Mobile Friendly Touch Code Editor */
          <div className="flex flex-col h-full bg-[#090d16] text-slate-100 font-mono text-xs">
            {/* Quick Mobile Touch Insert Bar */}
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

            {/* Mobile Code Area with Line Highlighting */}
            <div className="relative flex-1 p-2 overflow-auto">
              {/* Overlay Line Highlights */}
              <div className="absolute inset-0 pointer-events-none p-2 font-mono text-xs leading-5">
                {codeLines.map((_, idx) => {
                  const lineNum = idx + 1;
                  const isNext = lineNum === nextLine;
                  return (
                    <div
                      key={idx}
                      className={`h-5 w-full ${
                        isNext ? 'bg-blue-500/25 border-l-4 border-l-blue-400' : ''
                      }`}
                    />
                  );
                })}
              </div>

              {/* Native Mobile Textarea with line numbers */}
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
                  className="flex-1 bg-transparent resize-none outline-none font-mono text-xs text-slate-100 leading-5 caret-cyan-400 min-h-[300px]"
                />
              </div>
            </div>
          </div>
        ) : (
          /* Desktop Monaco Editor */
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
              renderLineHighlight: 'all',
              automaticLayout: true,
              tabSize: 4,
              suggestOnTriggerCharacters: true,
            }}
          />
        )}
      </div>

      {/* Editor Footer Info Bar */}
      <div className="bg-slate-50 dark:bg-slate-950 px-3 py-1.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono">
        <div className="flex items-center gap-3">
          <span>{codeLines.length} líneas</span>
          <span>{code.length} caracteres</span>
        </div>
        <div className="flex items-center gap-2">
          {nextLine && (
            <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              Próxima: Línea {nextLine}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
