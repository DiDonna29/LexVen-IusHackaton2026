import { Component, OnDestroy, inject, signal } from '@angular/core';
import { OcrResponse } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-ocr-scanner',
  standalone: true,
  template: `
    <div
      class="card"
      [class.border-primary]="isDragging()"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
    >
      <div class="card-header py-2 px-3 d-flex justify-content-between align-items-center">
        <div class="d-flex align-items-center gap-2">
          <h5 class="mb-0 fw-bold fs-8">
            <span class="fas fa-camera-retro text-primary me-2"></span>Digitalización OCR y Transcripción
          </h5>
        </div>
        <span class="vx-mono fs-11 text-body-tertiary">OCR LOCAL + IA</span>
      </div>

      <div class="card-body p-3 p-lg-4">
        <div class="border border-dashed border-translucent rounded-3 p-4 text-center mb-3 bg-body-tertiary">
          <div class="fs-9 text-body-secondary mb-3">
            Sube o arrastra una fotografía, captura de pantalla o documento PDF con texto/imágenes (<span class="vx-mono">PNG, JPG, WEBP, PDF</span>) para extraer y transcribir su contenido con la IA local.
          </div>
          <div class="d-flex flex-wrap justify-content-center gap-2">
            <input
              #ocrFileInput
              type="file"
              hidden
              accept="image/*,.pdf"
              (change)="onFileSelected($event)"
            />
            <button
              type="button"
              class="btn btn-sm vx-cta-primary fw-bold px-3"
              [disabled]="loading()"
              (click)="ocrFileInput.click()"
            >
              <span class="fas fa-image me-2"></span>
              {{ loading() ? 'Procesando ' + progressPct() + '%' : 'Subir Imagen o PDF para Transcribir' }}
            </button>
            <button type="button" class="btn btn-sm btn-phoenix-secondary" [disabled]="loading()" (click)="runSampleOcr()">
              <span class="fas fa-file-lines me-1"></span>Probar con Escrito de Muestra
            </button>
          </div>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-subtle-danger py-2 px-3 mb-3 fs-10 d-flex justify-content-between align-items-center">
            <span>{{ errorMsg() }}</span>
            <button type="button" class="btn-close btn-sm" (click)="errorMsg.set(null)"></button>
          </div>
        }

        @if (loading()) {
          <div class="p-3 mb-3 rounded border border-translucent bg-body-tertiary">
            <div class="d-flex justify-content-between align-items-center mb-2 fs-10">
              <span class="fw-semibold text-body">
                <span class="fas fa-spinner fa-spin text-primary me-2"></span>{{ progressStage() }}
              </span>
              <span class="vx-mono fw-bold text-primary">{{ progressPct() }}%</span>
            </div>
            <div class="progress" style="height: 8px; background: var(--lv-surface);">
              <div
                class="progress-bar bg-primary"
                role="progressbar"
                [style.width.%]="progressPct()"
                style="transition: width 0.3s ease;"
              ></div>
            </div>
          </div>
        }

        @if (!loading() && ocrResult(); as res) {
          <div class="row g-3">
            <div class="col-lg-5">
              <div class="p-3 rounded border border-translucent bg-body-tertiary h-100 d-flex flex-column gap-2">
                <div class="d-flex justify-content-between align-items-center">
                  <span class="vx-mono fs-11 text-body-tertiary text-truncate">{{ res.filename }}</span>
                  <span class="badge bg-success-subtle text-success">{{ res.latency_ms }} ms · {{ res.pages }} pág.</span>
                </div>

                @if (previewImageUrl()) {
                  <div class="rounded border border-translucent bg-body-secondary p-2 d-flex justify-content-center align-items-center">
                    <img
                      [src]="previewImageUrl()"
                      alt="Vista previa capturada"
                      class="img-fluid rounded"
                      style="max-height: 320px; object-fit: contain;"
                    />
                  </div>
                } @else {
                  <div class="p-3 rounded bg-body-secondary border border-translucent legal-serif fs-10 flex-grow-1">
                    <div class="text-center fw-bold border-bottom border-translucent pb-2 mb-2">
                      VISTA DOCUMENTAL · {{ res.filename }}
                    </div>
                    <p class="mb-0 text-body-secondary" style="white-space: pre-wrap;">{{ res.extracted_text.slice(0, 420) }}{{ res.extracted_text.length > 420 ? '…' : '' }}</p>
                  </div>
                }
              </div>
            </div>

            <div class="col-lg-7">
              <div class="d-flex justify-content-between align-items-center mb-1">
                <span class="vx-mono fs-11 text-uppercase text-body-tertiary">Transcripción Limpia por IA Local</span>
                <span class="vx-chip">{{ res.engine }}</span>
              </div>

              <pre class="bg-body-tertiary border border-translucent p-3 rounded fs-9 legal-serif mb-3" style="white-space: pre-wrap; max-height: 280px; overflow-y: auto; line-height: 1.6;">{{ res.extracted_text }}</pre>

              <div class="table-responsive mb-3">
                <table class="table table-sm table-bordered mb-0 fs-9">
                  <tbody>
                    @for (row of res.extracted_table; track row.campo) {
                      <tr>
                        <td class="fw-bold vx-mono fs-11">{{ row.campo }}</td>
                        <td>{{ row.valor }}</td>
                        <td><span class="badge bg-success-subtle text-success">{{ row.confianza }}</span></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              <div class="d-flex flex-wrap gap-2">
                <button type="button" class="btn btn-sm vx-cta-primary fw-bold" (click)="sendToCorrector(res.extracted_text)">
                  <span class="fas fa-file-signature me-1"></span>Enviar al Corrector Jurídico
                </button>
                <button type="button" class="btn btn-sm btn-phoenix-primary" (click)="askLexAi(res.extracted_text)">
                  <span class="fas fa-comments me-1"></span>Analizar en Chat LEX AI
                </button>
                <button type="button" class="btn btn-sm btn-phoenix-secondary" (click)="copyText(res.extracted_text)">
                  <span class="fas" [class.fa-check]="copied()" [class.fa-copy]="!copied()"></span>
                  <span class="ms-1">{{ copied() ? 'Copiado' : 'Copiar texto' }}</span>
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class OcrScannerComponent implements OnDestroy {
  private readonly api = inject(LexvenApiService);

  readonly loading = signal<boolean>(false);
  readonly isDragging = signal<boolean>(false);
  readonly progressPct = signal<number>(0);
  readonly progressStage = signal<string>('Preparando documento...');
  readonly errorMsg = signal<string | null>(null);
  readonly ocrResult = signal<OcrResponse | null>(null);
  readonly previewImageUrl = signal<string | null>(null);
  readonly copied = signal<boolean>(false);

  private progressTimer: ReturnType<typeof setInterval> | null = null;

  ngOnDestroy(): void {
    this.stopProgress();
    this.revokePreview();
  }

  private startProgress(): void {
    this.stopProgress();
    this.progressPct.set(12);
    this.progressStage.set('Cargando y mejorando nitidez del archivo...');
    this.progressTimer = setInterval(() => {
      const cur = this.progressPct();
      if (cur < 92) {
        const next = Math.min(92, cur + (cur < 45 ? 7 : cur < 75 ? 4 : 1));
        this.progressPct.set(next);
        if (next >= 65) {
          this.progressStage.set('Transcribiendo y corrigiendo con IA local (LFM3-1.7B)...');
        } else if (next >= 32) {
          this.progressStage.set('Extrayendo texto mediante motor OCR local...');
        }
      }
    }, 350);
  }

  private stopProgress(): void {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private revokePreview(): void {
    const prev = this.previewImageUrl();
    if (prev) {
      URL.revokeObjectURL(prev);
      this.previewImageUrl.set(null);
    }
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(true);
  }

  onDragLeave(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(false);
  }

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(false);
    const file = ev.dataTransfer?.files?.[0];
    if (file) this.handleInputFile(file);
  }

  onFileSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.handleInputFile(file);
  }

  private handleInputFile(file: File): void {
    this.revokePreview();
    if (file.type.startsWith('image/')) {
      this.previewImageUrl.set(URL.createObjectURL(file));
    }
    void this.executeOcr(file);
  }

  runSampleOcr(): void {
    this.revokePreview();
    void this.executeOcr('escrito_escaneado_tribunal_2026.pdf');
  }

  private async executeOcr(fileOrName: File | string): Promise<void> {
    this.errorMsg.set(null);
    this.loading.set(true);
    this.startProgress();
    try {
      const res = await this.api.runOcr(fileOrName);
      this.stopProgress();
      this.progressPct.set(100);
      this.progressStage.set('Transcripción completada');
      this.ocrResult.set(res);
    } catch (err: unknown) {
      this.stopProgress();
      this.errorMsg.set(err instanceof Error ? err.message : 'No se pudo procesar el archivo.');
    } finally {
      this.loading.set(false);
    }
  }

  sendToCorrector(text: string): void {
    this.api.sharedDraftText.set(text);
    this.api.activeTab.set('corrector');
  }

  askLexAi(text: string): void {
    this.api.sharedChatQuery.set(`Analiza este texto transcrito por OCR y verifica su sustento legal:\n\n${text.slice(0, 1400)}`);
    this.api.activeTab.set('bibliotecario');
  }

  async copyText(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    } catch {
      this.errorMsg.set('No se pudo copiar al portapapeles.');
    }
  }
}
