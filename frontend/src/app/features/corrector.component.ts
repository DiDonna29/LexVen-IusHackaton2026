import { Component, OnDestroy, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CorrectorResponse, DiffSegment, SampleDraft } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-corrector',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div
      class="card"
      [class.border-primary]="isDragging()"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
    >
      <div class="card-header py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <div class="d-flex align-items-center gap-2">
          <h5 class="mb-0 fw-bold fs-8">
            <span class="fas fa-file-signature text-primary me-2"></span>Corrector Jurídico de Escritos
          </h5>
        </div>
        <span class="vx-badge-neutral">PDF · WORD (.DOCX) · TXT · IMAGEN OCR</span>
      </div>

      <div class="card-body p-3 p-lg-4">
        <!-- Barra de Carga y Controles -->
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-3 border-bottom border-translucent">
          <div class="d-flex flex-wrap align-items-center gap-2">
            <input
              #correctorFileInput
              type="file"
              hidden
              accept=".pdf,.docx,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp"
              (change)="onFileUpload($event)"
            />
            <button
              type="button"
              class="btn btn-sm vx-cta-primary fw-bold"
              [disabled]="extracting() || loading()"
              (click)="correctorFileInput.click()"
            >
              <span class="fas fa-file-arrow-up me-1"></span>
              {{ extracting() ? 'Leyendo archivo...' : 'Subir PDF, Word, TXT o Imagen' }}
            </button>

            <button type="button" class="btn btn-sm btn-phoenix-secondary" [disabled]="extracting() || loading()" (click)="loadDraft(0)">
              Ejemplo Civil
            </button>
            <button type="button" class="btn btn-sm btn-phoenix-secondary" [disabled]="extracting() || loading()" (click)="loadDraft(1)">
              Ejemplo Derogadas
            </button>
            @if (uploadedFilename()) {
              <span class="vx-chip">
                <span class="fas fa-check text-primary me-1"></span>{{ uploadedFilename() }}
              </span>
            }
          </div>

          <div class="d-flex flex-wrap align-items-center gap-2">
            <div class="btn-group btn-group-sm" role="group" aria-label="Modo de visualización">
              <button
                type="button"
                class="btn"
                [class.btn-primary]="!showDiff()"
                [class.btn-phoenix-secondary]="showDiff()"
                (click)="showDiff.set(false)"
              >
                Texto final
              </button>
              <button
                type="button"
                class="btn"
                [class.btn-primary]="showDiff()"
                [class.btn-phoenix-secondary]="!showDiff()"
                (click)="showDiff.set(true)"
              >
                Vista Diff
              </button>
            </div>

            <button
              type="button"
              class="btn btn-sm"
              [class.btn-warning]="anonymize()"
              [class.btn-phoenix-secondary]="!anonymize()"
              (click)="onToggleAnonymize(!anonymize())"
              title="Ocultar nombres personales y cédulas en vista previa y exportación"
            >
              <span class="fas fa-user-shield me-1"></span>
              {{ anonymize() ? 'Anonimizado: SÍ' : 'Anonimizar datos' }}
            </button>

            <button
              type="button"
              class="btn btn-sm vx-cta-primary fw-bold px-3"
              [disabled]="!draftText().trim() || loading() || extracting()"
              (click)="runCorrection()"
            >
              <span class="fas fa-wand-magic-sparkles me-1"></span>
              {{ loading() ? 'Procesando ' + progressPct() + '%' : 'Corregir Escrito' }}
            </button>
          </div>
        </div>

        @if (errorMsg()) {
          <div class="alert alert-subtle-danger py-2 px-3 mb-3 fs-10 d-flex justify-content-between align-items-center">
            <span>{{ errorMsg() }}</span>
            <button type="button" class="btn-close btn-sm" (click)="errorMsg.set(null)"></button>
          </div>
        }

        <!-- Barra de Progreso en Porcentaje durante carga/corrección -->
        @if (extracting() || loading()) {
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
                style="transition: width 0.28s ease;"
              ></div>
            </div>
          </div>
        }

        <!-- Editor & Resultado -->
        <div class="row g-3 mb-3">
          <div class="col-lg-6">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="vx-mono fs-11 text-uppercase text-body-tertiary">Escrito Original (Texto, PDF, Word, TXT o arrastra archivo)</span>
              @if (draftText()) {
                <button type="button" class="btn btn-link btn-sm p-0 fs-11 text-decoration-none" (click)="clearAll()">
                  Limpiar
                </button>
              }
            </div>
            <textarea
              class="form-control legal-serif fs-9"
              rows="12"
              [ngModel]="draftText()"
              (ngModelChange)="draftText.set($event)"
              placeholder="Escriba o pegue aquí su escrito jurídico, o arrastre un archivo PDF, Word (.docx), TXT o imagen..."
            ></textarea>
          </div>

          <div class="col-lg-6">
            <div class="d-flex justify-content-between align-items-center mb-1">
              <span class="vx-mono fs-11 text-uppercase text-body-tertiary">
                {{ showDiff() ? 'Comparación de Cambios (Diff)' : 'Versión Corregida Presentable' }}
                @if (anonymize()) { · Anonimizada }
              </span>
              @if (result(); as res) {
                <span class="vx-badge-neutral fs-11">
                  {{ res.ai_used ? 'IA Local · ' + res.ai_model : 'Motor Local' }}
                </span>
              }
            </div>
            <div class="border border-translucent rounded-2 p-3 bg-body-tertiary legal-serif fs-9 overflow-auto" style="min-height: 296px; max-height: 390px;">
              @if (loading() || extracting()) {
                <div class="text-center py-5 text-body-tertiary">
                  <div class="fw-semibold mb-1">{{ progressStage() }}</div>
                  <div class="vx-mono fs-11 text-primary">{{ progressPct() }}% completado</div>
                </div>
              } @else if (result()) {
                @if (showDiff()) {
                  <div style="white-space: pre-wrap; line-height: 1.7;">
                    @for (seg of displayedDiff(); track $index) {
                      @if (seg.type === 'equal') {
                        <span>{{ seg.text }}</span>
                      } @else if (seg.type === 'delete') {
                        <span class="diff-del">{{ seg.text }}</span>
                      } @else {
                        <span class="diff-ins">{{ seg.text }}</span>
                      }
                    }
                  </div>
                } @else {
                  <div style="white-space: pre-wrap; line-height: 1.7;">{{ displayedText() }}</div>
                }
              } @else {
                <span class="text-body-tertiary">La versión corregida aparecerá aquí junto con las opciones de exportación en PDF, Word y TXT.</span>
              }
            </div>
          </div>
        </div>

        <!-- BOTONES DE EXPORTACIÓN (solo cuando el procesamiento termina al 100%) -->
        @if (!loading() && !extracting() && result(); as res) {
          <div class="p-3 rounded border border-translucent bg-body-tertiary mb-3">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <span class="vx-mono fs-11 fw-bold text-uppercase text-body">
                <span class="fas fa-download text-primary me-1"></span>Exportar Versión Corregida
              </span>
              <span class="vx-mono fs-11 text-body-tertiary">{{ displayedText().length }} caracteres</span>
            </div>

            <div class="d-flex flex-wrap gap-2">
              <button
                type="button"
                class="btn btn-danger fw-bold px-3 py-2 d-inline-flex align-items-center gap-2"
                [disabled]="exporting() !== null"
                (click)="downloadAs('pdf')"
              >
                <span class="fas fa-file-pdf"></span>
                <span>{{ exporting() === 'pdf' ? 'Generando PDF...' : 'DESCARGAR EN PDF' }}</span>
              </button>

              <button
                type="button"
                class="btn vx-cta-primary fw-bold px-3 py-2 d-inline-flex align-items-center gap-2"
                [disabled]="exporting() !== null"
                (click)="downloadAs('docx')"
              >
                <span class="fas fa-file-word"></span>
                <span>{{ exporting() === 'docx' ? 'Generando Word...' : 'DESCARGAR WORD (.DOCX)' }}</span>
              </button>

              <button
                type="button"
                class="btn btn-phoenix-secondary fw-bold px-3 py-2 d-inline-flex align-items-center gap-2"
                [disabled]="exporting() !== null"
                (click)="downloadAs('txt')"
              >
                <span class="fas fa-file-lines text-primary"></span>
                <span>DESCARGAR TXT</span>
              </button>

              <button
                type="button"
                class="btn btn-phoenix-secondary fw-bold px-3 py-2 d-inline-flex align-items-center gap-2"
                (click)="copyCorrected(displayedText())"
              >
                <span class="fas" [class.fa-check]="copied()" [class.text-success]="copied()" [class.fa-copy]="!copied()"></span>
                <span>{{ copied() ? 'TEXTO COPIADO' : 'COPIAR TEXTO' }}</span>
              </button>
            </div>
          </div>

          <!-- Normas Vinculadas + Datos Protegidos -->
          <div class="row g-3">
            @if (res.linked_norms && res.linked_norms.length > 0) {
              <div class="col-lg-5">
                <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                  <div class="vx-mono fs-11 fw-bold text-uppercase text-body-secondary mb-2">
                    <span class="fas fa-scale-balanced text-primary me-1"></span>Normas Vinculadas
                  </div>
                  <div class="d-flex flex-column">
                    @for (n of res.linked_norms; track $index) {
                      <div class="lv-doc-row py-2">
                        <span class="fs-10 fw-medium text-truncate pe-2">{{ n.titulo }}</span>
                        <span
                          class="badge vx-mono fs-11 flex-shrink-0"
                          [class.bg-warning-subtle]="n.vigencia === 'DEROGADO' || n.vigencia === 'REFORMADO'"
                          [class.text-warning]="n.vigencia === 'DEROGADO' || n.vigencia === 'REFORMADO'"
                          [class.bg-success-subtle]="n.vigencia === 'VIGENTE'"
                          [class.text-success]="n.vigencia === 'VIGENTE'"
                        >
                          {{ n.vigencia }}
                        </span>
                      </div>
                    }
                  </div>
                </div>
              </div>
            }

            <div [class]="res.linked_norms && res.linked_norms.length > 0 ? 'col-lg-7' : 'col-12'">
              <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                  <span class="fw-semibold fs-10 text-body">
                    <span class="fas fa-lock text-primary me-1"></span>Datos Protegidos · {{ res.integrity_summary }}
                  </span>
                </div>
                <div class="d-flex flex-wrap gap-2">
                  @for (ent of res.entities; track $index) {
                    <span class="entity-lock-pill">
                      <span class="text-body-tertiary">{{ ent.tipo }}:</span>
                      <strong>{{ anonymize() && (ent.tipo === 'Nombre' || ent.tipo === 'Cédula') ? '[PROTEGIDO]' : ent.valor }}</strong>
                    </span>
                  }
                </div>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class CorrectorComponent implements OnDestroy {
  protected readonly api = inject(LexvenApiService);
  readonly sampleDrafts = input<SampleDraft[]>([]);

  readonly draftText = signal<string>('');
  readonly showDiff = signal<boolean>(false);
  readonly anonymize = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly extracting = signal<boolean>(false);
  readonly isDragging = signal<boolean>(false);
  readonly progressPct = signal<number>(0);
  readonly progressStage = signal<string>('Preparando análisis...');
  readonly exporting = signal<'pdf' | 'docx' | 'txt' | null>(null);
  readonly copied = signal<boolean>(false);
  readonly uploadedFilename = signal<string | null>(null);
  readonly errorMsg = signal<string | null>(null);
  readonly result = signal<CorrectorResponse | null>(null);

  private progressTimer: ReturnType<typeof setInterval> | null = null;

  readonly displayedText = computed<string>(() => {
    const res = this.result();
    if (!res) return '';
    if (this.anonymize()) {
      return res.anonymized_corrected ?? res.corrected;
    }
    return res.raw_corrected ?? res.corrected;
  });

  readonly displayedDiff = computed<DiffSegment[]>(() => {
    const res = this.result();
    if (!res) return [];
    if (this.anonymize()) {
      return res.anonymized_diff ?? res.diff;
    }
    return res.raw_diff ?? res.diff;
  });

  constructor() {
    effect(() => {
      const incoming = this.api.sharedDraftText();
      if (incoming) {
        this.draftText.set(incoming);
        this.api.sharedDraftText.set('');
        void this.runCorrection();
      }
    });
    effect(() => {
      const incomingOther = this.api.sharedAuditText();
      if (incomingOther) {
        this.draftText.set(incomingOther);
        this.api.sharedAuditText.set('');
        void this.runCorrection();
      }
    });
  }

  ngOnDestroy(): void {
    this.stopProgressTimer();
  }

  private startProgress(initialPct: number, initialStage: string): void {
    this.stopProgressTimer();
    this.progressPct.set(initialPct);
    this.progressStage.set(initialStage);
    this.progressTimer = setInterval(() => {
      const cur = this.progressPct();
      if (cur < 92) {
        const step = cur < 50 ? 6 : cur < 80 ? 3 : 1;
        const next = Math.min(92, cur + step);
        this.progressPct.set(next);
        if (next >= 70) {
          this.progressStage.set('Redactando versión formal con IA local (LFM3-1.7B)...');
        } else if (next >= 40) {
          this.progressStage.set('Consultando normas vigentes aplicables...');
        }
      }
    }, 350);
  }

  private finishProgress(): void {
    this.stopProgressTimer();
    this.progressPct.set(100);
    this.progressStage.set('Corrección completada');
  }

  private stopProgressTimer(): void {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  clearAll(): void {
    this.draftText.set('');
    this.result.set(null);
    this.uploadedFilename.set(null);
    this.errorMsg.set(null);
    this.progressPct.set(0);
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
    if (file) void this.processUploadedFile(file);
  }

  onFileUpload(ev: Event): void {
    const inputEl = ev.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (file) void this.processUploadedFile(file);
  }

  private async processUploadedFile(file: File): Promise<void> {
    this.errorMsg.set(null);
    this.result.set(null);
    this.extracting.set(true);
    this.startProgress(12, `Extrayendo texto de ${file.name}...`);
    try {
      const extracted = await this.api.extractCorrectorFile(file);
      this.uploadedFilename.set(extracted.filename);
      this.draftText.set(extracted.text);
      this.extracting.set(false);
      await this.runCorrection(35);
    } catch (err: unknown) {
      this.stopProgressTimer();
      this.errorMsg.set(err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.');
      this.extracting.set(false);
    }
  }

  loadDraft(idx: number): void {
    const drafts = this.sampleDrafts();
    if (drafts[idx]) {
      this.uploadedFilename.set(null);
      this.draftText.set(drafts[idx].texto);
      void this.runCorrection();
    }
  }

  onToggleAnonymize(val: boolean): void {
    this.anonymize.set(val);
    const cur = this.result();
    if (!cur && this.draftText().trim()) {
      void this.runCorrection();
      return;
    }
    // If older result lacks precomputed dual variants, re-run
    if (cur && cur.anonymized_corrected === undefined && this.draftText().trim()) {
      void this.runCorrection();
    }
  }

  async runCorrection(startAt = 18): Promise<void> {
    if (!this.draftText().trim()) return;
    this.errorMsg.set(null);
    this.loading.set(true);
    this.startProgress(startAt, 'Analizando texto y entidades protegidas...');
    try {
      const res = await this.api.correctText(this.draftText(), this.anonymize());
      this.finishProgress();
      this.result.set(res);
    } catch (err: unknown) {
      this.stopProgressTimer();
      this.errorMsg.set(err instanceof Error ? err.message : 'Error al corregir el escrito.');
    } finally {
      this.loading.set(false);
    }
  }

  async downloadAs(fmt: 'pdf' | 'docx' | 'txt'): Promise<void> {
    const text = this.displayedText();
    if (!text) return;
    this.exporting.set(fmt);
    try {
      await this.api.exportCorrectedDocument(text, fmt);
    } catch (err: unknown) {
      this.errorMsg.set(err instanceof Error ? err.message : 'No se pudo generar el archivo.');
    } finally {
      this.exporting.set(null);
    }
  }

  async copyCorrected(text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    } catch {
      this.errorMsg.set('No se pudo copiar al portapapeles.');
    }
  }
}
