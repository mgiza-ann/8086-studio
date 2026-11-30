/**
 * 8086 Studio - Intel 8086 Simulator
 * Service: File Import / Export for Assembly Source Code
 */

export class AsmFileService {
  /**
   * Prompts user to choose an .asm or .txt file and reads its content
   */
  public static async importFile(): Promise<{ fileName: string; content: string } | null> {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.asm,.txt,.s,.inc';

      input.onchange = (e: Event) => {
        const target = e.target as HTMLInputElement;
        if (!target.files || target.files.length === 0) {
          resolve(null);
          return;
        }

        const file = target.files[0];
        const reader = new FileReader();

        reader.onload = (event) => {
          const content = event.target?.result as string;
          resolve({ fileName: file.name, content: content || '' });
        };

        reader.onerror = () => {
          reject(new Error('Error al leer el archivo seleccionado.'));
        };

        reader.readAsText(file);
      };

      input.click();
    });
  }

  /**
   * Triggers a browser download of the code as an .asm file
   */
  public static exportFile(code: string, fileName: string = 'programa_8086.asm'): void {
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName.endsWith('.asm') ? fileName : `${fileName}.asm`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
