/**
 * 8086 Studio - Intel 8086 Simulator
 * Model: 1 MiB Addressable Memory with Segment:Offset mapping & Little-Endian support
 */

export const TOTAL_MEMORY_SIZE = 1024 * 1024; // 1 MiB = 1,048,576 bytes

export interface MemoryChange {
  address: number;
  oldValue: number;
  newValue: number;
}

export class Memory {
  private buffer: Uint8Array;
  private modifiedAddresses: Set<number> = new Set();
  private recentlyModified: Set<number> = new Set();
  private userEditedAddresses: Set<number> = new Set();
  private version: number = 0;

  constructor() {
    this.buffer = new Uint8Array(TOTAL_MEMORY_SIZE);
  }

  /**
   * Translates Segment:Offset to 20-bit Physical Address
   * Intel 8086 Formula: Physical Address = (Segment * 16 + Offset) mod 1 MiB
   */
  public static toPhysicalAddress(segment: number, offset: number): number {
    return (((segment & 0xFFFF) << 4) + (offset & 0xFFFF)) & 0xFFFFF;
  }

  public getVersion(): number {
    return this.version;
  }

  public readByte(physicalAddress: number): number {
    const addr = physicalAddress & 0xFFFFF;
    return this.buffer[addr];
  }

  /**
   * Loads program/code bytes into memory without marking them as runtime-modified data
   */
  public loadByteSilent(physicalAddress: number, value: number): void {
    const addr = physicalAddress & 0xFFFFF;
    this.buffer[addr] = value & 0xFF;
    this.version++;
  }

  public writeByte(physicalAddress: number, value: number): void {
    const addr = physicalAddress & 0xFFFFF;
    const val = value & 0xFF;
    if (this.buffer[addr] !== val) {
      this.modifiedAddresses.add(addr);
      this.recentlyModified.add(addr);
      this.buffer[addr] = val;
      this.version++;
    }
  }

  /**
   * Direct manual edit from the Memory Viewer UI
   */
  public editByte(physicalAddress: number, value: number): MemoryChange {
    const addr = physicalAddress & 0xFFFFF;
    const oldValue = this.buffer[addr];
    const newValue = value & 0xFF;
    this.buffer[addr] = newValue;
    this.modifiedAddresses.add(addr);
    this.recentlyModified.add(addr);
    this.userEditedAddresses.add(addr);
    this.version++;
    return { address: addr, oldValue, newValue };
  }

  /**
   * Little-endian 16-bit word read
   * Low byte at physicalAddress, High byte at physicalAddress + 1
   */
  public readWord(physicalAddress: number): number {
    const addr = physicalAddress & 0xFFFFF;
    const nextAddr = (addr + 1) & 0xFFFFF;
    const low = this.buffer[addr];
    const high = this.buffer[nextAddr];
    return (high << 8) | low;
  }

  /**
   * Little-endian 16-bit word write
   */
  public writeWord(physicalAddress: number, value: number): void {
    const addr = physicalAddress & 0xFFFFF;
    const nextAddr = (addr + 1) & 0xFFFFF;
    const low = value & 0xFF;
    const high = (value >> 8) & 0xFF;

    this.writeByte(addr, low);
    this.writeByte(nextAddr, high);
  }

  public readByteSeg(segment: number, offset: number): number {
    return this.readByte(Memory.toPhysicalAddress(segment, offset));
  }

  public writeByteSeg(segment: number, offset: number, value: number): void {
    this.writeByte(Memory.toPhysicalAddress(segment, offset), value);
  }

  public readWordSeg(segment: number, offset: number): number {
    return this.readWord(Memory.toPhysicalAddress(segment, offset));
  }

  public writeWordSeg(segment: number, offset: number, value: number): void {
    this.writeWord(Memory.toPhysicalAddress(segment, offset), value);
  }

  public isRecentlyModified(physicalAddress: number): boolean {
    return this.recentlyModified.has(physicalAddress & 0xFFFFF);
  }

  public isEverModified(physicalAddress: number): boolean {
    return this.modifiedAddresses.has(physicalAddress & 0xFFFFF);
  }

  public isUserEdited(physicalAddress: number): boolean {
    return this.userEditedAddresses.has(physicalAddress & 0xFFFFF);
  }

  public clearRecentlyModified(): void {
    this.recentlyModified.clear();
  }

  public getModifiedAddresses(): number[] {
    return Array.from(this.modifiedAddresses).sort((a, b) => a - b);
  }

  public getRecentlyModified(): number[] {
    return Array.from(this.recentlyModified);
  }

  /**
   * Read a continuous chunk of memory for viewer/pagination
   */
  public getRange(startPhysical: number, count: number): Uint8Array {
    const safeStart = Math.max(0, Math.min(startPhysical, TOTAL_MEMORY_SIZE - 1));
    const safeCount = Math.min(count, TOTAL_MEMORY_SIZE - safeStart);
    return this.buffer.slice(safeStart, safeStart + safeCount);
  }

  public cloneBuffer(): Uint8Array {
    return new Uint8Array(this.buffer);
  }

  public restoreBuffer(saved: Uint8Array): void {
    this.buffer.set(saved);
    this.recentlyModified.clear();
    this.version++;
  }

  public reset(): void {
    this.buffer.fill(0);
    this.modifiedAddresses.clear();
    this.recentlyModified.clear();
    this.userEditedAddresses.clear();
    this.version++;
  }
}
