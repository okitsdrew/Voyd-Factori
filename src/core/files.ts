// File downloads and uploads and the clipboard, for saves and tweaks.

export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  // The browser needs the address a moment longer than the click itself.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Opens the file picker. The callback runs only if a file was chosen. */
export function pickTextFile(onText: (text: string) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.onchange = () => void input.files?.[0]?.text().then(onText);
  input.click();
}

/** Puts text on the clipboard. Returns false if the browser refused. Call it from a click. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
