/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: ExamplesModal - Educational Examples Picker with Explanations & Objectives
 */

import React, { useState } from 'react';
import { EXAMPLE_PROGRAMS, ExampleProgram } from '../../services/ExamplePrograms';
import { X, BookOpen, Check, Play, Search, Target } from 'lucide-react';

interface ExamplesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectExample: (exampleId: string) => void;
}

export const ExamplesModal: React.FC<ExamplesModalProps> = ({
  isOpen,
  onClose,
  onSelectExample,
}) => {
  const [selectedExample, setSelectedExample] = useState<ExampleProgram>(EXAMPLE_PROGRAMS[0]);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  if (!isOpen) return null;

  const filteredExamples = EXAMPLE_PROGRAMS.filter(ex => {
    const matchesCategory = categoryFilter === 'all' || ex.category === categoryFilter;
    const matchesSearch =
      ex.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ex.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleLoad = () => {
    onSelectExample(selectedExample.id);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm font-sans">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Biblioteca de Ejemplos Educativos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Programas estructurados y explicados para comprender la arquitectura del 8086
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs">
          {/* Categories */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {['all', 'Aritmética', 'Lógica y Saltos', 'Memoria y Pila', 'Avanzado'].map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-lg transition-colors font-medium whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-cyan-500 text-black font-bold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {cat === 'all' ? 'Todos los ejemplos' : cat}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar ejemplo..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-cyan-500 w-48"
            />
          </div>
        </div>

        {/* Modal Main Body: 2 columns */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* Left Column: Examples list */}
          <div className="md:col-span-5 border-r border-slate-200 dark:border-slate-800 p-3 overflow-y-auto max-h-[50vh] md:max-h-none flex flex-col gap-1.5">
            {filteredExamples.map(ex => {
              const isSelected = ex.id === selectedExample.id;
              return (
                <button
                  key={ex.id}
                  onClick={() => setSelectedExample(ex)}
                  className={`p-2.5 rounded-xl text-left transition-all border ${
                    isSelected
                      ? 'border-cyan-500/80 bg-cyan-500/10 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400">
                      {ex.category}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-cyan-500" />}
                  </div>
                  <h3 className="font-bold text-xs text-slate-900 dark:text-slate-100 mb-1">
                    {ex.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {ex.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Right Column: Example Preview & Learning Objectives */}
          <div className="md:col-span-7 p-4 overflow-y-auto flex flex-col gap-3.5 bg-slate-50/50 dark:bg-slate-950/30">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
                  {selectedExample.category}
                </span>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {selectedExample.title}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {selectedExample.description}
              </p>
            </div>

            {/* Learning Objectives */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 mb-2">
                <Target className="w-3.5 h-3.5 text-cyan-500" />
                <span>Objetivos de Aprendizaje:</span>
              </h4>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc list-inside">
                {selectedExample.learningObjectives.map((obj, i) => (
                  <li key={i}>{obj}</li>
                ))}
              </ul>
            </div>

            {/* Code Preview */}
            <div className="flex-1 flex flex-col">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1 font-mono">
                Código Ensamblador:
              </span>
              <pre className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#090d16] text-slate-200 font-mono text-xs overflow-auto max-h-48 leading-relaxed">
                {selectedExample.code}
              </pre>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
            Selecciona un ejemplo y cárgalo directamente en el editor interactivo.
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleLoad}
              className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-black font-bold text-xs shadow-sm transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Cargar en el Editor</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
