import { Component, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HistoryService } from '../../services/history.service';
import { ScanResult } from '../../models/scan-result.model';

@Component({
  selector: 'app-history-list',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './history-list.component.html',
  styleUrl: './history-list.component.scss',
})
export class HistoryListComponent {
  private historyService = inject(HistoryService);

  readonly history = this.historyService.history;
  readonly isEmpty = this.historyService.isEmpty;
  readonly selectedEntry = signal<ScanResult | null>(null);

  selectEntry(entry: ScanResult): void {
    this.selectedEntry.set(entry);
  }

  closeDetail(): void {
    this.selectedEntry.set(null);
  }

  clearHistory(): void {
    this.historyService.clear();
    this.selectedEntry.set(null);
  }
}
