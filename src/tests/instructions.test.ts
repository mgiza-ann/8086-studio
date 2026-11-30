/**
 * 8086 Studio - Intel 8086 Simulator
 * Unit Tests: Complete Instruction Execution & Control Flow
 */

import { describe, it, expect } from 'vitest';
import { CPU } from '../core/CPU';

describe('Instruction Set Execution', () => {
  it('executes MOV and XCHG', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV AX, 0005H
      MOV BX, 0003H
      XCHG AX, BX
      HLT
    `);

    // Step 1: MOV AX, 5
    cpu.step();
    expect(cpu.registers.get('AX')).toBe(5);

    // Step 2: MOV BX, 3
    cpu.step();
    expect(cpu.registers.get('BX')).toBe(3);

    // Step 3: XCHG AX, BX
    cpu.step();
    expect(cpu.registers.get('AX')).toBe(3);
    expect(cpu.registers.get('BX')).toBe(5);
  });

  it('executes LEA to calculate effective address offset', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV BX, 0020H
      MOV SI, 0004H
      LEA AX, [BX+SI+10H]
      HLT
    `);

    cpu.step(); // MOV BX
    cpu.step(); // MOV SI
    cpu.step(); // LEA AX, [BX+SI+10H]
    // 0x0020 + 0x0004 + 0x0010 = 0x0034
    expect(cpu.registers.get('AX')).toBe(0x0034);
  });

  it('executes conditional jumps (CMP + JL / JG)', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV AX, 0005H
      MOV BX, 000AH
      CMP AX, BX
      JL ES_MENOR
      MOV DX, 0000H
      JMP FIN
      ES_MENOR:
      MOV DX, 0001H
      FIN:
      HLT
    `);

    cpu.step(); // MOV AX, 5
    cpu.step(); // MOV BX, 10
    cpu.step(); // CMP AX, BX (5 - 10 < 0)
    expect(cpu.flags.get('SF')).toBe(true);

    cpu.step(); // JL ES_MENOR -> Jump should be taken!
    cpu.step(); // MOV DX, 1
    expect(cpu.registers.get('DX')).toBe(1);
  });

  it('executes LOOP with CX decrement', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV CX, 0003H
      MOV AX, 0000H
      CICLO:
      ADD AX, 0002H
      LOOP CICLO
      HLT
    `);

    // Run all steps
    let steps = 0;
    while (cpu.getStatus() !== 'halted' && steps < 50) {
      cpu.step();
      steps++;
    }

    // 3 iterations adding 2: 2 + 2 + 2 = 6
    expect(cpu.registers.get('AX')).toBe(6);
    expect(cpu.registers.get('CX')).toBe(0);
  });

  it('executes CALL and RET with return address on stack', () => {
    const cpu = new CPU();
    cpu.loadProgram(`
      MOV AL, 04H
      CALL DUPLICAR
      HLT

      DUPLICAR:
      ADD AL, AL
      RET
    `);

    cpu.step(); // MOV AL, 4
    cpu.step(); // CALL DUPLICAR
    cpu.step(); // ADD AL, AL (4 + 4 = 8)
    expect(cpu.registers.get('AL')).toBe(8);

    cpu.step(); // RET
    cpu.step(); // HLT
    expect(cpu.getStatus()).toBe('halted');
    expect(cpu.registers.get('AL')).toBe(8);
  });
});
