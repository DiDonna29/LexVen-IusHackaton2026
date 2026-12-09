import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild, computed, inject, input, output, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { DevicePreset } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-device-simulator',
  standalone: true,
  template: `
    <div class="lv-sim-stage">
      <!-- Barra Flotante de Control del Simulador -->
      <div class="lv-sim-toolbar">
        <div class="d-flex align-items-center gap-2 min-width-0">
          <span class="fas lexven-gold-text" [class]="device().icon"></span>
          <strong class="fs-9 text-truncate">{{ device().name }}</strong>
          <span class="badge bg-secondary-subtle text-body fs-11">
            {{ effectiveWidth() }} × {{ effectiveHeight() }} px
          </span>
          <span class="badge bg-success-subtle text-success fs-11 d-none d-sm-inline">
            {{ scalePercent() }}%
          </span>
        </div>

        <div class="d-flex align-items-center gap-2">
          @if (device().shape === 'phone' || device().shape === 'tablet') {
            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10"
              (click)="rotated.set(!rotated())"
              title="Rotar orientación Vertical / Horizontal"
            >
              <span class="fas fa-rotate me-1"></span>
              <span class="d-none d-md-inline">{{ rotated() ? 'Vertical' : 'Horizontal' }}</span>
            </button>
          }

          <button
            type="button"
            class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10"
            (click)="fillScreen.set(!fillScreen())"
            title="Alternar entre Llenar pantalla proporcionalmente o escala real 1:1"
          >
            <span class="fas" [class.fa-expand]="!fillScreen()" [class.fa-compress]="fillScreen()"></span>
            <span class="d-none d-md-inline ms-1">{{ fillScreen() ? 'Escala 1:1' : 'Llenar pantalla' }}</span>
          </button>

          <button
            type="button"
            class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10"
            (click)="openPicker.emit()"
          >
            <span class="fas fa-sliders me-1 lexven-gold-text"></span>
            <span class="d-none d-sm-inline">Dispositivos</span>
          </button>

          <button
            type="button"
            class="btn btn-sm btn-primary py-1 px-3 fs-10 fw-bold"
            (click)="exit.emit()"
          >
            <span class="fas fa-desktop me-1"></span>Escritorio 100%
          </button>
        </div>
      </div>

      <!-- Escenario Central con Marco Realista del Dispositivo -->
      <div class="lv-sim-canvas" #simCanvas>
        <div
          class="lv-sim-scale-wrap"
          [style.width.px]="outerWidth() * scale()"
          [style.height.px]="outerHeight() * scale()"
        >
          <div
            class="lv-device-bezel"
            [class.bezel-watch-round]="device().isWatch && device().shape === 'round'"
            [class.bezel-watch-square]="device().isWatch && device().shape === 'square'"
            [class.bezel-phone]="device().shape === 'phone'"
            [class.bezel-tablet]="device().shape === 'tablet'"
            [class.bezel-laptop]="device().shape === 'laptop'"
            [style.width.px]="outerWidth()"
            [style.height.px]="outerHeight()"
            [style.transform]="'scale(' + scale() + ')'"
          >
            @if (device().isWatch && device().shape === 'square') {
              <div class="watch-strap top"></div>
              <div class="watch-strap bottom"></div>
              <div class="watch-crown-square"></div>
            }
            @if (device().isWatch && device().shape === 'round') {
              <div class="watch-strap round-top"></div>
              <div class="watch-strap round-bottom"></div>
              <div class="watch-crown-round top"></div>
              <div class="watch-crown-round bottom"></div>
            }
            @if (device().shape === 'phone' && !rotated()) {
              <div class="phone-dynamic-island"></div>
            }

            <div
              class="lv-device-screen"
              [class.round-screen]="device().isWatch && device().shape === 'round'"
              [style.width.px]="effectiveWidth()"
              [style.height.px]="effectiveHeight()"
            >
              <iframe
                [src]="iframeUrl()"
                class="lv-device-iframe"
                [title]="'Vista previa ' + device().name"
                [style.width.px]="effectiveWidth()"
                [style.height.px]="effectiveHeight()"
              ></iframe>
            </div>

            @if (device().shape === 'laptop') {
              <div class="laptop-base-lip"></div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class DeviceSimulatorComponent implements AfterViewInit, OnDestroy {
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly api = inject(LexvenApiService);

  @ViewChild('simCanvas') private simCanvas?: ElementRef<HTMLElement>;

  readonly device = input.required<DevicePreset>();
  readonly exit = output<void>();
  readonly openPicker = output<void>();

  readonly rotated = signal<boolean>(false);
  readonly fillScreen = signal<boolean>(true);
  readonly containerWidth = signal<number>(1000);
  readonly containerHeight = signal<number>(680);

  private resizeObs: ResizeObserver | null = null;

  readonly effectiveWidth = computed(() => {
    const d = this.device();
    return this.rotated() ? d.height : d.width;
  });

  readonly effectiveHeight = computed(() => {
    const d = this.device();
    return this.rotated() ? d.width : d.height;
  });

  readonly outerWidth = computed(() => {
    const d = this.device();
    const w = this.effectiveWidth();
    if (d.isWatch) return w + 38;
    if (d.shape === 'phone') return w + 24;
    if (d.shape === 'tablet') return w + 32;
    return w + 36;
  });

  readonly outerHeight = computed(() => {
    const d = this.device();
    const h = this.effectiveHeight();
    if (d.isWatch) return h + 38;
    if (d.shape === 'phone') return h + 28;
    if (d.shape === 'tablet') return h + 32;
    return h + 46;
  });

  readonly scale = computed(() => {
    const d = this.device();
    const availW = Math.max(240, this.containerWidth() - 28);
    const availH = Math.max(240, this.containerHeight() - (d.isWatch ? 68 : 20));
    const fitRatio = Math.min(availW / this.outerWidth(), availH / this.outerHeight());
    if (!this.fillScreen()) {
      return Math.max(0.28, Math.min(1, fitRatio));
    }
    const maxScale = d.isWatch ? 2.6 : d.shape === 'phone' ? 2.2 : 1.75;
    return Math.max(0.28, Math.min(maxScale, fitRatio));
  });

  readonly scalePercent = computed(() => Math.round(this.scale() * 100));

  readonly iframeUrl = computed<SafeResourceUrl>(() => {
    const d = this.device();
    const params = new URLSearchParams({
      sim: '1',
      watch: d.isWatch ? '1' : '0',
      shape: d.shape === 'round' ? 'round' : 'square',
      tab: this.api.activeTab(),
      device: d.id,
    });
    return this.sanitizer.bypassSecurityTrustResourceUrl(`/?${params.toString()}`);
  });

  ngAfterViewInit(): void {
    const el = this.simCanvas?.nativeElement;
    if (!el) return;
    this.updateDimensions(el);
    this.resizeObs = new ResizeObserver(() => this.updateDimensions(el));
    this.resizeObs.observe(el);
  }

  ngOnDestroy(): void {
    this.resizeObs?.disconnect();
  }

  private updateDimensions(el: HTMLElement): void {
    this.containerWidth.set(el.clientWidth);
    this.containerHeight.set(el.clientHeight);
  }
}
