import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { JudicialCase } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-expedientes',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="d-flex flex-column gap-3">
      <div class="card border border-translucent shadow-sm">
        <div class="card-header bg-body-tertiary py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <h5 class="mb-0 fw-bold fs-8">
            <span class="fas fa-folder-open lexven-gold-text me-2"></span>Gestor Local de Expedientes
          </h5>
          <div class="d-flex flex-wrap gap-2">
            <input
              type="text"
              class="form-control form-control-sm w-auto"
              placeholder="Filtrar por N°, partes o materia..."
              [ngModel]="searchTerm()"
              (ngModelChange)="searchTerm.set($event)"
            />
            <button type="button" class="btn btn-sm btn-primary fw-bold" (click)="showNewForm.set(!showNewForm())">
              <span class="fas fa-plus me-1"></span>Nuevo Expediente
            </button>
          </div>
        </div>

        @if (showNewForm()) {
          <div class="card-body border-bottom border-translucent bg-body-tertiary p-3">
            <div class="row g-2 align-items-end">
              <div class="col-md-3">
                <label class="form-label fs-11 fw-semibold">N° Expediente</label>
                <input class="form-control form-control-sm" [ngModel]="newExp()" (ngModelChange)="newExp.set($event)" placeholder="AP11-V-2026-005501" />
              </div>
              <div class="col-md-2">
                <label class="form-label fs-11 fw-semibold">Materia</label>
                <select class="form-select form-select-sm" [ngModel]="newMateria()" (ngModelChange)="newMateria.set($event)">
                  <option>Civil</option>
                  <option>Mercantil</option>
                  <option>Penal</option>
                  <option>Laboral</option>
                  <option>Familia y Protección</option>
                  <option>Contencioso-Administrativo</option>
                </select>
              </div>
              <div class="col-md-3">
                <label class="form-label fs-11 fw-semibold">Partes</label>
                <input class="form-control form-control-sm" [ngModel]="newPartes()" (ngModelChange)="newPartes.set($event)" placeholder="Actor vs. Demandado" />
              </div>
              <div class="col-md-3">
                <label class="form-label fs-11 fw-semibold">Síntesis / Asunto</label>
                <input class="form-control form-control-sm" [ngModel]="newResumen()" (ngModelChange)="newResumen.set($event)" placeholder="Objeto procesal..." />
              </div>
              <div class="col-md-1">
                <button type="button" class="btn btn-sm btn-success w-100 fw-bold" (click)="createCase()">Guardar</button>
              </div>
            </div>
          </div>
        }

        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0 fs-9">
            <thead>
              <tr class="text-body-tertiary fs-10">
                <th class="ps-3">Expediente / Tribunal</th>
                <th>Materia</th>
                <th>Partes y Síntesis</th>
                <th>Estado</th>
                <th>Próximo Acto</th>
                <th class="text-end pe-3">Herramientas</th>
              </tr>
            </thead>
            <tbody>
              @for (c of filteredCases(); track c.expediente) {
                <tr>
                  <td class="ps-3">
                    <div class="fw-bold lexven-gold-text text-nowrap">{{ c.expediente }}</div>
                    <div class="fs-11 text-body-tertiary text-truncate" style="max-width: 190px;">{{ c.tribunal }}</div>
                  </td>
                  <td><span class="badge bg-primary-subtle text-primary">{{ c.materia }}</span></td>
                  <td style="max-width: 220px;">
                    <div class="fw-semibold text-truncate">{{ c.partes }}</div>
                    <div class="fs-11 text-body-tertiary text-truncate">{{ c.resumen }}</div>
                  </td>
                  <td>
                    <span
                      class="badge"
                      [class.bg-danger-subtle]="c.severidad === 'danger'"
                      [class.text-danger]="c.severidad === 'danger'"
                      [class.bg-warning-subtle]="c.severidad === 'warning'"
                      [class.text-warning]="c.severidad === 'warning'"
                      [class.bg-info-subtle]="c.severidad === 'info'"
                      [class.text-info]="c.severidad === 'info'"
                      [class.bg-success-subtle]="c.severidad === 'success'"
                      [class.text-success]="c.severidad === 'success'"
                    >
                      {{ c.estado }}
                    </span>
                  </td>
                  <td class="fs-10">{{ c.vence }}</td>
                  <td class="text-end pe-3">
                    <div class="btn-group btn-group-sm">
                      <button type="button" class="btn btn-phoenix-secondary" (click)="openInChat(c)" title="Consultar en Chat IA">
                        <span class="fas fa-comments"></span>
                      </button>
                      <button type="button" class="btn btn-phoenix-secondary" (click)="openInCorrector(c, false)" title="Corregir escrito">
                        <span class="fas fa-file-signature"></span>
                      </button>
                      <button type="button" class="btn btn-phoenix-secondary text-danger" (click)="openInCorrector(c, true)" title="Auditar vigencia">
                        <span class="fas fa-shield-halved"></span>
                      </button>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
})
export class ExpedientesComponent implements OnInit {
  private readonly api = inject(LexvenApiService);

  readonly cases = signal<JudicialCase[]>([]);
  readonly searchTerm = signal<string>('');
  readonly showNewForm = signal<boolean>(false);

  readonly newExp = signal<string>('');
  readonly newMateria = signal<string>('Civil');
  readonly newPartes = signal<string>('');
  readonly newResumen = signal<string>('');

  readonly filteredCases = computed(() => {
    const q = this.searchTerm().trim().toLowerCase();
    if (!q) return this.cases();
    return this.cases().filter((c) =>
      `${c.expediente} ${c.materia} ${c.partes} ${c.resumen}`.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.cases.set(await this.api.getExpedientes());
  }

  async createCase(): Promise<void> {
    const updated = await this.api.addExpediente({
      expediente: this.newExp(),
      materia: this.newMateria(),
      partes: this.newPartes(),
      resumen: this.newResumen(),
    });
    this.cases.set(updated);
    this.newExp.set('');
    this.newPartes.set('');
    this.newResumen.set('');
    this.showNewForm.set(false);
  }

  openInChat(c: JudicialCase): void {
    this.api.activeExpediente.set(c.expediente);
    this.api.sharedChatQuery.set(`En el marco de la materia ${c.materia}, analiza el caso: ${c.resumen}`);
    this.api.activeTab.set('bibliotecario');
  }

  openInCorrector(c: JudicialCase, audit: boolean): void {
    this.api.activeExpediente.set(c.expediente);
    const txt = c.borrador_inicial || `${c.expediente} (${c.partes}): ${c.resumen}`;
    if (audit) {
      this.api.sharedAuditText.set(txt);
    } else {
      this.api.sharedDraftText.set(txt);
    }
    this.api.activeTab.set('corrector');
  }
}
