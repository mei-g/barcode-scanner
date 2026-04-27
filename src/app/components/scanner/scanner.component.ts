import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  signal,
  computed,
  NgZone,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DecoderService } from '../../services/decoder.service';
import { HistoryService } from '../../services/history.service';
import { ScanResult, Point } from '../../models/scan-result.model';
import { OverlayComponent } from '../overlay/overlay.component';
import { HistoryListComponent } from '../history-list/history-list.component';

type CameraState = 'idle' | 'starting' | 'active' | 'error';

@Component({
  selector: 'app-scanner',
  standalone: true,
  imports: [CommonModule, OverlayComponent, HistoryListComponent],
  templateUrl: './scanner.component.html',
  styleUrl: './scanner.component.scss',
})
export class ScannerComponent implements OnInit, OnDestroy {
  @ViewChild('videoEl', { static: false }) videoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('canvasEl', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;

  private decoder = inject(DecoderService);
  private historyService = inject(HistoryService);
  private ngZone = inject(NgZone);

  readonly decoderState = this.decoder.state;
  readonly decoderError = this.decoder.errorMessage;

  readonly cameraState = signal<CameraState>('idle');
  readonly cameraError = signal<string | null>(null);
  readonly latestResult = signal<ScanResult | null>(null);
  readonly detectedPolygon = signal<Point[]>([]);
  readonly videoWidth = signal(0);
  readonly videoHeight = signal(0);
  readonly scanning = signal(false);

  readonly isLoading = computed(
    () => this.decoderState() === 'loading' || this.cameraState() === 'starting'
  );

  readonly browserSupported = computed(() => {
    if (typeof navigator === 'undefined') return false;
    if (!navigator.mediaDevices?.getUserMedia) return false;
    if (typeof WebAssembly === 'undefined') return false;
    return true;
  });

  readonly wasmSupported = typeof WebAssembly !== 'undefined';
  readonly mediaDevicesSupported =
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

  private stream: MediaStream | null = null;
  private animFrameId: number | null = null;
  private lastDecodedValue: string | null = null;
  private clearOverlayTimer: ReturnType<typeof setTimeout> | null = null;

  async ngOnInit(): Promise<void> {
    if (!this.browserSupported()) return;
    await this.initDecoder();
  }

  ngOnDestroy(): void {
    this.stopCamera();
  }

  async initDecoder(): Promise<void> {
    try {
      await this.decoder.init();
      await this.startCamera();
    } catch {
      // error already stored in decoder.errorMessage signal
    }
  }

  async retryDecoder(): Promise<void> {
    await this.initDecoder();
  }

  async startCamera(): Promise<void> {
    this.cameraState.set('starting');
    this.cameraError.set(null);

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      };

      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      this.cameraState.set('active');

      // Wait for the view to render the video element
      setTimeout(() => this.attachStream(), 0);
    } catch (err: unknown) {
      const msg = this.cameraErrorMessage(err);
      this.cameraError.set(msg);
      this.cameraState.set('error');
    }
  }

  private attachStream(): void {
    const video = this.videoRef?.nativeElement;
    if (!video || !this.stream) return;

    video.srcObject = this.stream;
    video.onloadedmetadata = () => {
      video.play();
      this.videoWidth.set(video.videoWidth);
      this.videoHeight.set(video.videoHeight);
      this.scanning.set(true);
      this.startFrameLoop();
    };
  }

  stopCamera(): void {
    this.stopFrameLoop();
    this.scanning.set(false);
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.cameraState.set('idle');
    this.detectedPolygon.set([]);
    if (this.clearOverlayTimer) clearTimeout(this.clearOverlayTimer);
  }

  pauseScanning(): void {
    this.stopFrameLoop();
    this.scanning.set(false);
    this.detectedPolygon.set([]);
  }

  resumeScanning(): void {
    if (this.cameraState() !== 'active') return;
    this.scanning.set(true);
    this.startFrameLoop();
  }

  restartCamera(): void {
    this.stopCamera();
    this.startCamera();
  }

  private startFrameLoop(): void {
    const loop = () => {
      this.processFrame();
      this.animFrameId = requestAnimationFrame(loop);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  private stopFrameLoop(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
  }

  private async processFrame(): Promise<void> {
    const video = this.videoRef?.nativeElement;
    const canvas = this.canvasRef?.nativeElement;
    if (!video || !canvas || video.readyState < 2) return;

    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) return;

    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, w, h);
    const imageData = ctx.getImageData(0, 0, w, h);

    const results = await this.decoder.decode(imageData);

    this.ngZone.run(() => {
      if (results.length > 0) {
        const first = results[0];

        // Deduplicate consecutive identical scans
        if (first.value !== this.lastDecodedValue) {
          this.lastDecodedValue = first.value;
          this.latestResult.set(first);
          this.historyService.add(first);
        }

        this.detectedPolygon.set(first.polygon);
        this.videoWidth.set(w);
        this.videoHeight.set(h);

        // Clear overlay after 1.5 s of no new detection
        if (this.clearOverlayTimer) clearTimeout(this.clearOverlayTimer);
        this.clearOverlayTimer = setTimeout(() => {
          this.detectedPolygon.set([]);
          this.lastDecodedValue = null;
        }, 1500);
      }
    });
  }

  onVideoResize(): void {
    const video = this.videoRef?.nativeElement;
    if (video) {
      this.videoWidth.set(video.videoWidth);
      this.videoHeight.set(video.videoHeight);
    }
  }

  private cameraErrorMessage(err: unknown): string {
    if (err instanceof DOMException) {
      if (err.name === 'NotAllowedError') {
        return 'Camera access was denied. Please allow camera permission in your browser settings and try again.';
      }
      if (err.name === 'NotFoundError') {
        return 'No camera was found on this device.';
      }
      if (err.name === 'NotReadableError') {
        return 'The camera is already in use by another application.';
      }
    }
    return 'An unexpected error occurred while accessing the camera.';
  }
}
