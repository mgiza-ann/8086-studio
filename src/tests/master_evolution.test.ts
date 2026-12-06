/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Master Prompt Evolution Verification
 * Covers: Assembler, SymbolTable, DB/DW Variables in Real Memory, EQU/LABEL, RCL/RCR,
 * All 5 Section-12 Examples, Little-Endian Words, Disassembler & Strict 8086 Validation.
 */

import { describe, it, expect } from 'vitest';
import { Assembler } from '../core/Assembler';
import { CPU } from '../core/CPU';
import { Disassembler } from '../core/Disassembler';
import { Memory } from '../models/Memory';

describe('Master Evolution: All 5 Required Section-12 Examples', () => {
  it('Ejemplo 1: Suma de valores inmediatos (ORG 100H -> BL = 15 = 0FH, exact 8086 bytes)', () => {
    const code = `
      ORG 100H
      MOV AL, 5
      MOV BL, 10
      ADD BL, AL
      RET
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    expect(asm.instructions.map(i => i.byteOffset)).toEqual([0x0100, 0x0102, 0x0104, 0x0106]);
    expect(asm.instructions.map(i => i.machineCodeHex)).toEqual(['B0 05', 'B3 0A', '00 C3', 'C3']);

    const cpu = new CPU();
    cpu.loadProgram(code);
    while (cpu.getStatus() !== 'halted') cpu.step();

    expect(cpu.registers.get('AL')).toBe(5);
    expect(cpu.registers.get('BL')).toBe(15);
    expect(cpu.registers.get('BL')).toBe(0x0F);
  });

  it('Ejemplo 2: Suma utilizando variables DB en memoria real + escritura + retroceso (Undo)', () => {
    const code = `
      ORG 100H
      MOV AL, dataA
      ADD AL, dataB
      MOV resultado, AL
      RET
      dataA DB 5
      dataB DB 10
      resultado DB 0
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    expect(asm.variables.length).toBe(3);

    const dataAVar = asm.symbolTable.getVariable('dataA')!;
    const dataBVar = asm.symbolTable.getVariable('dataB')!;
    const resVar = asm.symbolTable.getVariable('resultado')!;
    expect(dataAVar.type).toBe('DB');
    expect(dataBVar.type).toBe('DB');
    expect(resVar.type).toBe('DB');

    const cpu = new CPU();
    cpu.loadProgram(code);
    const ds = cpu.registers.get('DS');

    // Verify real memory holds initial values before execution
    expect(cpu.memory.readByte(Memory.toPhysicalAddress(ds, dataAVar.offset))).toBe(5);
    expect(cpu.memory.readByte(Memory.toPhysicalAddress(ds, dataBVar.offset))).toBe(10);
    expect(cpu.memory.readByte(Memory.toPhysicalAddress(ds, resVar.offset))).toBe(0);

    // Step 1: MOV AL, dataA -> AL = 05H
    cpu.step();
    expect(cpu.registers.get('AL')).toBe(5);

    // Step 2: ADD AL, dataB -> AL = 0FH (15)
    cpu.step();
    expect(cpu.registers.get('AL')).toBe(15);

    // Step 3: MOV resultado, AL -> memory at DS:resultado = 0FH
    cpu.step();
    const resPhys = Memory.toPhysicalAddress(ds, resVar.offset);
    expect(cpu.memory.readByte(resPhys)).toBe(15);

    // Undo Step 3 -> memory at DS:resultado restored to 00H!
    expect(cpu.stepBackward()).toBe(true);
    expect(cpu.memory.readByte(resPhys)).toBe(0);

    // Re-execute through RET
    cpu.step();
    cpu.step();
    expect(cpu.memory.readByte(resPhys)).toBe(15);
    expect(cpu.getStatus()).toBe('halted');
  });

  it('Ejemplo 3: Resta (20 - 5 = 15)', () => {
    const code = `
      ORG 100H
      MOV AL, 20
      MOV BL, 5
      SUB AL, BL
      RET
    `;
    const cpu = new CPU();
    expect(cpu.loadProgram(code).success).toBe(true);
    while (cpu.getStatus() !== 'halted') cpu.step();
    expect(cpu.registers.get('AL')).toBe(15);
  });

  it('Ejemplo 4: Incremento (5 + 1 = 6, CF untouched)', () => {
    const code = `
      ORG 100H
      STC
      MOV AL, 5
      INC AL
      RET
    `;
    const cpu = new CPU();
    expect(cpu.loadProgram(code).success).toBe(true);
    while (cpu.getStatus() !== 'halted') cpu.step();
    expect(cpu.registers.get('AL')).toBe(6);
    expect(cpu.flags.get('CF')).toBe(true); // INC must preserve CF!
  });

  it('Ejemplo 5: Operaciones con palabras DW (100 + 200 = 300 = 012CH, Little-Endian)', () => {
    const code = `
      ORG 100H
      MOV AX, numeroA
      ADD AX, numeroB
      RET
      numeroA DW 100
      numeroB DW 200
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    const numA = asm.symbolTable.getVariable('numeroA')!;
    const numB = asm.symbolTable.getVariable('numeroB')!;
    expect(numA.type).toBe('DW');
    expect(numB.type).toBe('DW');

    const cpu = new CPU();
    cpu.loadProgram(code);
    const ds = cpu.registers.get('DS');

    // Verify Little-Endian byte storage: 100 = 0064H -> [64, 00], 200 = 00C8H -> [C8, 00]
    const physA = Memory.toPhysicalAddress(ds, numA.offset);
    expect(cpu.memory.readByte(physA)).toBe(0x64);
    expect(cpu.memory.readByte(physA + 1)).toBe(0x00);
    expect(cpu.memory.readWord(physA)).toBe(100);

    while (cpu.getStatus() !== 'halted') cpu.step();
    expect(cpu.registers.get('AX')).toBe(300);
    expect(cpu.registers.get('AX')).toBe(0x012C);
  });
});

describe('Master Evolution: EQU, LABEL, OFFSET, RCL, RCR & Strict 8086 Validation', () => {
  it('supports EQU constants, LABEL directives and OFFSET operator', () => {
    const code = `
      VAL_BASE EQU 12
      ORG 100H
      MOV AL, VAL_BASE
      MOV BX, OFFSET miDato
      RET
      aliasByte LABEL BYTE
      miDato DB 77
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    const cpu = new CPU();
    cpu.loadProgram(code);
    while (cpu.getStatus() !== 'halted') cpu.step();

    expect(cpu.registers.get('AL')).toBe(12);
    expect(cpu.registers.get('BX')).toBe(asm.symbolTable.getVariable('miDato')!.offset);
  });

  it('executes, encodes and disassembles RCL and RCR through Carry Flag', () => {
    const code = `
      ORG 100H
      STC
      MOV AL, 01H
      RCL AL, 1
      RCR AL, 1
      HLT
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    // RCL AL, 1 -> D0 D0 ; RCR AL, 1 -> D0 D8
    expect(asm.instructions[2].machineCodeHex).toBe('D0 D0');
    expect(asm.instructions[3].machineCodeHex).toBe('D0 D8');
    expect(Disassembler.disassembleOne([0xD0, 0xD0], 0).mnemonic).toBe('RCL AL, 1');
    expect(Disassembler.disassembleOne([0xD0, 0xD8], 0).mnemonic).toBe('RCR AL, 1');

    const cpu = new CPU();
    cpu.loadProgram(code);
    cpu.step(); // STC -> CF = 1
    cpu.step(); // MOV AL, 01H
    cpu.step(); // RCL AL, 1 -> AL = (01 << 1) | 1 = 03H, CF = 0
    expect(cpu.registers.get('AL')).toBe(0x03);
    expect(cpu.flags.get('CF')).toBe(false);

    cpu.step(); // RCR AL, 1 -> AL = (03 >>> 1) | 0 = 01H, CF = 1
    expect(cpu.registers.get('AL')).toBe(0x01);
    expect(cpu.flags.get('CF')).toBe(true);
  });

  it('rejects invalid 8086 addressing modes ([AX]) and mismatched operand sizes (MOV AL, BX)', () => {
    const invalid1 = Assembler.assemble('MOV BX, [AX]');
    expect(invalid1.success).toBe(false);
    expect(invalid1.errors[0].message).toContain('no permitido');

    const invalid2 = Assembler.assemble('MOV AL, BX');
    expect(invalid2.success).toBe(false);
    expect(invalid2.errors[0].message).toContain('Incompatibilidad de tamaño');
  });

  it('matches the classroom EMU8086 screenshot byte-for-byte at 07100..07109 (datoA + datoB)', () => {
    const code = `
      org 100h
      mov al, datoA
      add datoB, al
      ret

      datoA db 5  ; bin=00000101b
      datoB db 10 ; hex=0Ah or bin=00001010b
    `;
    const cpu = new CPU();
    expect(cpu.loadProgram(code).success).toBe(true);

    // Unified .COM segments matching EMU8086
    expect(cpu.registers.get('CS')).toBe(0x0700);
    expect(cpu.registers.get('DS')).toBe(0x0700);
    expect(cpu.registers.get('SS')).toBe(0x0700);
    expect(cpu.registers.get('ES')).toBe(0x0700);
    expect(cpu.registers.get('SP')).toBe(0xFFFE);
    expect(cpu.registers.get('IP')).toBe(0x0100);

    // Exact initial bytes at physical 07100..07109: A0 08 01 00 06 09 01 C3 05 0A
    const initialBytes = Array.from({ length: 10 }, (_, i) => cpu.memory.readByte(0x07100 + i));
    expect(initialBytes).toEqual([0xA0, 0x08, 0x01, 0x00, 0x06, 0x09, 0x01, 0xC3, 0x05, 0x0A]);

    cpu.step(); // mov al, datoA -> AL = 05h, IP = 0103h
    expect(cpu.registers.get('AL')).toBe(0x05);
    expect(cpu.registers.get('IP')).toBe(0x0103);

    cpu.step(); // add datoB, al -> [07109] = 0Fh (15), IP = 0107h
    expect(cpu.registers.get('IP')).toBe(0x0107);
    expect(cpu.memory.readByte(0x07108)).toBe(0x05); // datoA = 05h
    expect(cpu.memory.readByte(0x07109)).toBe(0x0F); // datoB = 0Fh
  });

  it('executes INT 21H (AH=09H screen print & AH=4CH exit), encodes CD 21 and supports screen Undo', () => {
    const code = `
      ORG 100H
      MOV AH, 09H
      MOV DX, OFFSET msg
      INT 21H
      MOV AX, 4C00H
      INT 21H
      msg DB 'Hola 8086!$'
    `;
    const asm = Assembler.assemble(code);
    expect(asm.success).toBe(true);
    expect(asm.instructions[2].machineCodeHex).toBe('CD 21');
    expect(Disassembler.disassembleOne([0xCD, 0x21], 0x0105).mnemonic).toBe('INT 21H');

    const cpu = new CPU();
    cpu.loadProgram(code);
    cpu.step(); // MOV AH, 09H
    cpu.step(); // MOV DX, OFFSET msg
    cpu.step(); // INT 21H -> prints string
    expect(cpu.getScreenOutput()).toBe('Hola 8086!');

    // Step backward must restore screen output!
    expect(cpu.stepBackward()).toBe(true);
    expect(cpu.getScreenOutput()).toBe('');

    // Re-execute to completion
    cpu.step(); // INT 21H (print)
    cpu.step(); // MOV AX, 4C00H
    cpu.step(); // INT 21H (exit)
    expect(cpu.getScreenOutput()).toBe('Hola 8086!');
    expect(cpu.getStatus()).toBe('halted');
  });
});
