import { Injectable, signal } from '@angular/core';
import { ScanResult, Point } from '../models/scan-result.model';
import { setModuleArgs, getInstance, scanImageData, ZBarSymbol } from '@undecaf/zbar-wasm';

export type DecoderState = 'idle' | 'loading' | 'ready' | 'error';

@Injectable({ providedIn: 'root' })
export class DecoderService {
  readonly state = signal<DecoderState>('idle');
  readonly errorMessage = signal<string | null>(null);

  async init(): Promise<void> {
    if (this.state() === 'ready') return;

    this.state.set('loading');
    this.errorMessage.set(null);

    try {
      if (typeof WebAssembly === 'undefined') {
        throw new Error('WebAssembly is not supported in this browser.');
      }

      // Tell the Emscripten module where to find the WASM binary.
      // The file is served as a static asset at the root (configured in angular.json).
      // setModuleArgs must be called before getInstance() to take effect.
      setModuleArgs({
        locateFile: (_filename: string) => 'zbar.wasm',
      });

      // Trigger WASM download + instantiation and wait until ready.
      await getInstance();

      this.state.set('ready');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load the barcode decoder.';
      this.errorMessage.set(msg);
      this.state.set('error');
      throw err;
    }
  }

  async decode(imageData: ImageData): Promise<ScanResult[]> {
    if (this.state() !== 'ready') return [];

    try {
      const symbols: ZBarSymbol[] = await scanImageData(imageData);
      return symbols.map((sym) => {
        const value = sym.decode();
        const polygon: Point[] = sym.points.map((p) => ({ x: p.x, y: p.y }));

        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          typeName: sym.typeName,
          value,
          isUrl: isUrl(value),
          timestamp: new Date(),
          polygon,
        };
      });
    } catch (err) {
      console.error('[DecoderService] Frame decode error:', err);
      return [];
    }
  }
}

function isUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}
