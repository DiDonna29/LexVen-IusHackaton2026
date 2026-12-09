import { Component, input, output } from '@angular/core';
import { CorpusBodySummary } from '../core/models/lexven.models';

@Component({
  selector: 'app-governance-modal',
  standalone: true,
  template: `
    <div class="modal fade show d-block" tabindex="-1" style="background: rgba(2, 6, 23, 0.78);" role="dialog">
      <div class="modal-dialog modal-xl modal-dialog-scrollable">
        <div class="modal-content border lexven-gold-border shadow-lg">
          <div class="modal-header bg-body-tertiary">
            <div>
              <h5 class="modal-title fw-bold mb-0">
                <span class="fas fa-landmark lexven-gold-text me-2"></span>LexVen · Arquitectura, Corpus y Gobernanza Soberana
              </h5>
              <small class="text-body-tertiary">
                IusHackatón 2026 · Tribunal Supremo de Justicia / Dirección Ejecutiva de la Magistratura (Línea Temática I)
              </small>
            </div>
            <button type="button" class="btn-close" (click)="close.emit()" aria-label="Cerrar"></button>
          </div>

          <div class="modal-body p-4">
            <!-- 4 Capas Desacopladas -->
            <h6 class="fw-bold text-uppercase fs-10 lexven-gold-text mb-3">
              1. Arquitectura Desacoplada de 4 Capas (Sustituible y Soberana)
            </h6>
            <div class="row g-3 mb-4">
              <div class="col-md-3">
                <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                  <div class="fw-bold fs-9 mb-1"><span class="fas fa-microchip text-warning me-1"></span>Capa 1 · SLM Local</div>
                  <p class="fs-10 text-body-tertiary mb-0">
                    <strong>LiquidAI LFM3-1.7B</strong> vía <code>Ollama / llama.cpp</code> (Temp: 0.1, Q4_K_M 1.1 GB o Q8_0 1.85 GB). Solo CPU x86_64 (&lt;2.5 GB RAM).
                  </p>
                </div>
              </div>
              <div class="col-md-3">
                <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                  <div class="fw-bold fs-9 mb-1"><span class="fas fa-diagram-project text-info me-1"></span>Capa 2 · RAG Híbrido</div>
                  <p class="fs-10 text-body-tertiary mb-0">
                    <code>BGE-M3</code> (denso) + <code>BM25/SPLADE</code> (léxico) + <code>bge-reranker-v2-m3</code>. Cero respuestas de memoria.
                  </p>
                </div>
              </div>
              <div class="col-md-3">
                <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                  <div class="fw-bold fs-9 mb-1"><span class="fas fa-database text-success me-1"></span>Capa 3 · Qdrant Local</div>
                  <p class="fs-10 text-body-tertiary mb-0">
                    Corpus indexado artículo por artículo con metadatos de vigencia, gaceta y firma criptográfica <strong>SHA-256</strong>.
                  </p>
                </div>
              </div>
              <div class="col-md-3">
                <div class="p-3 rounded border border-translucent bg-body-tertiary h-100">
                  <div class="fw-bold fs-9 mb-1"><span class="fas fa-shield-halved text-primary me-1"></span>Capa 4 · FastAPI + Phoenix</div>
                  <p class="fs-10 text-body-tertiary mb-0">
                    Orquestación Python 3.12 + Hermes Agent, RBAC Judicial, Bitácora Zero Trust y Frontend Angular + Phoenix UI.
                  </p>
                </div>
              </div>
            </div>

            <!-- Estado del Corpus -->
            <h6 class="fw-bold text-uppercase fs-10 lexven-gold-text mb-2">
              2. Estado del Corpus Jurídico Oficial Indexado (SHA-256)
            </h6>
            <div class="table-responsive mb-4">
              <table class="table table-sm table-bordered fs-9 mb-0">
                <thead>
                  <tr>
                    <th>Cuerpo Legal</th>
                    <th>Gaceta / Fuente</th>
                    <th>Registros</th>
                    <th>Integridad SHA-256</th>
                  </tr>
                </thead>
                <tbody>
                  @for (b of bodies(); track b.cuerpo) {
                    <tr>
                      <td class="fw-bold">{{ b.cuerpo }}</td>
                      <td>{{ b.gaceta }}</td>
                      <td>{{ b.total }} ({{ b.derogados }} derogados)</td>
                      <td class="sha-chip" [class.text-danger]="b.tampered" [class.text-success]="!b.tampered">
                        {{ b.integridad }} · {{ b.sha256.slice(0, 18) }}…
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            <!-- Plan de Despliegue -->
            <h6 class="fw-bold text-uppercase fs-10 lexven-gold-text mb-2">
              3. Plan de Despliegue Progresivo en el Poder Judicial (DEM / TSJ)
            </h6>
            <div class="row g-3 mb-4">
              <div class="col-md-4">
                <div class="p-3 rounded border border-translucent h-100">
                  <span class="badge bg-primary mb-2">Fase I · Piloto (Mes 1–2)</span>
                  <p class="fs-9 mb-0">Tribunales de Primera Instancia Civil y Contencioso Administrativo del Área Metropolitana de Caracas.</p>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border border-translucent h-100">
                  <span class="badge bg-info mb-2">Fase II · Expansión (Mes 3–5)</span>
                  <p class="fs-9 mb-0">Incorporación de materia Laboral, Penal y Constitucional; conexión local con archivo de sentencias del TSJ.</p>
                </div>
              </div>
              <div class="col-md-4">
                <div class="p-3 rounded border border-translucent h-100">
                  <span class="badge bg-success mb-2">Fase III · Nacional (Mes 6+)</span>
                  <p class="fs-9 mb-0">Empaquetado soberano e imágenes preconfiguradas para <strong>Canaima GNU/Linux</strong> en todos los Circuitos Judiciales.</p>
                </div>
              </div>
            </div>

            <!-- Gobernanza, Límites y Licencia -->
            <div class="row g-3">
              <div class="col-md-6">
                <div class="alert alert-subtle-warning mb-0 fs-9 h-100">
                  <h6 class="fw-bold mb-1"><span class="fas fa-scale-balanced me-1"></span>Alcance Responsable y Límites</h6>
                  <ul class="mb-0 ps-3">
                    <li>Asiste y verifica; <strong>no reemplaza el criterio del Juez</strong> ni redacta estrategias litigiosas complejas desde cero.</li>
                    <li>No procesa expedientes de cientos de páginas en una sola consulta; opera por piezas procesales acotadas.</li>
                    <li>Desacoplado: permite actualizar el motor SLM en el futuro sin reconstruir la base legal.</li>
                  </ul>
                </div>
              </div>
              <div class="col-md-6">
                <div class="alert alert-subtle-info mb-0 fs-9 h-100">
                  <h6 class="fw-bold mb-1"><span class="fas fa-gavel me-1"></span>Cumplimiento Legal y Licenciamiento</h6>
                  <ul class="mb-0 ps-3">
                    <li>Cumple <strong>Arts. 26 y 257 CRBV</strong> y <strong>Arts. 1, 4 y 33 Ley de Infogobierno</strong> (soberanía y software libre).</li>
                    <li>Requiere validación jurídica institucional previa de la <strong>LFM Open License v1.0</strong> para uso en entes públicos.</li>
                    <li><strong>Equipo LexVen (DEM):</strong> Elvis Rivero, John Di Donna, Josma Aguilera y Miguel Blanco.</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer bg-body-tertiary">
            <button type="button" class="btn btn-primary" (click)="close.emit()">Entendido · Volver a LexVen</button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class GovernanceModalComponent {
  readonly bodies = input<CorpusBodySummary[]>([]);
  readonly close = output<void>();
}
