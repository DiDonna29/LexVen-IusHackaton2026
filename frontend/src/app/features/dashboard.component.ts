import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, effect, inject, signal } from '@angular/core';
import { DashboardMetrics, JudicialCase } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const echarts: any;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  template: `
    <div class="d-flex flex-column gap-4">
      <!-- ENCABEZADO OPERATIVO DEL GESTOR JURÍDICO -->
      <section class="vx-hero">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div class="vx-mono fs-11 text-body-tertiary mb-1">
              SISTEMA DE CONSULTA Y GESTIÓN DOCUMENTAL · {{ metrics()?.sync_mode === 'AIR_GAPPED' ? 'ENTORNO LOCAL' : 'MODO HÍBRIDO' }}
            </div>
            <h2 class="fw-bold mb-2">Panel de Despacho Jurídico</h2>
            <p class="fs-9 text-body-secondary mb-0" style="max-width: 62ch; line-height: 1.55;">
              Consulta normativa sobre leyes venezolanas y jurisprudencia del TSJ, revisión formal de escritos y digitalización documental local.
            </p>
          </div>
          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-sm vx-cta-primary px-3 py-2" (click)="api.activeTab.set('bibliotecario')">
              <span class="fas fa-comments me-2"></span>Abrir Consulta
            </button>
            <button type="button" class="btn btn-sm btn-phoenix-secondary px-3 py-2" (click)="api.activeTab.set('corrector')">
              <span class="fas fa-file-signature me-2"></span>Corrector de Escritos
            </button>
            <button type="button" class="btn btn-sm btn-phoenix-secondary px-3 py-2" (click)="api.activeTab.set('expedientes')">
              <span class="fas fa-clock-rotate-left me-2"></span>Historial de Consultas
            </button>
          </div>
        </div>
      </section>

      <!-- 4 INDICADORES OPERATIVOS SOBRIOS -->
      <div class="row g-3">
        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Normas y Fallos</div>
              <div class="fs-3 fw-bold mb-1">{{ metrics()?.total_records ?? 67 }}</div>
              <div class="fs-11 text-body-tertiary">
                {{ metrics()?.articles_count ?? 34 }} normas · {{ metrics()?.jurisprudence_count ?? 33 }} sentencias TSJ
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Expedientes Activos</div>
              <div class="fs-3 fw-bold mb-1">{{ metrics()?.expedientes_count ?? 5 }}</div>
              <div class="fs-11 text-warning">
                {{ metrics()?.derogados_count ?? 5 }} normas derogadas vigiladas
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Motor IA Local</div>
              <div class="fs-5 fw-bold mb-1 text-primary">
                {{ api.health()?.lfm3?.available ? 'LFM3-1.7B Activo' : 'BM25 Local' }}
              </div>
              <div class="fs-11 text-body-tertiary">
                Latencia actual: {{ api.lastLatencyMs() }} ms
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card h-100">
            <div class="card-body p-3">
              <div class="vx-mono fs-11 text-uppercase text-body-tertiary mb-1">Registro Documental</div>
              <div class="fs-3 fw-bold mb-1">{{ metrics()?.audit_count ?? api.auditEntries().length }}</div>
              <div class="fs-11 text-body-tertiary">
                Bitácora SHA-256 · Actualizado hoy
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- MÓDULOS OPERATIVOS EN FORMATO TABLA SOBRIA -->
      <div class="card">
        <div class="card-header py-2 px-3 d-flex justify-content-between align-items-center">
          <span class="fw-bold fs-9">Módulos de Trabajo Jurídico</span>
          <span class="vx-mono fs-11 text-body-tertiary">Procesamiento local</span>
        </div>
        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0 fs-9">
            <thead>
              <tr class="vx-mono text-body-tertiary fs-11">
                <th class="ps-3">MÓDULO</th>
                <th>FUNCIÓN OPERATIVA</th>
                <th>ALCANCE / FORMATO</th>
                <th class="text-end pe-3">ACCESO</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="ps-3 fw-semibold">Consulta Jurídica (LEX AI)</td>
                <td class="text-body-secondary">Consultas por texto o dictado de voz sobre normativa venezolana y sentencias TSJ.</td>
                <td class="vx-mono fs-11 text-body-tertiary">LFM3-1.7B · BM25</td>
                <td class="text-end pe-3">
                  <button type="button" class="btn btn-sm btn-phoenix-secondary py-0 px-2 fs-11" (click)="api.activeTab.set('bibliotecario')">Abrir</button>
                </td>
              </tr>
              <tr>
                <td class="ps-3 fw-semibold">Corrector de Escritos</td>
                <td class="text-body-secondary">Revisión formal, comparación Diff, anonimización y exportación de escritos.</td>
                <td class="vx-mono fs-11 text-body-tertiary">PDF · DOCX · TXT</td>
                <td class="text-end pe-3">
                  <button type="button" class="btn btn-sm btn-phoenix-secondary py-0 px-2 fs-11" (click)="api.activeTab.set('corrector')">Abrir</button>
                </td>
              </tr>
              <tr>
                <td class="ps-3 fw-semibold">Digitalización OCR</td>
                <td class="text-body-secondary">Extracción y transcripción local de texto desde imágenes y documentos escaneados.</td>
                <td class="vx-mono fs-11 text-body-tertiary">PNG · JPG · PDF</td>
                <td class="text-end pe-3">
                  <button type="button" class="btn btn-sm btn-phoenix-secondary py-0 px-2 fs-11" (click)="api.activeTab.set('ocr')">Abrir</button>
                </td>
              </tr>
              <tr>
                <td class="ps-3 fw-semibold">Normativa y Corpus</td>
                <td class="text-body-secondary">Inspección de vigencia normativa, integridad SHA-256 y detección de derogatorias.</td>
                <td class="vx-mono fs-11 text-body-tertiary">CRBV · CC · CP · TSJ</td>
                <td class="text-end pe-3">
                  <button type="button" class="btn btn-sm btn-phoenix-secondary py-0 px-2 fs-11" (click)="api.activeTab.set('boveda')">Abrir</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- GRÁFICAS ANALÍTICAS OFFLINE -->
      <div class="row g-3">
        <div class="col-lg-7">
          <div class="card h-100">
            <div class="card-header py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-chart-bar lexven-gold-text me-2"></span>Reducción de Tiempos por Acto Procesal (min)
              </span>
              <span class="vx-mono fs-11 text-body-tertiary">MANUAL VS LEXVEN</span>
            </div>
            <div class="card-body p-2">
              <div #chartTiempo style="height: 250px; width: 100%;"></div>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="card h-100">
            <div class="card-header py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-chart-pie lexven-gold-text me-2"></span>Cobertura del Corpus por Materia
              </span>
              <span class="vx-mono fs-11 text-body-tertiary">7 MATERIAS VE</span>
            </div>
            <div class="card-body p-2">
              <div #chartMateria style="height: 250px; width: 100%;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- CAUSAS RECIENTES DEL DESPACHO -->
      <div class="card">
        <div class="card-header py-2 px-3 d-flex justify-content-between align-items-center">
          <span class="fw-bold fs-9">
            <span class="fas fa-briefcase lexven-gold-text me-2"></span>Causas Recientes del Despacho
          </span>
          <button type="button" class="btn btn-sm btn-link text-decoration-none p-0 vx-mono fs-11" (click)="api.activeTab.set('expedientes')">
            Ver expedientes →
          </button>
        </div>
        <div class="table-responsive">
          <table class="table table-sm table-hover align-middle mb-0 fs-9">
            <thead>
              <tr class="vx-mono text-body-tertiary fs-11">
                <th class="ps-3">EXPEDIENTE</th>
                <th>MATERIA</th>
                <th>ESTADO</th>
                <th>VENCIMIENTO</th>
                <th class="text-end pe-3">ACCIÓN</th>
              </tr>
            </thead>
            <tbody>
              @for (c of metrics()?.recent_cases || []; track c.expediente) {
                <tr>
                  <td class="ps-3">
                    <div class="fw-bold vx-mono fs-10">{{ c.expediente }}</div>
                    <div class="fs-11 text-body-tertiary text-truncate" style="max-width: 240px;">{{ c.partes }}</div>
                  </td>
                  <td><span class="vx-chip">{{ c.materia }}</span></td>
                  <td>
                    <span
                      class="badge vx-mono fs-11"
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
                  <td class="vx-mono fs-11">{{ c.vence }}</td>
                  <td class="text-end pe-3">
                    <button
                      type="button"
                      class="btn btn-sm btn-phoenix-primary py-0 px-2 vx-mono fs-11"
                      (click)="openCaseInCorrector(c)"
                    >
                      {{ c.severidad === 'danger' ? 'Corregir' : 'Trabajar' }}
                    </button>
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
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  protected readonly api = inject(LexvenApiService);

  @ViewChild('chartTiempo') private chartTiempoRef?: ElementRef<HTMLElement>;
  @ViewChild('chartMateria') private chartMateriaRef?: ElementRef<HTMLElement>;

  readonly metrics = signal<DashboardMetrics | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private chartTiempoInst: any = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private chartMateriaInst: any = null;
  private resizeHandler = () => {
    this.chartTiempoInst?.resize();
    this.chartMateriaInst?.resize();
  };

  constructor() {
    effect(() => {
      // Re-render charts synchronously before ViewTransition captures the frame
      const isDark = this.api.darkTheme();
      const m = this.metrics();
      if (m) {
        this.renderCharts(m, isDark);
      }
    });
  }

  ngOnInit(): void {
    void this.loadMetrics();
  }

  ngAfterViewInit(): void {
    window.addEventListener('resize', this.resizeHandler);
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.chartTiempoInst?.dispose();
    this.chartMateriaInst?.dispose();
  }

  private async loadMetrics(): Promise<void> {
    try {
      const m = await this.api.getDashboard();
      this.metrics.set(m);
      setTimeout(() => this.renderCharts(m), 50);
    } catch {
      // ignore
    }
  }

  openCaseInCorrector(c: JudicialCase): void {
    this.api.activeExpediente.set(c.expediente);
    if (c.severidad === 'danger') {
      this.api.sharedAuditText.set(c.borrador_inicial);
    } else {
      this.api.sharedDraftText.set(c.borrador_inicial);
    }
    this.api.activeTab.set('corrector');
  }

  private renderCharts(m: DashboardMetrics, darkOverride?: boolean): void {
    if (typeof echarts === 'undefined') return;
    const isDark = darkOverride ?? this.api.darkTheme();
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridBorder = isDark ? 'rgba(51, 65, 85, 0.45)' : 'rgba(203, 213, 225, 0.7)';
    const accentColor = isDark ? '#3b82f6' : '#1d4ed8';
    const secondaryColor = isDark ? '#334155' : '#94a3b8';

    if (this.chartTiempoRef?.nativeElement) {
      this.chartTiempoInst?.dispose();
      this.chartTiempoInst = echarts.init(this.chartTiempoRef.nativeElement);
      this.chartTiempoInst.setOption({
        tooltip: { trigger: 'axis' },
        legend: { textStyle: { color: textColor, fontSize: 11 }, bottom: 0 },
        grid: { left: 16, right: 16, top: 18, bottom: 38, containLabel: true },
        xAxis: {
          type: 'category',
          data: m.time_saved_series.map((s) => s.label),
          axisLabel: { color: textColor, fontSize: 11 },
          axisLine: { lineStyle: { color: gridBorder } },
        },
        yAxis: {
          type: 'value',
          axisLabel: { color: textColor, fontSize: 11, formatter: '{value}m' },
          splitLine: { lineStyle: { color: gridBorder } },
        },
        series: [
          {
            name: 'Proceso Manual',
            type: 'bar',
            data: m.time_saved_series.map((s) => s.manual),
            itemStyle: { color: secondaryColor, borderRadius: [4, 4, 0, 0] },
          },
          {
            name: 'Con LexVen Local',
            type: 'bar',
            data: m.time_saved_series.map((s) => s.lexven),
            itemStyle: { color: accentColor, borderRadius: [4, 4, 0, 0] },
          },
        ],
      });
    }

    if (this.chartMateriaRef?.nativeElement) {
      this.chartMateriaInst?.dispose();
      this.chartMateriaInst = echarts.init(this.chartMateriaRef.nativeElement);
      this.chartMateriaInst.setOption({
        tooltip: { trigger: 'item' },
        legend: { orient: 'horizontal', bottom: 0, textStyle: { color: textColor, fontSize: 10 } },
        series: [
          {
            name: 'Registros',
            type: 'pie',
            radius: ['42%', '68%'],
            center: ['50%', '38%'],
            label: { show: false },
            color: isDark
              ? ['#3b82f6', '#1e40af', '#64748b', '#10b981', '#d97706', '#475569', '#60a5fa']
              : ['#1d4ed8', '#3b82f6', '#64748b', '#059669', '#d97706', '#94a3b8', '#2563eb'],
            data: m.materia_distribution,
          },
        ],
      });
    }
  }
}
