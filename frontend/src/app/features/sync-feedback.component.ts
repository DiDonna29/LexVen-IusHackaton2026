import { Component, OnInit, inject, signal } from '@angular/core';
import { FeedbackSyncState } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-sync-feedback',
  standalone: true,
  template: `
    <div class="d-flex flex-column gap-3">
      <!-- Arquitectura de Escalabilidad Local -> Híbrida Futura -->
      <div class="card">
        <div class="card-body p-3 p-lg-4">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
            <div>
              <span class="vx-phase-tag">[SYNC] ARQUITECTURA HÍBRIDA</span>
              <h5 class="fw-bold mb-1 mt-1">
                <span class="fas fa-arrows-rotate lexven-gold-text me-2"></span>Retroalimentación Local y Sincronización Soberana
              </h5>
              <p class="mb-0 fs-9 text-body-tertiary">
                Opera 100% desconectado hoy; preparado para recibir paquetes delta firmados (TSJ / Gaceta Oficial) y exportar calibración RAG al habilitar conexión institucional.
              </p>
            </div>

            <div class="btn-group btn-group-sm" role="group">
              <button
                type="button"
                class="btn"
                [class.btn-success]="state()?.sync_mode === 'AIR_GAPPED'"
                [class.btn-phoenix-secondary]="state()?.sync_mode !== 'AIR_GAPPED'"
                (click)="setMode('AIR_GAPPED')"
              >
                <span class="fas fa-lock me-1"></span>100% Air-Gapped
              </button>
              <button
                type="button"
                class="btn"
                [class.btn-primary]="state()?.sync_mode === 'HYBRID_SYNC_READY'"
                [class.btn-phoenix-secondary]="state()?.sync_mode !== 'HYBRID_SYNC_READY'"
                (click)="setMode('HYBRID_SYNC_READY')"
              >
                <span class="fas fa-cloud-arrow-down me-1"></span>Sync Controlado (Futuro)
              </button>
            </div>
          </div>

          <div class="mt-3 pt-2 border-top border-translucent d-flex flex-wrap justify-content-between align-items-center gap-2 fs-10 text-body-tertiary">
            <span>Estado: <strong>{{ state()?.last_sync }}</strong></span>
            <span>Precisión validada por operadores: <strong class="text-success">{{ state()?.accuracy_pct ?? 100 }}%</strong></span>
          </div>
        </div>
      </div>

      <div class="row g-3">
        <!-- Paquetes Delta Firmados (Actualización TSJ / Gaceta) -->
        <div class="col-lg-6">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3">
              <span class="fw-bold fs-9">
                <span class="fas fa-certificate lexven-gold-text me-2"></span>Paquetes Oficiales Delta (SHA-256)
              </span>
            </div>
            <div class="card-body p-3 d-flex flex-column gap-2">
              @for (d of state()?.pending_deltas || []; track d.id) {
                <div class="p-3 rounded border border-translucent bg-body-tertiary">
                  <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <strong class="fs-9">{{ d.paquete }}</strong>
                    <span
                      class="badge fs-11"
                      [class.bg-success]="d.estado === 'SINCRONIZADO_Y_SELLADO'"
                      [class.bg-warning]="d.estado !== 'SINCRONIZADO_Y_SELLADO'"
                    >
                      {{ d.estado === 'SINCRONIZADO_Y_SELLADO' ? 'Sincronizado ✓' : 'Pendiente' }}
                    </span>
                  </div>
                  <div class="fs-10 text-body-tertiary mb-2">
                    {{ d.origen }} · +{{ d.nuevos_registros }} registros · {{ d.derogatorias_actualizadas }} derogatorias
                  </div>
                  <div class="d-flex justify-content-between align-items-center gap-2">
                    <span class="sha-chip text-success text-truncate" style="max-width: 240px;">SHA-256: {{ d.sha256 }}</span>
                    @if (d.estado !== 'SINCRONIZADO_Y_SELLADO') {
                      <button type="button" class="btn btn-sm btn-phoenix-primary py-0 px-2 fs-10" (click)="applyDelta(d.id)">
                        Validar y Aplicar
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>

        <!-- Registro de Retroalimentación Humana Local -->
        <div class="col-lg-6">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-thumbs-up text-success me-2"></span>Cola Local de Retroalimentación (RLHF / RAG)
              </span>
              <span class="badge bg-info-subtle text-info">{{ state()?.total_feedback ?? 0 }} registros</span>
            </div>
            <div class="card-body p-3 d-flex flex-column gap-2" style="max-height: 360px; overflow-y: auto;">
              @for (fb of state()?.feedback_items || []; track fb.id) {
                <div class="p-2 px-3 rounded border border-translucent bg-body-tertiary fs-10">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="badge bg-primary-subtle text-primary">{{ fb.role }}</span>
                    <span class="text-body-tertiary">{{ fb.timestamp }}</span>
                  </div>
                  <div class="fw-semibold mb-1">{{ fb.query }}</div>
                  <div class="d-flex align-items-center gap-2">
                    <span
                      class="badge"
                      [class.bg-success-subtle]="fb.rating === 'up'"
                      [class.text-success]="fb.rating === 'up'"
                      [class.bg-danger-subtle]="fb.rating === 'down'"
                      [class.text-danger]="fb.rating === 'down'"
                    >
                      {{ fb.rating === 'up' ? '👍 Cita Exacta' : '👎 Revisar Contexto' }}
                    </span>
                    <span class="text-body-tertiary">{{ fb.comment }}</span>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class SyncFeedbackComponent implements OnInit {
  private readonly api = inject(LexvenApiService);
  readonly state = signal<FeedbackSyncState | null>(null);

  ngOnInit(): void {
    void this.load();
  }

  private async load(): Promise<void> {
    this.state.set(await this.api.getFeedbackSync());
  }

  async setMode(mode: 'AIR_GAPPED' | 'HYBRID_SYNC_READY'): Promise<void> {
    this.state.set(await this.api.toggleSyncMode(mode));
  }

  async applyDelta(id: string): Promise<void> {
    this.state.set(await this.api.applySyncDelta(id));
  }
}
