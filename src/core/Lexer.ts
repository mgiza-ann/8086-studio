/**
 * 8086 Studio - Intel 8086 Simulator
 * Core: Lexer for Intel 8086 Assembly
 */

export interface SourceLine {
  lineNumber: number;
  rawText: string;
  cleanedText: string;
  comment?: string;
}

export class Lexer {
  /**
   * Preprocesses raw source code into structured lines:
   * Strips comments, identifies labels, preserves line numbers.
   */
  public static processLines(sourceCode: string): SourceLine[] {
    const rawLines = sourceCode.split(/\r?\n/);
    const result: SourceLine[] = [];

    for (let i = 0; i < rawLines.length; i++) {
      const rawText = rawLines[i];
      let cleanedText = rawText.trim();
      let comment: string | undefined;

      let inSingle = false;
      let inDouble = false;
      let commentIdx = -1;
      for (let c = 0; c < cleanedText.length; c++) {
        const ch = cleanedText[c];
        if (ch === "'" && !inDouble) inSingle = !inSingle;
        else if (ch === '"' && !inSingle) inDouble = !inDouble;
        else if (ch === ';' && !inSingle && !inDouble) {
          commentIdx = c;
          break;
        }
      }

      if (commentIdx !== -1) {
        comment = cleanedText.slice(commentIdx + 1).trim();
        cleanedText = cleanedText.slice(0, commentIdx).trim();
      }

      result.push({
        lineNumber: i + 1,
        rawText,
        cleanedText,
        comment,
      });
    }

    return result;
  }
}
