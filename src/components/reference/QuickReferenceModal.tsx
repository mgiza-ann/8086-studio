/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: QuickReferenceModal - Interactive Reference for Intel 8086 Instructions, Registers & Addressing Modes
 */

import React, { useState } from 'react';
import { X, BookOpen, Layers, Cpu, Flag, Compass, AlertCircle } from 'lucide-react';

interface QuickReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickReferenceModal: React.FC<QuickReferenceModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<'instructions' | 'registers' | 'addressing' | 'flags' | 'limitations'>('instructions');

  if (!isOpen) return null;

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
                Guía y Referencia Rápida — Intel 8086
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Arquitectura, repertorio de instrucciones, modos de direccionamiento y banderas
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

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 p-2 bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 overflow-x-auto text-xs font-medium">
          <button
            onClick={() => setActiveTab('instructions')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'instructions'
                ? 'bg-cyan-500 text-black font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Instrucciones</span>
          </button>

          <button
            onClick={() => setActiveTab('registers')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'registers'
                ? 'bg-cyan-500 text-black font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Registros</span>
          </button>

          <button
            onClick={() => setActiveTab('addressing')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'addressing'
                ? 'bg-cyan-500 text-black font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Direccionamiento</span>
          </button>

          <button
            onClick={() => setActiveTab('flags')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'flags'
                ? 'bg-cyan-500 text-black font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>Banderas (FLAGS)</span>
          </button>

          <button
            onClick={() => setActiveTab('limitations')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors ${
              activeTab === 'limitations'
                ? 'bg-amber-500 text-black font-bold shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Limitaciones del Simulador</span>
          </button>
        </div>

        {/* Tab Body */}
        <div className="p-4 overflow-y-auto flex-1 text-xs text-slate-700 dark:text-slate-300">
          {activeTab === 'instructions' && (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="font-bold text-sm text-cyan-600 dark:text-cyan-400 mb-2">
                  1. Transferencia de Datos
                </h3>
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left font-mono">
                    <thead className="bg-slate-100 dark:bg-slate-950 font-bold">
                      <tr>
                        <th className="p-2">Mnemónico</th>
                        <th className="p-2">Sintaxis</th>
                        <th className="p-2">Descripción</th>
                        <th className="p-2">Banderas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">MOV</td>
                        <td className="p-2">MOV dest, src</td>
                        <td className="p-2 font-sans">Copia el contenido del origen al destino.</td>
                        <td className="p-2 text-slate-400">Ninguna</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">XCHG</td>
                        <td className="p-2">XCHG op1, op2</td>
                        <td className="p-2 font-sans">Intercambia los valores entre dos operandos.</td>
                        <td className="p-2 text-slate-400">Ninguna</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">LEA</td>
                        <td className="p-2">LEA reg16, [mem]</td>
                        <td className="p-2 font-sans">Carga la dirección efectiva (offset) en un registro.</td>
                        <td className="p-2 text-slate-400">Ninguna</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sm text-cyan-600 dark:text-cyan-400 mb-2">
                  2. Operaciones Aritméticas
                </h3>
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left font-mono">
                    <thead className="bg-slate-100 dark:bg-slate-950 font-bold">
                      <tr>
                        <th className="p-2">Mnemónico</th>
                        <th className="p-2">Sintaxis</th>
                        <th className="p-2">Descripción</th>
                        <th className="p-2">Banderas</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">ADD / ADC</td>
                        <td className="p-2">ADD dest, src</td>
                        <td className="p-2 font-sans">Suma normal / Suma con acarreo (ADC).</td>
                        <td className="p-2 text-amber-500">CF, AF, ZF, SF, PF, OF</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">SUB / SBB</td>
                        <td className="p-2">SUB dest, src</td>
                        <td className="p-2 font-sans">Resta / Resta con préstamo (SBB).</td>
                        <td className="p-2 text-amber-500">CF, AF, ZF, SF, PF, OF</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">INC / DEC</td>
                        <td className="p-2">INC dest / DEC dest</td>
                        <td className="p-2 font-sans">Incrementa / Decrementa en 1 (¡No altera CF!).</td>
                        <td className="p-2 text-amber-500">AF, ZF, SF, PF, OF</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">MUL / IMUL</td>
                        <td className="p-2">MUL src</td>
                        <td className="p-2 font-sans">Multiplicación sin signo / con signo (resultado en AX o DX:AX).</td>
                        <td className="p-2 text-amber-500">CF, OF</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">DIV / IDIV</td>
                        <td className="p-2">DIV src</td>
                        <td className="p-2 font-sans">División sin signo / con signo (cociente y residuo).</td>
                        <td className="p-2 text-slate-400">Indefinidas</td>
                      </tr>
                      <tr>
                        <td className="p-2 font-bold text-cyan-600 dark:text-cyan-400">CMP</td>
                        <td className="p-2">CMP dest, src</td>
                        <td className="p-2 font-sans">Resta virtual sin modificar registros, actualiza FLAGS.</td>
                        <td className="p-2 text-amber-500">CF, AF, ZF, SF, PF, OF</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-sm text-cyan-600 dark:text-cyan-400 mb-2">
                  3. Saltos y Control de Flujo
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono">
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JMP target:</span> Salto incondicional
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JE / JZ target:</span> Salta si ZF = 1 (iguales o cero)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JNE / JNZ target:</span> Salta si ZF = 0 (no iguales)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JC / JB target:</span> Salta si CF = 1 (menor sin signo)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JA target:</span> Salta si CF = 0 y ZF = 0 (mayor sin signo)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JG target:</span> Salta si ZF = 0 y SF == OF (mayor con signo)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">JL target:</span> Salta si SF != OF (menor con signo)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">LOOP target:</span> Decrementa CX; salta si CX != 0
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">CALL / RET:</span> Llamada y retorno de subrutina (usando pila)
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-cyan-600 dark:text-cyan-400">PUSH / POP:</span> Apila / desapila palabras de 16 bits
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'registers' && (
            <div className="flex flex-col gap-3 font-mono">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <h4 className="font-bold text-cyan-600 dark:text-cyan-400 font-sans mb-1">
                  Registros Generales (16 bits) y sus mitades de 8 bits:
                </h4>
                <p className="font-sans text-xs text-slate-600 dark:text-slate-400 mb-2">
                  Los registros AX, BX, CX y DX pueden accederse como registros completos de 16 bits, o independientemente como dos registros de 8 bits: el byte alto (H) y el byte bajo (L).
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>• AX = [ AH (bits 15-8) | AL (bits 7-0) ] : Acumulador</div>
                  <div>• BX = [ BH (bits 15-8) | BL (bits 7-0) ] : Base</div>
                  <div>• CX = [ CH (bits 15-8) | CL (bits 7-0) ] : Contador</div>
                  <div>• DX = [ DH (bits 15-8) | DL (bits 7-0) ] : Datos</div>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-sans">
                <h4 className="font-bold text-cyan-600 dark:text-cyan-400 mb-1">
                  Segmentación de Memoria y Registros de Segmento:
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 mb-2">
                  El 8086 posee un bus de direcciones de 20 bits (permite direccionar 1 MiB de memoria). La dirección física se calcula según la fórmula:
                </p>
                <div className="p-2 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono font-bold text-center">
                  Dirección Física = (Segmento × 16) + Desplazamiento (Offset)
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2 font-mono text-xs">
                  <div>• CS: Code Segment (Código ejecutable, apunta con IP)</div>
                  <div>• DS: Data Segment (Datos y variables)</div>
                  <div>• SS: Stack Segment (Segmento de la pila, apunta con SP/BP)</div>
                  <div>• ES: Extra Segment (Segmento adicional para cadenas)</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'addressing' && (
            <div className="flex flex-col gap-3 font-sans">
              <h4 className="font-bold text-sm text-cyan-600 dark:text-cyan-400">
                Modos de Direccionamiento Válidos en Intel 8086:
              </h4>
              <div className="space-y-2 font-mono text-xs">
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 font-sans">1. Inmediato:</span> El dato está en la instrucción.
                  <div className="text-slate-500">Ejemplo: MOV AX, 1234H</div>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 font-sans">2. Por Registro:</span> Operación directa entre registros.
                  <div className="text-slate-500">Ejemplo: MOV AX, BX</div>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 font-sans">3. Directo:</span> Dirección en memoria explícita.
                  <div className="text-slate-500">Ejemplo: MOV AX, [0100H]</div>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 font-sans">4. Indirecto por Registro:</span> [BX], [BP], [SI], [DI].
                  <div className="text-slate-500">Ejemplo: MOV AX, [BX]</div>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-cyan-600 dark:text-cyan-400 font-sans">5. Base + Índice + Desplazamiento:</span> Combinación permitida por 8086.
                  <div className="text-slate-500">Ejemplo: MOV AX, [BX+SI+4] o [BP+DI-2]</div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'flags' && (
            <div className="flex flex-col gap-2 font-sans">
              <h4 className="font-bold text-sm text-cyan-600 dark:text-cyan-400 mb-1">
                Banderas de Condición (Status Flags) y Control:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">CF (Carry Flag, bit 0):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Indica acarreo o préstamo en operaciones sin signo.</p>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">PF (Parity Flag, bit 2):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Se activa si los 8 bits inferiores contienen un número par de bits 1.</p>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">AF (Auxiliary Carry, bit 4):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Acarreo de nibble bajo a alto (aritmética BCD).</p>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">ZF (Zero Flag, bit 6):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Se activa cuando el resultado de la operación es 0.</p>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">SF (Sign Flag, bit 7):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Igual al bit más significativo (1 = número negativo en complemento a dos).</p>
                </div>
                <div className="p-2 rounded border border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-amber-500 font-mono">OF (Overflow Flag, bit 11):</span>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">Indica desbordamiento en operaciones con signo.</p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'limitations' && (
            <div className="flex flex-col gap-3 font-sans">
              <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
                <h4 className="font-bold text-sm flex items-center gap-1.5 mb-1">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span>Transparencia y Limitaciones Reales del Simulador</span>
                </h4>
                <p className="text-xs leading-relaxed">
                  Conforme a los requerimientos de rigor pedagógico, se documentan las características y delimitaciones técnicas de este simulador:
                </p>
              </div>

              <div className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  <strong>1. Intérprete de código fuente con estimación de offset de IP:</strong> El simulador analiza e interpreta directamente las sentencias ensambladoras en el navegador web sin invocar un compilador binario externo. Para garantizar un comportamiento auténtico, el registro <strong>IP (Instruction Pointer)</strong> no muestra números de línea arbitrarios; en su lugar, calcula y avanza los desplazamientos de bytes reales en el segmento de código (CS) según las longitudes de instrucción típicas del 8086 (1 a 4 bytes por instrucción).
                </p>
                <p>
                  <strong>2. Restricción al repertorio 8086:</strong> Solo se admiten instrucciones pertenecientes al procesador Intel 8086 original. Instrucciones de procesadores posteriores (como 80286, 80386 o x86-64 como `POPA`, `ENTER`, `LEAVE` o registros de 32 bits `EAX`) no son admitidas intencionalmente para preservar la fidelidad pedagógica.
                </p>
                <p>
                  <strong>3. Memoria de 1 MiB y Pila:</strong> Se implementa el espacio completo de direccionamiento físico de 1,048,576 bytes con almacenamiento little-endian. La pila opera en sentido descendente controlado por el registro SP.
                </p>
                <p>
                  <strong>4. Protección contra bucles infinitos:</strong> La ejecución continua automática cuenta con un límite preventivo configurable para evitar que bucles infinitos no deseados bloqueen el hilo del navegador.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs transition-colors"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
