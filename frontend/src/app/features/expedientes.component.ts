import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatHistoryRecord } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-expedientes',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="d-flex flex-column gap-3">
      <!-- Indicadores del Historial -->
      <div class="row g-3">
        <div class="col-sm-4">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Conversaciones Guardadas</div>
              <div class="fs-3 fw-bold mb-0">{{ allTotal() }}</div>
            </div>
          </div>
        </div>
        <div class="col-sm-4">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Con Alerta de Vigencia</div>
              <div class="fs-3 fw-bold text-warning mb-0">{{ alertCount() }}</div>
            </div>
          </div>
        </div>
        <div class="col-sm-4">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Página Actual</div>
              <div class="fs-3 fw-bold text-primary mb-0">{{ page() }} / {{ totalPages() }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Listado Paginado de Consultas y Conversaciones con LEX AI -->
      <div class="card">
        <div class="card-header py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h5 class="mb-0 fw-bold fs-8">
              <span class="fas fa-clock-rotate-left text-primary me-2"></span>Historial de Consultas con LEX AI
            </h5>
            <small class="text-body-tertiary fs-11">
              Cada conversación realizada con el asistente queda registrada automáticamente para consulta, seguimiento y exportación.
            </small>
          </div>

          <div class="d-flex flex-wrap align-items-center gap-2">
            <input
              type="text"
              class="form-control form-control-sm"
              style="width: 220px;"
              placeholder="Buscar tema, norma o texto..."
              [ngModel]="searchTerm()"
              (ngModelChange)="onSearchChange($event)"
            />

            <select
              class="form-select form-select-sm w-auto"
              [ngModel]="selectedMateria()"
              (ngModelChange)="onMateriaChange($event)"
              title="Filtrar por materia"
            >
              @for (m of materias; track m) {
                <option [value]="m">{{ m === 'Todas' ? 'Todas las materias' : m }}</option>
              }
            </select>

            <select
              class="form-select form-select-sm w-auto"
              [ngModel]="pageSize()"
              (ngModelChange)="onPageSizeChange($event)"
              title="Registros por página"
            >
              <option [ngValue]="5">5 / pág.</option>
              <option [ngValue]="6">6 / pág.</option>
              <option [ngValue]="10">10 / pág.</option>
            </select>

            <button type="button" class="btn btn-sm vx-cta-primary fw-semibold" (click)="startNewConsultation()">
              <span class="fas fa-plus me-1"></span>Nueva consulta
            </button>
          </div>
        </div>

        <div class="table-responsive">
          <table class="table table-hover align-middle mb-0 fs-9">
            <thead>
              <tr class="vx-mono text-body-tertiary fs-11">
                <th class="ps-3">FECHA</th>
                <th>CONVERSACIÓN / CONSULTA</th>
                <th>MATERIA</th>
                <th>MENSAJES Y FUENTES</th>
                <th>VIGENCIA</th>
                <th class="text-end pe-3">ACCIONES</th>
              </tr>
            </thead>
            <tbody>
              @if (loading()) {
                <tr>
                  <td colspan="6" class="text-center py-4 text-body-tertiary">
                    <span class="fas fa-spinner fa-spin me-2 text-primary"></span>Cargando historial...
                  </td>
                </tr>
              } @else if (records().length === 0) {
                <tr>
                  <td colspan="6" class="text-center py-4 text-body-tertiary">
                    No se encontraron conversaciones para los filtros seleccionados.
                  </td>
                </tr>
              } @else {
                @for (rec of records(); track rec.id) {
                  <tr
                    style="cursor: pointer;"
                    [class.table-active]="selectedRecord()?.id === rec.id"
                    (click)="selectRecord(rec)"
                  >
                    <td class="ps-3 vx-mono fs-11 text-body-tertiary text-nowrap">{{ rec.fecha }}</td>
                    <td style="max-width: 340px;">
                      <div class="fw-semibold text-truncate">{{ rec.titulo }}</div>
                      <div class="fs-11 text-body-tertiary text-truncate">
                        @if (rec.doc_filename) {
                          <span class="fas fa-paperclip text-primary me-1"></span>{{ rec.doc_filename }} ·
                        }
                        {{ previewAnswer(rec) }}
                      </div>
                    </td>
                    <td>
                      <span class="vx-chip">{{ rec.materia }}</span>
                    </td>
                    <td class="fs-11 text-body-secondary">
                      <div>{{ rec.mensajes.length }} mensajes</div>
                      <div class="text-body-tertiary text-truncate" style="max-width: 190px;">
                        {{ rec.fuentes.length ? rec.fuentes.join(', ') : 'Consulta general' }}
                      </div>
                    </td>
                    <td>
                      <span
                        class="badge fs-11"
                        [class.bg-warning-subtle]="rec.alerta_vigencia"
                        [class.text-warning]="rec.alerta_vigencia"
                        [class.bg-success-subtle]="!rec.alerta_vigencia"
                        [class.text-success]="!rec.alerta_vigencia"
                      >
                        {{ rec.alerta_vigencia ? 'ALERTA DEROGADA' : 'VIGENTE' }}
                      </span>
                    </td>
                    <td class="text-end pe-3" (click)="$event.stopPropagation()">
                      <div class="btn-group btn-group-sm">
                        <button
                          type="button"
                          class="btn btn-phoenix-secondary"
                          (click)="selectRecord(rec)"
                          title="Ver conversación completa"
                        >
                          <span class="fas fa-eye"></span>
                        </button>
                        <button
                          type="button"
                          class="btn btn-phoenix-primary"
                          (click)="continueInChat(rec)"
                          title="Reabrir y continuar en Chat LEX AI"
                        >
                          <span class="fas fa-comments me-1"></span>Continuar
                        </button>
                        <button
                          type="button"
                          class="btn btn-phoenix-secondary"
                          (click)="exportTxt(rec)"
                          title="Descargar conversación (.TXT)"
                        >
                          <span class="fas fa-download"></span>
                        </button>
                        <button
                          type="button"
                          class="btn btn-phoenix-secondary text-danger"
                          (click)="removeRecord(rec)"
                          title="Eliminar registro"
                        >
                          <span class="fas fa-trash"></span>
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>

        <!-- Barra de Paginado -->
        <div class="card-footer py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2 border-top border-translucent">
          <span class="vx-mono fs-11 text-body-tertiary">
            Mostrando {{ rangeStart() }}–{{ rangeEnd() }} de {{ total() }} registro(s)
          </span>

          <div class="d-flex align-items-center gap-1">
            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary"
              [disabled]="page() <= 1 || loading()"
              (click)="goToPage(page() - 1)"
            >
              Anterior
            </button>

            @for (p of pageNumbers(); track p) {
              <button
                type="button"
                class="btn btn-sm"
                [class.btn-primary]="p === page()"
                [class.btn-phoenix-secondary]="p !== page()"
                [disabled]="loading()"
                (click)="goToPage(p)"
              >
                {{ p }}
              </button>
            }

            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary"
              [disabled]="page() >= totalPages() || loading()"
              (click)="goToPage(page() + 1)"
            >
              Siguiente
            </button>
          </div>
        </div>
      </div>

      <!-- Detalle de la Conversación Seleccionada -->
      @if (selectedRecord(); as rec) {
        <div class="card">
          <div class="card-header py-2 px-3 d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div>
              <span class="vx-mono fs-11 text-body-tertiary me-2">{{ rec.fecha }} · {{ rec.materia }}</span>
              <strong class="fs-9">{{ rec.titulo }}</strong>
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm vx-cta-primary" (click)="continueInChat(rec)">
                <span class="fas fa-comments me-1"></span>Continuar en Chat LEX AI
              </button>
              <button type="button" class="btn btn-sm btn-phoenix-secondary" (click)="exportTxt(rec)">
                <span class="fas fa-download me-1"></span>Exportar .TXT
              </button>
              <button type="button" class="btn-close btn-sm align-self-center ms-1" (click)="selectedRecord.set(null)"></button>
            </div>
          </div>

          <div class="card-body p-3 d-flex flex-column gap-3">
            @if (rec.fuentes.length > 0) {
              <div class="d-flex flex-wrap align-items-center gap-2 pb-2 border-bottom border-translucent">
                <span class="vx-mono fs-11 text-body-tertiary">Fuentes citadas:</span>
                @for (f of rec.fuentes; track f) {
                  <span class="vx-chip">{{ f }}</span>
                }
              </div>
            }

            <div class="d-flex flex-column gap-2">
              @for (m of rec.mensajes; track $index) {
                <div
                  class="p-3 rounded border border-translucent"
                  [class.bg-body-tertiary]="m.role === 'user'"
                  [class.bg-body-emphasis]="m.role === 'assistant'"
                >
                  <div class="d-flex justify-content-between align-items-center mb-1 fs-11 text-body-tertiary">
                    <strong class="text-body">{{ m.role === 'user' ? 'Consulta del usuario' : 'LEX AI' }}</strong>
                    <span class="vx-mono">{{ m.timestamp }}</span>
                  </div>
                  <div class="fs-9" style="white-space: pre-wrap; line-height: 1.6;">{{ m.content }}</div>
                </div>
              }
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class ExpedientesComponent implements OnInit {
  private readonly api = inject(LexvenApiService);

  readonly materias = [
    'Todas',
    'Constitucional',
    'Civil',
    'Penal',
    'Laboral',
    'Familia y Protección',
    'Contencioso-Administrativo',
    'Mercantil',
  ];

  readonly records = signal<ChatHistoryRecord[]>([]);
  readonly selectedRecord = signal<ChatHistoryRecord | null>(null);
  readonly loading = signal<boolean>(false);
  readonly searchTerm = signal<string>('');
  readonly selectedMateria = signal<string>('Todas');
  readonly page = signal<number>(1);
  readonly pageSize = signal<number>(6);
  readonly total = signal<number>(0);
  readonly allTotal = signal<number>(0);
  readonly alertCount = signal<number>(0);
  readonly totalPages = signal<number>(1);

  readonly pageNumbers = computed(() => {
    const count = this.totalPages();
    return Array.from({ length: count }, (_, i) => i + 1);
  });

  readonly rangeStart = computed(() => {
    if (this.total() === 0) return 0;
    return (this.page() - 1) * this.pageSize() + 1;
  });

  readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));

  ngOnInit(): void {
    void this.loadPage();
  }

  async loadPage(): Promise<void> {
    this.loading.set(true);
    try {
      const res = await this.api.getChatHistory(
        this.searchTerm(),
        this.selectedMateria(),
        this.page(),
        this.pageSize(),
      );
      this.records.set(res.items);
      this.total.set(res.total);
      this.allTotal.set(res.all_total);
      this.alertCount.set(res.alert_count);
      this.page.set(res.page);
      this.totalPages.set(res.total_pages);
      if (res.items.length > 0 && !this.selectedRecord()) {
        this.selectedRecord.set(res.items[0]);
      }
    } finally {
      this.loading.set(false);
    }
  }

  onSearchChange(val: string): void {
    this.searchTerm.set(val);
    this.page.set(1);
    void this.loadPage();
  }

  onMateriaChange(val: string): void {
    this.selectedMateria.set(val);
    this.page.set(1);
    void this.loadPage();
  }

  onPageSizeChange(val: number): void {
    this.pageSize.set(Number(val) || 6);
    this.page.set(1);
    void this.loadPage();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages() || p === this.page()) return;
    this.page.set(p);
    void this.loadPage();
  }

  selectRecord(rec: ChatHistoryRecord): void {
    this.selectedRecord.set(rec);
  }

  previewAnswer(rec: ChatHistoryRecord): string {
    const ai = rec.mensajes.find((m) => m.role === 'assistant');
    return ai ? ai.content.replace(/\*\*/g, '').slice(0, 95) : 'Sin respuesta registrada';
  }

  continueInChat(rec: ChatHistoryRecord): void {
    this.api.loadedChatSession.set(rec);
    this.api.activeTab.set('bibliotecario');
  }

  startNewConsultation(): void {
    this.api.activeTab.set('bibliotecario');
  }

  exportTxt(rec: ChatHistoryRecord): void {
    const lines = [
      `LEXVEN · HISTORIAL DE CONSULTA JURÍDICA`,
      `Título: ${rec.titulo}`,
      `Fecha: ${rec.fecha} | Materia: ${rec.materia}`,
      `Fuentes: ${rec.fuentes.join(', ') || 'Consulta general'}`,
      ``,
      ...rec.mensajes.map(
        (m) => `[${m.timestamp}] ${m.role === 'user' ? 'USUARIO' : 'LEX AI'}:\n${m.content}\n`,
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `consulta_${rec.id}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async removeRecord(rec: ChatHistoryRecord): Promise<void> {
    await this.api.deleteChatHistory(rec.id);
    if (this.selectedRecord()?.id === rec.id) {
      this.selectedRecord.set(null);
    }
    void this.loadPage();
  }
}
