import { Injectable, signal, computed } from '@angular/core';
import { ScanResult } from '../models/scan-result.model';

@Injectable({ providedIn: 'root' })
export class HistoryService {
  private readonly _history = signal<ScanResult[]>([]);

  readonly history = computed(() => this._history());
  readonly isEmpty = computed(() => this._history().length === 0);

  add(result: ScanResult): void {
    this._history.update((h) => [result, ...h]);
  }

  clear(): void {
    this._history.set([]);
  }
}
