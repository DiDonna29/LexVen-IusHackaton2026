import { Component, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AuditFilingResponse,
  CorrectorResponse,
  SampleDraft,
  TemplateResponse,
} from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-corrector',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="card border border-translucent shadow-sm">
      <div class="card-header bg-body-tertiary py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h5 class="mb-0 fw-bold fs-8">
          <span class="fas fa-file-signature lexven-gold-text me-2"></span>Corrector, Plantillas y Auditoría
        </h5>
        <div class="btn-group btn-group-sm" role="group">
          <button
            type="button"
            class="btn"
            [class.btn-primary]="subMode() === 'corrector'"
            [class.btn-phoenix-secondary]="subMode() !== 'corrector'"
            (click)="subMode.set('corrector')"
          >
            Corrector
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-primary]="subMode() === 'plantillas'"
            [class.btn-phoenix-secondary]="subMode() !== 'plantillas'"
            (click)="subMode.set('plantillas')"
          >
            Plantillas
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-primary]="subMode() === 'auditoria'"
            [class.btn-phoenix-secondary]="subMode() !== 'auditoria'"
            (click)="subMode.set('auditoria')"
          >
            Auditoría
          </button>
        </div>
      </div>

      <div class="card-body p-3 p-lg-4">
        @if (subMode() === 'corrector') {
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
            <div class="d-flex flex-wrap gap-2">
              <button type="button" class="quick-chip" (click)="loadDraft(0)">
                <span class="fas fa-file-import me-1 lexven-gold-text"></span>Cargar borrador #1
              </button>
              <button type="button" class="quick-chip" (click)="loadDraft(1)">
                Cargar escrito #2
              </button>
            </div>

            <div class="d-flex flex-wrap align-items-center gap-3">
              <div class="form-check form-switch mb-0">
                <input
                  class="form-check-input"
                  type="checkbox"
                  id="toggleDiff"
                  [ngModel]="showDiff()"
                  (ngModelChange)="showDiff.set($event)"
                />
                <label class="form-check-label fs-10" for="toggleDiff">Diff</label>
              </div>

              <div class="form-check form-switch mb-0">
                <input
                  class="form-check-input"
                  type="checkbox"
                  id="toggleAnon"
                  [ngModel]="anonymize()"
                  (ngModelChange)="onToggleAnonymize($event)"
                />
                <label class="form-check-label fs-10 text-warning" for="toggleAnon">Anonimizar</label>
              </div>

              <button
                type="button"
                class="btn btn-sm btn-primary fw-bold px-3"
                [disabled]="!draftText().trim() || loading()"
                (click)="runCorrection()"
              >
                {{ loading() ? 'Procesando...' : 'Corregir' }}
              </button>
            </div>
          </div>

          <div class="row g-3 mb-3">
            <div class="col-lg-6">
              <div class="fs-11 text-uppercase fw-semibold text-body-tertiary mb-1">Borrador</div>
              <textarea
                class="form-control legal-serif fs-9"
                rows="8"
                [ngModel]="draftText()"
                (ngModelChange)="draftText.set($event)"
                placeholder="Pegue el texto del escrito..."
              ></textarea>
            </div>

            <div class="col-lg-6">
              <div class="fs-11 text-uppercase fw-semibold text-body-tertiary mb-1">
                Versión Corregida {{ showDiff() ? '(Diff)' : '' }}
              </div>
              <div class="border border-translucent rounded-2 p-3 bg-body-tertiary legal-serif fs-9" style="min-height: 200px;">
                @if (result(); as res) {
                  @if (showDiff()) {
                    <div>
                      @for (seg of res.diff; track $index) {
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
                    <div style="white-space: pre-wrap;">{{ res.corrected }}</div>
                  }
                } @else {
                  <span class="text-body-tertiary">El resultado corregido aparecerá aquí.</span>
                }
              </div>
            </div>
          </div>

          @if (result(); as res) {
            <div class="p-3 rounded border border-success border-opacity-50 bg-success-subtle bg-opacity-10">
              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                <span class="fw-bold text-success fs-10">
                  <span class="fas fa-lock me-1"></span>Escudo de Datos Críticos · {{ res.integrity_summary }}
                </span>
                <span class="badge bg-success text-white">0 Modificaciones</span>
              </div>
              <div class="d-flex flex-wrap gap-2">
                @for (ent of res.entities; track $index) {
                  <span class="entity-lock-pill">
                    <span class="fas fa-lock text-success fs-11"></span>
                    <span class="text-body-tertiary">{{ ent.tipo }}:</span>
                    <strong>{{ res.anonymized && (ent.tipo === 'Nombre' || ent.tipo === 'Cédula') ? '[PROTEGIDO]' : ent.valor }}</strong>
                  </span>
                }
              </div>
            </div>
          }
        }

        @if (subMode() === 'plantillas') {
          <div class="row g-3">
            <div class="col-lg-4">
              <div class="mb-2">
                <label class="form-label fs-10 fw-semibold">Acto Procesal</label>
                <select class="form-select form-select-sm" [ngModel]="tplType()" (ngModelChange)="tplType.set($event)">
                  <option value="auto_interlocutorio">Auto Interlocutorio</option>
                  <option value="decreto_sustanciacion">Decreto de Sustanciación</option>
                  <option value="providencia_admision">Providencia de Admisión</option>
                  <option value="proyecto_sentencia">
                    Proyecto de Sentencia {{ api.role() !== 'Juez' ? '🔒 (Solo Juez)' : '' }}
                  </option>
                </select>
              </div>
              <div class="mb-2">
                <label class="form-label fs-10 fw-semibold">Expediente</label>
                <input class="form-control form-control-sm" [ngModel]="tplExp()" (ngModelChange)="tplExp.set($event)" />
              </div>
              <div class="mb-2">
                <label class="form-label fs-10 fw-semibold">Partes</label>
                <input class="form-control form-control-sm" [ngModel]="tplPartes()" (ngModelChange)="tplPartes.set($event)" />
              </div>
              <div class="mb-3">
                <label class="form-label fs-10 fw-semibold">Asunto</label>
                <input class="form-control form-control-sm" [ngModel]="tplAsunto()" (ngModelChange)="tplAsunto.set($event)" />
              </div>
              <button type="button" class="btn btn-sm btn-primary w-100 fw-bold" (click)="runTemplate()">
                Generar Borrador
              </button>
            </div>

            <div class="col-lg-8">
              @if (tplResult(); as tr) {
                @if (!tr.allowed) {
                  <div class="alert alert-subtle-danger border border-danger fs-9 mb-0">
                    <strong>Restricción RBAC:</strong> {{ tr.error }}
                  </div>
                } @else {
                  <div class="d-flex justify-content-between align-items-center mb-2 fs-10">
                    <span class="badge bg-success-subtle text-success">{{ tr.time_saved }}</span>
                  </div>
                  <pre class="p-3 rounded border border-translucent bg-body-tertiary legal-serif fs-9 mb-0" style="white-space: pre-wrap;">{{ tr.content }}</pre>
                }
              } @else {
                <div class="border border-dashed border-translucent rounded p-4 text-center text-body-tertiary fs-9">
                  Rol activo: <strong>{{ api.role() }}</strong> · Seleccione el tipo de acto y genere el borrador.
                </div>
              }
            </div>
          </div>
        }

        @if (subMode() === 'auditoria') {
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <button type="button" class="quick-chip chip-alert" (click)="loadDraftForAudit()">
              Cargar escrito con citas derogadas
            </button>
            <button type="button" class="btn btn-sm btn-primary fw-bold" [disabled]="!auditText().trim()" (click)="runAudit()">
              Auditar Vigencia
            </button>
          </div>

          <textarea
            class="form-control legal-serif fs-9 mb-3"
            rows="4"
            [ngModel]="auditText()"
            (ngModelChange)="auditText.set($event)"
            placeholder="Pegue el escrito de parte a auditar..."
          ></textarea>

          @if (auditRes(); as ar) {
            <div
              class="alert py-2 px-3 mb-2 fw-bold fs-9"
              [class.alert-subtle-danger]="ar.derogadas > 0"
              [class.alert-subtle-success]="ar.derogadas === 0"
            >
              {{ ar.estado_global }} ({{ ar.total_citas }} citas, {{ ar.derogadas }} derogadas)
            </div>

            <div class="list-group">
              @for (f of ar.findings; track $index) {
                <div class="list-group-item d-flex justify-content-between align-items-center gap-2 py-2">
                  <div class="fs-9">
                    <strong>{{ f.cita }}</strong>
                    <span class="text-body-tertiary ms-2">{{ f.detalle }}</span>
                  </div>
                  <span
                    class="badge"
                    [class.bg-danger]="f.severidad === 'danger'"
                    [class.bg-warning]="f.severidad === 'warning'"
                    [class.bg-success]="f.severidad === 'success'"
                  >
                    {{ f.estado }}
                  </span>
                </div>
              }
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class CorrectorComponent {
  protected readonly api = inject(LexvenApiService);
  readonly sampleDrafts = input<SampleDraft[]>([]);

  readonly subMode = signal<'corrector' | 'plantillas' | 'auditoria'>('corrector');
  readonly draftText = signal<string>('');
  readonly showDiff = signal<boolean>(true);
  readonly anonymize = signal<boolean>(false);
  readonly loading = signal<boolean>(false);
  readonly result = signal<CorrectorResponse | null>(null);

  readonly tplType = signal<string>('auto_interlocutorio');
  readonly tplExp = signal<string>('AP11-V-2026-004812');
  readonly tplPartes = signal<string>('Carlos Mendoza vs. Inversiones Orinoco C.A.');
  readonly tplAsunto = signal<string>('Impulso procesal');
  readonly tplResult = signal<TemplateResponse | null>(null);

  readonly auditText = signal<string>('');
  readonly auditRes = signal<AuditFilingResponse | null>(null);

  constructor() {
    effect(() => {
      const incoming = this.api.sharedDraftText();
      if (incoming) {
        this.draftText.set(incoming);
        this.subMode.set('corrector');
        this.api.sharedDraftText.set('');
        void this.runCorrection();
      }
    });
    effect(() => {
      const incomingAudit = this.api.sharedAuditText();
      if (incomingAudit) {
        this.auditText.set(incomingAudit);
        this.subMode.set('auditoria');
        this.api.sharedAuditText.set('');
        void this.runAudit();
      }
    });
  }

  loadDraft(idx: number): void {
    const drafts = this.sampleDrafts();
    if (drafts[idx]) {
      this.draftText.set(drafts[idx].texto);
      void this.runCorrection();
    }
  }

  onToggleAnonymize(val: boolean): void {
    this.anonymize.set(val);
    if (this.draftText().trim()) {
      void this.runCorrection();
    }
  }

  async runCorrection(): Promise<void> {
    if (!this.draftText().trim()) return;
    this.loading.set(true);
    try {
      const res = await this.api.correctText(this.draftText(), this.anonymize());
      this.result.set(res);
    } finally {
      this.loading.set(false);
    }
  }

  async runTemplate(): Promise<void> {
    const res = await this.api.generateTemplate(
      this.tplType(),
      this.tplExp(),
      this.tplPartes(),
      this.tplAsunto(),
    );
    this.tplResult.set(res);
  }

  loadDraftForAudit(): void {
    const drafts = this.sampleDrafts();
    const target = drafts[1] ?? drafts[0];
    if (target) {
      this.auditText.set(target.texto);
      void this.runAudit();
    }
  }

  async runAudit(): Promise<void> {
    if (!this.auditText().trim()) return;
    const res = await this.api.auditFiling(this.auditText());
    this.auditRes.set(res);
  }
}
