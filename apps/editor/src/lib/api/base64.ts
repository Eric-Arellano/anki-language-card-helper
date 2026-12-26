// Files cross to and from Anki as base64 inside JSON.

export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // The result is a data URL, and only what follows its comma is the bytes.
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function fromBase64(data: string, type?: string): Blob {
  // `Uint8Array.fromBase64` is newer than the Chromium in Anki's webview.
  return new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type });
}
