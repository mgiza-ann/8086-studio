/**
 * 8086 Studio - Intel 8086 Simulator
 * Component: QuickReferenceModal - Interactive 8086 Instruction Inspector, Directives, Radix Converter & Architecture Guide
 */

import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Layers,
  Cpu,
  Flag,
  Compass,
  AlertCircle,
  FileCode2,
  Calculator,
  Search,
} from 'lucide-react';
import { toHex, toDec, toBin } from '../../utils/Formatters';

interface InstructionDoc {
  mnemonic: string;
  category: 'Transferencia' | 'Aritmética' | 'Lógica' | 'Rotación y Desplaz.' | 'Control de Flujo' | 'Control CPU';
  syntax: string;
  description: string;
  operands: string;
  registersEffect: string;
  flagsEffect: string;
  example: string;
}

const INSTRUCTION_DOCS: InstructionDoc[] = [
  // Transferencia
  {
    mnemonic: 'MOV',
    category: 'Transferencia',
    syntax: 'MOV destino, origen',
    description: 'Copia un byte (8 bits) o una palabra (16 bits) desde el origen hacia el destino sin alterar el origen.',
    operands: 'reg/mem, reg/mem/imm (no permite mem-mem ni destino inmediato)',
    registersEffect: 'Actualiza el registro o celda de memoria destino (sincronizando AX/AH/AL).',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'MOV AL, 05H\nMOV AX, numeroA',
  },
  {
    mnemonic: 'PUSH',
    category: 'Transferencia',
    syntax: 'PUSH origen16',
    description: 'Decrementa el puntero de pila SP en 2 y almacena el valor de 16 bits en SS:SP en formato Little-Endian.',
    operands: 'Registro de 16 bits, registro de segmento o palabra en memoria',
    registersEffect: 'SP = SP - 2; escribe 2 bytes en la pila SS:SP.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'PUSH AX\nPUSH BX',
  },
  {
    mnemonic: 'POP',
    category: 'Transferencia',
    syntax: 'POP destino16',
    description: 'Lee una palabra de 16 bits desde el tope de la pila (SS:SP) hacia el destino e incrementa SP en 2.',
    operands: 'Registro de 16 bits (excepto CS), segmento o palabra en memoria',
    registersEffect: 'Destino = SS:[SP]; SP = SP + 2.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'POP BX\nPOP AX',
  },
  {
    mnemonic: 'XCHG',
    category: 'Transferencia',
    syntax: 'XCHG op1, op2',
    description: 'Intercambia simultáneamente los contenidos de dos operandos del mismo tamaño (8 o 16 bits).',
    operands: 'reg, reg | reg, mem | mem, reg',
    registersEffect: 'op1 ↔ op2.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'XCHG AX, BX\nXCHG AL, BL',
  },
  {
    mnemonic: 'LEA',
    category: 'Transferencia',
    syntax: 'LEA reg16, [expresión_mem]',
    description: 'Calcula la dirección efectiva (offset de 16 bits) de un operando en memoria y la guarda en el registro sin leer la memoria.',
    operands: 'Registro de 16 bits y dirección de memoria',
    registersEffect: 'reg16 = offset efectivo calculado.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'LEA AX, [BX+SI+10H]',
  },
  {
    mnemonic: 'IN',
    category: 'Transferencia',
    syntax: 'IN AL/AX, puerto | IN AL/AX, DX',
    description: 'Lee un byte (AL) o una palabra de 16 bits (AX) desde un puerto de entrada/salida (bus IOPortBus / SmartLift). Opcodes: E4 ib, E5 ib, EC, ED.',
    operands: 'Destino: AL o AX · Origen: puerto inmediato 00h..FFh o registro DX',
    registersEffect: 'AL o AX recibe el dato leído del dispositivo virtual (ej. 13h = sensores de piso, 14h = peso 16-bit).',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'IN AL, 13h    ; Lee sensores de piso (E4 13)\nIN AX, 14h    ; Lee peso 16-bit en kg (E5 14)\nMOV DX, 0018h\nIN AX, DX     ; Lee reloj virtual (ED)',
  },
  {
    mnemonic: 'OUT',
    category: 'Transferencia',
    syntax: 'OUT puerto, AL/AX | OUT DX, AL/AX',
    description: 'Envía un byte (AL) o una palabra de 16 bits (AX) hacia un puerto de salida conectado a un actuador (bus IOPortBus / SmartLift). Opcodes: E6 ib, E7 ib, EE, EF.',
    operands: 'Destino: puerto inmediato 00h..FFh o registro DX · Origen: AL o AX',
    registersEffect: 'Sin cambios en registros; actualiza el actuador del puerto (ej. 20h = motor, 21h = puertas, 26h = freno).',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'MOV AL, 01h\nOUT 20h, AL   ; Motor subir (E6 20)\nMOV AL, 00h\nOUT 20h, AL   ; Motor detener (E6 20)',
  },
  // Aritmética
  {
    mnemonic: 'ADD',
    category: 'Aritmética',
    syntax: 'ADD destino, origen',
    description: 'Suma aritméticamente el origen al destino y guarda el resultado en el destino.',
    operands: 'reg/mem, reg/mem/imm (mismo tamaño)',
    registersEffect: 'destino = destino + origen.',
    flagsEffect: 'CF, PF, AF, ZF, SF, OF.',
    example: 'ADD BL, AL\nADD AX, numeroB',
  },
  {
    mnemonic: 'ADC',
    category: 'Aritmética',
    syntax: 'ADC destino, origen',
    description: 'Suma con acarreo: destino = destino + origen + CF. Ideal para aritmética multiprecisión (32 bits).',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino + origen + CF.',
    flagsEffect: 'CF, PF, AF, ZF, SF, OF.',
    example: 'STC\nADC AX, BX',
  },
  {
    mnemonic: 'SUB',
    category: 'Aritmética',
    syntax: 'SUB destino, origen',
    description: 'Resta el origen al destino y almacena la diferencia en el destino.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino - origen.',
    flagsEffect: 'CF (préstamo), PF, AF, ZF, SF, OF.',
    example: 'SUB AL, BL',
  },
  {
    mnemonic: 'SBB',
    category: 'Aritmética',
    syntax: 'SBB destino, origen',
    description: 'Resta con préstamo: destino = destino - (origen + CF).',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino - origen - CF.',
    flagsEffect: 'CF, PF, AF, ZF, SF, OF.',
    example: 'SBB AX, BX',
  },
  {
    mnemonic: 'INC',
    category: 'Aritmética',
    syntax: 'INC destino',
    description: 'Incrementa en 1 el valor del operando. Regla 8086: NO altera la bandera de acarreo CF.',
    operands: 'Registro o memoria (8 o 16 bits)',
    registersEffect: 'destino = destino + 1.',
    flagsEffect: 'PF, AF, ZF, SF, OF (CF sin cambios).',
    example: 'INC AL\nINC BX',
  },
  {
    mnemonic: 'DEC',
    category: 'Aritmética',
    syntax: 'DEC destino',
    description: 'Decrementa en 1 el valor del operando. Regla 8086: NO altera la bandera de acarreo CF.',
    operands: 'Registro o memoria (8 o 16 bits)',
    registersEffect: 'destino = destino - 1.',
    flagsEffect: 'PF, AF, ZF, SF, OF (CF sin cambios).',
    example: 'DEC CX',
  },
  {
    mnemonic: 'MUL',
    category: 'Aritmética',
    syntax: 'MUL fuente',
    description: 'Multiplicación sin signo. En 8 bits: AX = AL * fuente. En 16 bits: DX:AX = AX * fuente.',
    operands: 'Registro o memoria (8 o 16 bits)',
    registersEffect: 'Actualiza AX (8b) o DX:AX (16b).',
    flagsEffect: 'CF y OF = 1 si la mitad alta (AH o DX) es distinta de 0.',
    example: 'MOV AL, 20\nMOV BL, 5\nMUL BL',
  },
  {
    mnemonic: 'DIV',
    category: 'Aritmética',
    syntax: 'DIV divisor',
    description: 'División sin signo. En 8 bits: AX / divisor → AL (cociente), AH (residuo). En 16 bits: DX:AX / divisor → AX (cociente), DX (residuo).',
    operands: 'Registro o memoria (8 o 16 bits). Error si divisor = 0.',
    registersEffect: 'Actualiza AL/AH (8b) o AX/DX (16b).',
    flagsEffect: 'Indefinidas en 8086.',
    example: 'MOV AX, 25\nMOV BL, 4\nDIV BL',
  },
  {
    mnemonic: 'NEG',
    category: 'Aritmética',
    syntax: 'NEG destino',
    description: 'Calcula el complemento a dos (invierte el signo: destino = 0 - destino).',
    operands: 'Registro o memoria (8 o 16 bits)',
    registersEffect: 'destino = -destino.',
    flagsEffect: 'CF (0 solo si operando era 0), PF, AF, ZF, SF, OF.',
    example: 'MOV AL, 5\nNEG AL',
  },
  {
    mnemonic: 'CMP',
    category: 'Aritmética',
    syntax: 'CMP op1, op2',
    description: 'Efectúa la resta virtual (op1 - op2) para actualizar banderas sin modificar los operandos. Precede a saltos condicionales.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'Ningún registro modificado.',
    flagsEffect: 'CF, PF, AF, ZF, SF, OF.',
    example: 'CMP AX, BX\nJE IGUALES',
  },
  // Lógica
  {
    mnemonic: 'AND',
    category: 'Lógica',
    syntax: 'AND destino, origen',
    description: 'Operación lógica Y bit a bit. Útil para enmascarar o limpiar bits específicos.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino & origen.',
    flagsEffect: 'CF=0, OF=0; actualiza PF, ZF, SF.',
    example: 'AND AL, 0FH',
  },
  {
    mnemonic: 'OR',
    category: 'Lógica',
    syntax: 'OR destino, origen',
    description: 'Operación lógica O inclusivo bit a bit. Útil para activar bits específicos.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino | origen.',
    flagsEffect: 'CF=0, OF=0; actualiza PF, ZF, SF.',
    example: 'OR AL, 80H',
  },
  {
    mnemonic: 'XOR',
    category: 'Lógica',
    syntax: 'XOR destino, origen',
    description: 'Operación O exclusivo bit a bit. XOR reg, reg es el método estándar para poner un registro en cero.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'destino = destino ^ origen.',
    flagsEffect: 'CF=0, OF=0; actualiza PF, ZF, SF.',
    example: 'XOR AX, AX',
  },
  {
    mnemonic: 'NOT',
    category: 'Lógica',
    syntax: 'NOT destino',
    description: 'Complemento a uno: invierte cada bit del operando (0→1, 1→0).',
    operands: 'Registro o memoria (8 o 16 bits)',
    registersEffect: 'destino = ~destino.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'NOT AL',
  },
  {
    mnemonic: 'TEST',
    category: 'Lógica',
    syntax: 'TEST op1, op2',
    description: 'Efectúa AND lógico virtual para comprobar bits sin modificar los operandos.',
    operands: 'reg/mem, reg/mem/imm',
    registersEffect: 'Ningún registro modificado.',
    flagsEffect: 'CF=0, OF=0; actualiza PF, ZF, SF.',
    example: 'TEST AL, 01H\nJNZ IMPAR',
  },
  // Rotación y Desplazamiento
  {
    mnemonic: 'SHL',
    category: 'Rotación y Desplaz.',
    syntax: 'SHL destino, 1 | CL',
    description: 'Desplaza bits hacia la izquierda insertando ceros por la derecha (equivalente a multiplicar por 2^n).',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'destino = destino << n.',
    flagsEffect: 'CF (último bit expulsado), ZF, SF, PF, OF (si n=1).',
    example: 'SHL AL, 1',
  },
  {
    mnemonic: 'SHR',
    category: 'Rotación y Desplaz.',
    syntax: 'SHR destino, 1 | CL',
    description: 'Desplazamiento lógico a la derecha insertando ceros por la izquierda (división sin signo por 2^n).',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'destino = destino >>> n.',
    flagsEffect: 'CF, ZF, SF=0, PF, OF (si n=1).',
    example: 'SHR AX, 1',
  },
  {
    mnemonic: 'SAR',
    category: 'Rotación y Desplaz.',
    syntax: 'SAR destino, 1 | CL',
    description: 'Desplazamiento aritmético a la derecha preservando el bit de signo (división con signo por 2^n).',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'destino = destino >> n (conserva MSB).',
    flagsEffect: 'CF, ZF, SF, PF, OF=0 (si n=1).',
    example: 'SAR AL, 1',
  },
  {
    mnemonic: 'ROL',
    category: 'Rotación y Desplaz.',
    syntax: 'ROL destino, 1 | CL',
    description: 'Rota los bits hacia la izquierda; el bit más significativo vuelve por la derecha y se copia a CF.',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'Rotación circular izquierda.',
    flagsEffect: 'CF, OF (si n=1). No altera ZF, SF, PF.',
    example: 'ROL AL, 1',
  },
  {
    mnemonic: 'ROR',
    category: 'Rotación y Desplaz.',
    syntax: 'ROR destino, 1 | CL',
    description: 'Rota los bits hacia la derecha; el bit menos significativo pasa al bit más significativo y a CF.',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'Rotación circular derecha.',
    flagsEffect: 'CF, OF (si n=1). No altera ZF, SF, PF.',
    example: 'ROR AL, 1',
  },
  {
    mnemonic: 'RCL',
    category: 'Rotación y Desplaz.',
    syntax: 'RCL destino, 1 | CL',
    description: 'Rotación a la izquierda a través de CF (rotación de 9 o 17 bits incluyendo la bandera de acarreo).',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'MSB → CF, CF anterior → LSB.',
    flagsEffect: 'CF, OF (si n=1). No altera ZF, SF, PF.',
    example: 'STC\nRCL AL, 1',
  },
  {
    mnemonic: 'RCR',
    category: 'Rotación y Desplaz.',
    syntax: 'RCR destino, 1 | CL',
    description: 'Rotación a la derecha a través de CF (LSB → CF, CF anterior → MSB).',
    operands: 'reg/mem, 1 o CL',
    registersEffect: 'LSB → CF, CF anterior → MSB.',
    flagsEffect: 'CF, OF (si n=1). No altera ZF, SF, PF.',
    example: 'STC\nRCR AL, 1',
  },
  // Control de Flujo
  {
    mnemonic: 'JMP',
    category: 'Control de Flujo',
    syntax: 'JMP etiqueta',
    description: 'Salto incondicional: transfiere el control directamente cambiando IP a la dirección de la etiqueta.',
    operands: 'Etiqueta de código',
    registersEffect: 'IP = dirección de etiqueta.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'JMP INICIO',
  },
  {
    mnemonic: 'JE / JZ',
    category: 'Control de Flujo',
    syntax: 'JE etiqueta  |  JZ etiqueta',
    description: 'Salta si los valores comparados son iguales o el resultado fue cero (ZF = 1).',
    operands: 'Etiqueta de código',
    registersEffect: 'Modifica IP si ZF = 1.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'CMP AL, 5\nJE ES_CINCO',
  },
  {
    mnemonic: 'JNE / JNZ',
    category: 'Control de Flujo',
    syntax: 'JNE etiqueta  |  JNZ etiqueta',
    description: 'Salta si los valores no son iguales o el resultado es distinto de cero (ZF = 0).',
    operands: 'Etiqueta de código',
    registersEffect: 'Modifica IP si ZF = 0.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'CMP AL, 0\nJNE CONTINUAR',
  },
  {
    mnemonic: 'JC / JNC',
    category: 'Control de Flujo',
    syntax: 'JC etiqueta  |  JNC etiqueta',
    description: 'JC salta si hay acarreo (CF = 1); JNC salta si no hay acarreo (CF = 0).',
    operands: 'Etiqueta de código',
    registersEffect: 'Modifica IP según CF.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'ADD AL, BL\nJC DESBORDE',
  },
  {
    mnemonic: 'LOOP',
    category: 'Control de Flujo',
    syntax: 'LOOP etiqueta',
    description: 'Decrementa CX en 1 y salta a la etiqueta mientras CX sea distinto de 0.',
    operands: 'Etiqueta de código',
    registersEffect: 'CX = CX - 1; actualiza IP si CX ≠ 0.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'MOV CX, 5\nCICLO:\nINC AX\nLOOP CICLO',
  },
  {
    mnemonic: 'CALL / RET',
    category: 'Control de Flujo',
    syntax: 'CALL subrutina  /  RET',
    description: 'CALL guarda el IP de retorno en la pila y salta a la subrutina. RET desapila el IP y retorna (o finaliza el programa .COM si es de nivel principal).',
    operands: 'Etiqueta en CALL; sin operandos en RET',
    registersEffect: 'Modifica SP e IP.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'CALL MI_FUNC\nRET',
  },
  {
    mnemonic: 'HLT',
    category: 'Control CPU',
    syntax: 'HLT',
    description: 'Detiene la ejecución del microprocesador Intel 8086.',
    operands: 'Sin operandos',
    registersEffect: 'Cambia el estado del CPU a Detenido.',
    flagsEffect: 'Ninguna bandera modificada.',
    example: 'HLT',
  },
];

interface QuickReferenceModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickReferenceModal: React.FC<QuickReferenceModalProps> = ({ isOpen, onClose }) => {
  const [activeTab, setActiveTab] = useState<
    'instructions' | 'registers' | 'flags' | 'addressing' | 'directives' | 'radices' | 'limitations'
  >('instructions');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDoc, setSelectedDoc] = useState<InstructionDoc>(INSTRUCTION_DOCS[0]);

  // Interactive HEX/DEC/BIN Converter state
  const [convInput, setConvInput] = useState('15');
  const [convBase, setConvBase] = useState<'DEC' | 'HEX' | 'BIN'>('DEC');
  const [convBits, setConvBits] = useState<8 | 16>(8);

  if (!isOpen) return null;

  const filteredDocs = INSTRUCTION_DOCS.filter(
    d =>
      d.mnemonic.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Compute converted numeric value
  const parsedConv = (() => {
    const clean = convInput.trim().replace(/^0x/i, '').replace(/h$/i, '').replace(/b$/i, '');
    if (!clean) return 0;
    const base = convBase === 'HEX' ? 16 : convBase === 'BIN' ? 2 : 10;
    const n = parseInt(clean, base);
    if (isNaN(n)) return 0;
    return n & (convBits === 8 ? 0xFF : 0xFFFF);
  })();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm font-sans">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Referencia y Ayuda Interactiva — Intel 8086
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Instrucciones, registros, FLAGS, direccionamiento, directivas y sistemas numéricos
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
          {[
            { id: 'instructions', label: 'Instrucciones', icon: Layers },
            { id: 'registers', label: 'Registros', icon: Cpu },
            { id: 'flags', label: 'Banderas', icon: Flag },
            { id: 'addressing', label: 'Direccionamiento', icon: Compass },
            { id: 'directives', label: 'Directivas', icon: FileCode2 },
            { id: 'radices', label: 'HEX / DEC / BIN', icon: Calculator },
            { id: 'limitations', label: 'Limitaciones', icon: AlertCircle },
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors ${
                  active
                    ? tab.id === 'limitations'
                      ? 'bg-amber-500 text-black font-bold shadow-sm'
                      : 'bg-cyan-500 text-black font-bold shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="p-4 overflow-y-auto flex-1 text-xs text-slate-700 dark:text-slate-300">
          {/* TAB 1: Interactive Instruction Inspector */}
          {activeTab === 'instructions' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 flex flex-col gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Buscar instrucción (ej. MOV, ADD, RCL)..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                </div>

                <div className="max-h-[48vh] overflow-y-auto flex flex-col gap-1 pr-1">
                  {filteredDocs.map(doc => {
                    const isSel = doc.mnemonic === selectedDoc.mnemonic;
                    return (
                      <button
                        key={doc.mnemonic}
                        type="button"
                        onClick={() => setSelectedDoc(doc)}
                        className={`p-2 rounded-lg border text-left transition-all flex items-center justify-between ${
                          isSel
                            ? 'border-cyan-500 bg-cyan-500/10 shadow-sm'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div>
                          <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400 text-xs">
                            {doc.mnemonic}
                          </span>
                          <span className="ml-2 text-[10px] text-slate-500 dark:text-slate-400">
                            {doc.category}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-400">{doc.syntax}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Instruction Detail Card */}
              <div className="md:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                  <div>
                    <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-600 dark:text-cyan-400">
                      {selectedDoc.category}
                    </span>
                    <h3 className="text-lg font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
                      {selectedDoc.mnemonic}
                    </h3>
                  </div>
                  <code className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 font-mono text-xs font-bold text-cyan-700 dark:text-cyan-300">
                    {selectedDoc.syntax}
                  </code>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {selectedDoc.description}
                </p>

                <div className="grid grid-cols-1 gap-2 text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-slate-500 dark:text-slate-400 block text-[10px] uppercase mb-0.5">
                      Operandos permitidos
                    </span>
                    <span className="font-mono text-[11px]">{selectedDoc.operands}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 block text-[10px] uppercase mb-0.5">
                      Efecto sobre registros / memoria
                    </span>
                    <span>{selectedDoc.registersEffect}</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-amber-600 dark:text-amber-400 block text-[10px] uppercase mb-0.5">
                      Efecto sobre registro FLAGS
                    </span>
                    <span>{selectedDoc.flagsEffect}</span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block mb-1">
                    Ejemplo de uso
                  </span>
                  <pre className="p-3 rounded-lg bg-[#090d16] text-cyan-300 font-mono text-xs border border-slate-800">
                    {selectedDoc.example}
                  </pre>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Registers */}
          {activeTab === 'registers' && (
            <div className="flex flex-col gap-3 font-mono">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <h4 className="font-bold text-cyan-600 dark:text-cyan-400 font-sans mb-1">
                  Registros Generales (16 bits) y subdivisiones de 8 bits:
                </h4>
                <p className="font-sans text-xs text-slate-600 dark:text-slate-400 mb-2">
                  AX, BX, CX y DX pueden manipularse completos (16 bits) o divididos en byte alto (H) y byte bajo (L).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>• AX = [ AH (15..8) | AL (7..0) ] : Acumulador</div>
                  <div>• BX = [ BH (15..8) | BL (7..0) ] : Base</div>
                  <div>• CX = [ CH (15..8) | CL (7..0) ] : Contador (LOOP, shifts)</div>
                  <div>• DX = [ DH (15..8) | DL (7..0) ] : Datos (MUL/DIV 16b)</div>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-sans">
                <h4 className="font-bold text-cyan-600 dark:text-cyan-400 mb-1">
                  Segmentación de Memoria (1 MiB) y Punteros:
                </h4>
                <div className="p-2 rounded bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-mono font-bold text-center my-2">
                  Dirección Física (20 bits) = (Segmento × 16) + Desplazamiento
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-mono text-xs">
                  <div>• CS:IP → Segmento y puntero de Código</div>
                  <div>• DS:SI / DI / BX → Segmento de Datos y variables</div>
                  <div>• SS:SP / BP → Segmento y punteros de Pila</div>
                  <div>• ES → Segmento Extra</div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Flags */}
          {activeTab === 'flags' && (
            <div className="flex flex-col gap-2 font-sans">
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs">
                <strong>Inicialización 8086:</strong> El bit 1 está reservado y siempre permanece en <strong>1</strong>, por lo que el registro FLAGS inicia en <code className="font-mono font-bold">0002H</code> (<code className="font-mono">0000 0000 0000 0010</code>).
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {[
                  ['CF (bit 0)', 'Carry Flag', 'Acarreo o préstamo en operaciones sin signo.'],
                  ['PF (bit 2)', 'Parity Flag', '1 si el byte inferior tiene cantidad par de bits 1.'],
                  ['AF (bit 4)', 'Auxiliary Carry', 'Acarreo entre bit 3 y bit 4 (BCD).'],
                  ['ZF (bit 6)', 'Zero Flag', '1 cuando el resultado es exactamente 0.'],
                  ['SF (bit 7)', 'Sign Flag', 'Bit más significativo (1 = negativo en C2).'],
                  ['TF (bit 8)', 'Trap Flag', 'Habilita interrupción paso a paso.'],
                  ['IF (bit 9)', 'Interrupt Flag', 'Habilita (STI) o inhibe (CLI) interrupciones.'],
                  ['DF (bit 10)', 'Direction Flag', 'Dirección en cadenas (CLD=0, STD=1).'],
                  ['OF (bit 11)', 'Overflow Flag', 'Desbordamiento aritmético con signo.'],
                ].map(([code, title, desc]) => (
                  <div key={code} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    <div className="font-bold text-amber-600 dark:text-amber-400 font-mono">{code}</div>
                    <div className="font-semibold text-[11px]">{title}</div>
                    <p className="text-slate-600 dark:text-slate-400 text-[11px] mt-0.5">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: Addressing Modes */}
          {activeTab === 'addressing' && (
            <div className="flex flex-col gap-2 font-mono text-xs">
              {[
                ['1. Inmediato', 'MOV AL, 05H', 'El valor constante forma parte de la propia instrucción.'],
                ['2. Por Registro', 'ADD BL, AL', 'Ambos operandos residen dentro de registros internos de la CPU.'],
                ['3. Directo / Variable', 'MOV AL, dataA  |  MOV AX, [0108H]', 'Accede directamente al desplazamiento de 16 bits en DS.'],
                ['4. Indirecto por Registro', 'MOV AX, [BX]', 'Solo se permiten BX, BP, SI o DI como punteros indirectos en 8086.'],
                ['5. Base + Índice + Desplazamiento', 'MOV AX, [BX+SI+4]', 'Combina base (BX/BP) + índice (SI/DI) + desplazamiento.'],
              ].map(([title, ex, desc]) => (
                <div key={title} className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="font-sans font-bold text-cyan-600 dark:text-cyan-400">{title}</div>
                  <div className="text-amber-600 dark:text-amber-400 font-bold my-0.5">{ex}</div>
                  <div className="font-sans text-slate-500 dark:text-slate-400 text-[11px]">{desc}</div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 5: Directives */}
          {activeTab === 'directives' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-xs">
              {[
                ['ORG dirección', 'ORG 100H', 'Establece el desplazamiento inicial (IP) donde comienza a ensamblarse el código (.COM inicia en 100H).'],
                ['DB (Define Byte)', 'dataA DB 5, 10', 'Reserva 1 byte (8 bits) por cada valor en memoria y lo registra en el Visor de Variables.'],
                ['DW (Define Word)', 'numeroA DW 250', 'Reserva 2 bytes (16 bits) en orden Little-Endian y lo registra en el Visor de Variables.'],
                ['EQU (Constante)', 'MAX EQU 15', 'Define un símbolo constante que se sustituye por su valor inmediato en ensamblado (no ocupa RAM).'],
                ['LABEL (Alias)', 'miByte LABEL BYTE', 'Define un símbolo tipado (BYTE o WORD) en la dirección actual sin reservar espacio extra.'],
                ['OFFSET', 'MOV BX, OFFSET dataA', 'Obtiene la dirección de desplazamiento (offset) de una variable en lugar de su contenido.'],
                ['NAME / TITLE / END', 'name "ejemplo1"', 'Directivas de metadatos y fin de archivo compatibles con ensambladores Intel 8086.'],
              ].map(([title, ex, desc]) => (
                <div key={title} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                  <div className="font-bold text-teal-600 dark:text-teal-400">{title}</div>
                  <div className="my-1 px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-900 text-amber-600 dark:text-amber-400 inline-block">
                    {ex}
                  </div>
                  <p className="font-sans text-[11px] text-slate-600 dark:text-slate-400 mt-1">{desc}</p>
                </div>
              ))}
            </div>
          )}

          {/* TAB 6: Number Systems (HEX / DEC / BIN) + Interactive Converter */}
          {activeTab === 'radices' && (
            <div className="flex flex-col gap-4 font-sans">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <h4 className="font-bold text-cyan-600 dark:text-cyan-400 mb-1">Hexadecimal (Base 16)</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Usa dígitos <code className="font-mono">0–9</code> y <code className="font-mono">A–F</code>. Cada dígito equivale exactamente a 4 bits (un nibble). En 8086 se escribe con sufijo <code className="font-mono">H</code> (ej. <code className="font-mono">0AH</code>, <code className="font-mono">0100H</code>) o prefijo <code className="font-mono">0x</code>.
                  </p>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <h4 className="font-bold text-emerald-600 dark:text-emerald-400 mb-1">Decimal (Base 10)</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Sistema humano cotidiano. En 8 bits sin signo va de <strong>0 a 255</strong> (con signo: <strong>-128 a +127</strong>). En 16 bits sin signo va de <strong>0 a 65535</strong> (con signo: <strong>-32768 a +32767</strong>).
                  </p>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                  <h4 className="font-bold text-amber-600 dark:text-amber-400 mb-1">Binario (Base 2)</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    Representación nativa del hardware (bits <code className="font-mono">0</code> y <code className="font-mono">1</code>). En Assembly se escribe con sufijo <code className="font-mono">B</code> (ej. <code className="font-mono">00000101B</code>) o prefijo <code className="font-mono">0b</code>.
                  </p>
                </div>
              </div>

              {/* Interactive Live Converter */}
              <div className="p-4 rounded-xl border border-cyan-500/40 bg-cyan-50/40 dark:bg-cyan-950/20 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-cyan-700 dark:text-cyan-400 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4" />
                    <span>Conversor Interactivo HEX ↔ DEC ↔ BIN</span>
                  </h4>
                  <div className="flex items-center gap-1 font-mono text-[11px]">
                    {([8, 16] as const).map(b => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setConvBits(b)}
                        className={`px-2 py-0.5 rounded ${
                          convBits === b
                            ? 'bg-cyan-500 text-black font-bold'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {b} bits
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <select
                    value={convBase}
                    onChange={e => setConvBase(e.target.value as 'DEC' | 'HEX' | 'BIN')}
                    className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="DEC">Entrada DEC</option>
                    <option value="HEX">Entrada HEX</option>
                    <option value="BIN">Entrada BIN</option>
                  </select>
                  <input
                    type="text"
                    value={convInput}
                    onChange={e => setConvInput(e.target.value)}
                    className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-cyan-500/50 bg-white dark:bg-slate-900 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-cyan-500"
                    placeholder="Escribe un número..."
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-xs">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Hexadecimal</div>
                    <div className="text-sm font-bold text-cyan-600 dark:text-cyan-400">
                      {toHex(parsedConv, convBits === 8 ? 2 : 4)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Decimal (sin signo / C2)</div>
                    <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                      {toDec(parsedConv, convBits, false)} ({toDec(parsedConv, convBits, true)})
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-400 font-sans">Binario ({convBits} bits)</div>
                    <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
                      {toBin(parsedConv, convBits, true)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: Limitations */}
          {activeTab === 'limitations' && (
            <div className="flex flex-col gap-3 font-sans">
              <div className="p-3 rounded-lg border border-amber-300 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200">
                <h4 className="font-bold text-sm flex items-center gap-1.5 mb-1">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span>Alcance y Limitaciones Reales del Simulador Intel 8086</span>
                </h4>
                <p className="text-xs leading-relaxed">
                  8086 Studio respeta la arquitectura original del microprocesador Intel 8086 (16 bits, 1 MiB, Little-Endian) con las siguientes delimitaciones documentadas:
                </p>
              </div>

              <div className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  <strong>1. Ensamblador y Codificación Real 8086:</strong> El motor traduce las instrucciones soportadas a bytes hexadecimales reales (Opcode + ModR/M + Desplazamiento + Inmediato), los carga en <code className="font-mono">CS:IP</code> y los desensambla byte a byte.
                </p>
                <p>
                  <strong>2. Restricción al Intel 8086 original:</strong> No se admiten instrucciones exclusivas de 80286/80386/x86-64 (<code className="font-mono">PUSHA</code>, <code className="font-mono">POPA</code>, <code className="font-mono">ENTER</code>, <code className="font-mono">LEAVE</code>, registros de 32 bits <code className="font-mono">EAX</code>) ni direccionamiento indirecto inválido como <code className="font-mono">[AX]</code>.
                </p>
                <p>
                  <strong>3. Interrupciones DOS/BIOS (<code className="font-mono">INT 21H</code> / <code className="font-mono">INT 10H</code>) e instrucciones de cadena (<code className="font-mono">MOVSB</code>, <code className="font-mono">REP</code>):</strong> Todavía no implementadas; el enfoque actual cubre CPU, ALU, saltos, pila, procedimientos, variables <code className="font-mono">DB</code>/<code className="font-mono">DW</code> y memoria de 1 MiB.
                </p>
                <p>
                  <strong>4. Desplazamientos con inmediato &gt; 1:</strong> Aunque el simulador permite probar <code className="font-mono">SHL AL, 2</code> con fines educativos, en el hardware Intel 8086 original los desplazamientos mayores a 1 bit requieren cargar el contador en <code className="font-mono">CL</code>.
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
            Cerrar referencia
          </button>
        </div>
      </div>
    </div>
  );
};
