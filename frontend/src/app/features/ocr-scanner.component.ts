import { Component, inject, signal } from '@angular/core';
import { OcrResponse } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-ocr-scanner',
  standalone: true,
  template: `
    <div class="card border border-translucent shadow-sm">
      <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
        <h5 class="mb-0 fw-bold fs-8">
          <span class="fas fa-file-pdf lexven-gold-text me-2"></span>Escáner OCR Local (LFM3-VL-2B)
        </h5>
        <span class="fs-11 text-body-tertiary">100% en memoria local</span>
      </div>

      <div class="card-body p-3 p-lg-4">
        <div class="border border-dashed border-translucent rounded-3 p-4 text-center mb-3 bg-body-tertiary">
          <div class="d-flex flex-wrap justify-content-center gap-2">
            <label class="btn btn-sm btn-phoenix-secondary mb-0">
              <span class="fas fa-upload me-1"></span>Subir PDF o Imagen
              <input type="file" class="d-none" accept=".pdf,image/*" (change)="onFileSelected($event)" />
            </label>
            <button type="button" class="btn btn-sm btn-primary fw-bold" (click)="runSampleOcr()">
              Cargar Escrito Escaneado de Prueba
            </button>
          </div>
        </div>

        @if (loading()) {
          <div class="text-center py-3 fs-9 text-body-tertiary">Extrayendo texto y tablas...</div>
        }

        @if (ocrResult(); as res) {
          <div class="row g-3">
            <div class="col-lg-5">
              <div class="p-3 rounded bg-white text-dark border legal-serif fs-10 h-100">
                <div class="text-center fw-bold border-bottom pb-2 mb-2">
                  TRIBUNAL TERCERO CIVIL · EXP. AP11-M-2026-001927
                </div>
                <p class="mb-2">
                  <strong>María Fernanda Paredes Silva</strong> (V-21.309.442) · Reclamo <strong>Bs. 82.400,00</strong>.
                  Cita Art. 26 CRBV, Art. 340 CPC y por error Arts. 73 y 159 del Código Civil.
                </p>
              </div>
            </div>

            <div class="col-lg-7">
              <pre class="bg-body-tertiary p-2 rounded fs-9 legal-serif mb-3" style="white-space: pre-wrap;">{{ res.extracted_text }}</pre>
              <div class="table-responsive mb-3">
                <table class="table table-sm table-bordered mb-0 fs-9">
                  <tbody>
                    @for (row of res.extracted_table; track row.campo) {
                      <tr>
                        <td class="fw-bold">{{ row.campo }}</td>
                        <td>{{ row.valor }}</td>
                        <td><span class="badge bg-success-subtle text-success">{{ row.confianza }}</span></td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
              <div class="d-flex flex-wrap gap-2">
                <button type="button" class="btn btn-sm btn-danger fw-bold" (click)="sendToAudit(res.extracted_text)">
                  Auditar Citas
                </button>
                <button type="button" class="btn btn-sm btn-phoenix-primary" (click)="sendToCorrector(res.extracted_text)">
                  Enviar al Corrector
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class OcrScannerComponent {
  private readonly api = inject(LexvenApiService);

  readonly loading = signal<boolean>(false);
  readonly ocrResult = signal<OcrResponse | null>(null);

  onFileSelected(ev: Event): void {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      void this.executeOcr(file.name);
    }
  }

  runSampleOcr(): void {
    void this.executeOcr('escrito_escaneado_tribunal_2026.pdf');
  }

  private async executeOcr(filename: string): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.runOcr(filename);
      this.ocrResult.set(res);
    } finally {
      this.loading.set(false);
    }
  }

  sendToAudit(text: string): void {
    this.api.sharedAuditText.set(text);
    this.api.activeTab.set('corrector');
  }

  sendToCorrector(text: string): void {
    this.api.sharedDraftText.set(text);
    this.api.activeTab.set('corrector');
  }
}
