import { Component, OnInit, inject, signal } from '@angular/core';
import { CorpusBodySummary } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-boveda',
  standalone: true,
  template: `
    <div class="d-flex flex-column gap-3">
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
        <h5 class="mb-0 fw-bold">
          <span class="fas fa-database lexven-gold-text me-2"></span>Bóveda Normativa · SHA-256
        </h5>
        <span class="badge bg-success-subtle text-success">{{ totalRecords() }} registros verificados</span>
      </div>

      @if (tamperAlert()) {
        <div class="alert alert-danger border border-danger py-2 px-3 mb-0 fs-9">
          <strong>BLOQUEO ZERO TRUST:</strong> Alteración detectada en <strong>{{ tamperAlert() }}</strong>. Emisión bloqueada.
        </div>
      }

      <div class="row g-3">
        @for (body of bodies(); track body.cuerpo) {
          <div class="col-md-6">
            <div
              class="card h-100 border shadow-sm"
              [class.border-danger]="body.tampered"
              [class.border-translucent]="!body.tampered"
            >
              <div class="card-body p-3 d-flex flex-column justify-content-between gap-2">
                <div>
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <h6 class="fw-bold mb-0">{{ body.cuerpo }}</h6>
                    <span class="badge" [class.bg-danger]="body.tampered" [class.bg-success]="!body.tampered">
                      {{ body.tampered ? 'ALTERADO' : 'SHA-256 OK' }}
                    </span>
                  </div>
                  <div class="fs-10 text-body-tertiary mb-2">{{ body.gaceta }} · {{ body.total }} registros ({{ body.derogados }} derogados)</div>
                  <div class="p-2 rounded bg-body-tertiary sha-chip text-truncate">
                    {{ body.sha256 }}
                  </div>
                </div>

                <div class="d-flex justify-content-between align-items-center pt-2 border-top border-translucent">
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary"
                    (click)="selectedBody.set(selectedBody()?.cuerpo === body.cuerpo ? null : body)"
                  >
                    {{ selectedBody()?.cuerpo === body.cuerpo ? 'Ocultar' : 'Ver registros' }}
                  </button>

                  @if (!body.tampered) {
                    <button type="button" class="btn btn-sm btn-phoenix-danger" (click)="toggleTamper(body.cuerpo, true)">
                      Simular alteración
                    </button>
                  } @else {
                    <button type="button" class="btn btn-sm btn-success" (click)="toggleTamper(body.cuerpo, false)">
                      Restaurar
                    </button>
                  }
                </div>
              </div>
            </div>
          </div>
        }
      </div>

      @if (selectedBody(); as sb) {
        <div class="card border border-translucent shadow-sm">
          <div class="card-header bg-body-tertiary d-flex justify-content-between align-items-center py-2 px-3">
            <span class="fw-bold fs-9">{{ sb.cuerpo }} ({{ sb.items.length }})</span>
            <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none" (click)="selectedBody.set(null)">Cerrar</button>
          </div>
          <div class="table-responsive">
            <table class="table table-sm table-hover mb-0 fs-9">
              <tbody>
                @for (item of sb.items; track item.id) {
                  <tr>
                    <td class="fw-bold">{{ item.articulo || item.sentencia }}</td>
                    <td>{{ item.titulo || item.tema }}</td>
                    <td>
                      <span
                        class="badge"
                        [class.bg-success]="item.vigencia === 'VIGENTE'"
                        [class.bg-warning]="item.vigencia === 'REFORMADO'"
                        [class.bg-danger]="item.vigencia === 'DEROGADO'"
                      >
                        {{ item.vigencia }}
                      </span>
                    </td>
                    <td class="sha-chip">{{ item.sha256.slice(0, 14) }}…</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
})
export class BovedaComponent implements OnInit {
  private readonly api = inject(LexvenApiService);

  readonly bodies = signal<CorpusBodySummary[]>([]);
  readonly totalRecords = signal<number>(0);
  readonly tamperAlert = signal<string>('');
  readonly selectedBody = signal<CorpusBodySummary | null>(null);

  ngOnInit(): void {
    void this.loadCorpus();
  }

  async loadCorpus(): Promise<void> {
    const res = await this.api.getCorpus();
    this.bodies.set(res.bodies);
    this.totalRecords.set(res.total_records);
    this.tamperAlert.set(res.tampered_bodies.join(', '));
  }

  async toggleTamper(cuerpo: string, tamper: boolean): Promise<void> {
    const res = await this.api.toggleTamper(cuerpo, tamper);
    this.bodies.set(res.bodies);
    const altered = res.bodies.filter((b) => b.tampered).map((b) => b.cuerpo);
    this.tamperAlert.set(altered.join(', '));
  }
}
