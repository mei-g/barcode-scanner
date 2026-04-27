import { Component, Input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Point } from '../../models/scan-result.model';

@Component({
  selector: 'app-overlay',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './overlay.component.html',
  styleUrl: './overlay.component.scss',
})
export class OverlayComponent {
  @Input() set polygon(pts: Point[]) { this._polygon.set(pts); }
  @Input() set videoWidth(w: number) { this._videoWidth.set(w); }
  @Input() set videoHeight(h: number) { this._videoHeight.set(h); }

  private _polygon = signal<Point[]>([]);
  private _videoWidth = signal(0);
  private _videoHeight = signal(0);

  readonly viewBox = computed(() => `0 0 ${this._videoWidth()} ${this._videoHeight()}`);

  readonly pointsAttr = computed(() => {
    const pts = this._polygon();
    if (!pts.length) return '';
    return pts.map((p) => `${p.x},${p.y}`).join(' ');
  });

  readonly hasPolygon = computed(() => this._polygon().length > 0);
}
