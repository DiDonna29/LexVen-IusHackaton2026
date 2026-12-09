import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild, effect, inject, signal } from '@angular/core';
import { DashboardMetrics, JudicialCase } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const echarts: any;

@Component({
  selector: 'app-dashboard',
  standalone: true,
  template: `
    <div class="d-flex flex-column gap-3">
      <!-- Encabezado Ejecutivo Phoenix -->
      <div class="card border border-translucent shadow-sm overflow-hidden">
        <div class="card-body p-3 p-lg-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <div class="d-flex align-items-center gap-2 mb-1">
              <span class="badge bg-warning-subtle text-warning fs-11 text-uppercase">Centro de Mando Judicial</span>
              <span class="badge bg-success-subtle text-success fs-11">
                {{ metrics()?.sync_mode === 'AIR_GAPPED' ? '100% Local · Air-Gapped' : 'Híbrido Controlado' }}
              </span>
            </div>
            <h4 class="fw-bolder mb-1">
              Bienvenido, <span class="lexven-gold-text">{{ api.role() }}</span> · Despacho Soberano LexVen
            </h4>
            <p class="mb-0 fs-9 text-body-tertiary">
              Acceso unificado a consultas jurisprudenciales, redacción blindada, cómputo de lapsos procesales y bóveda criptográfica.
            </p>
          </div>

          <div class="d-flex flex-wrap gap-2">
            <button type="button" class="btn btn-primary fw-bold" (click)="api.activeTab.set('bibliotecario')">
              <span class="fas fa-comments me-2"></span>Abrir Chat Jurídico
            </button>
            <button type="button" class="btn btn-phoenix-secondary" (click)="api.activeTab.set('corrector')">
              <span class="fas fa-file-signature lexven-gold-text me-1"></span>Corrector
            </button>
            <button type="button" class="btn btn-phoenix-secondary" (click)="api.activeTab.set('lapsos')">
              <span class="fas fa-calendar-check text-info me-1"></span>Lapsos
            </button>
          </div>
        </div>
      </div>

      <!-- 4 Tarjetas KPI Estilo Phoenix -->
      <div class="row g-3">
        <div class="col-sm-6 col-xl-3">
          <div class="card border border-translucent h-100 shadow-sm phoenix-kpi-card">
            <div class="card-body p-3">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <span class="fs-10 text-uppercase fw-bold text-body-tertiary">Corpus Oficial Indexado</span>
                <span class="kpi-icon-box bg-warning-subtle text-warning"><span class="fas fa-scale-balanced"></span></span>
              </div>
              <div class="fs-4 fw-bolder mb-1">{{ metrics()?.total_records ?? 67 }}</div>
              <div class="fs-10 text-body-tertiary">
                {{ metrics()?.articles_count ?? 34 }} leyes · {{ metrics()?.jurisprudence_count ?? 33 }} fallos TSJ
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border border-translucent h-100 shadow-sm phoenix-kpi-card">
            <div class="card-body p-3">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <span class="fs-10 text-uppercase fw-bold text-body-tertiary">Expedientes Activos</span>
                <span class="kpi-icon-box bg-info-subtle text-info"><span class="fas fa-folder-open"></span></span>
              </div>
              <div class="fs-4 fw-bolder mb-1">{{ metrics()?.expedientes_count ?? 5 }}</div>
              <div class="fs-10 text-danger fw-semibold">
                <span class="fas fa-triangle-exclamation me-1"></span>{{ metrics()?.derogados_count ?? 5 }} normas derogadas vigiladas
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border border-translucent h-100 shadow-sm phoenix-kpi-card">
            <div class="card-body p-3">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <span class="fs-10 text-uppercase fw-bold text-body-tertiary">Precisión Validada (IA)</span>
                <span class="kpi-icon-box bg-success-subtle text-success"><span class="fas fa-check-double"></span></span>
              </div>
              <div class="fs-4 fw-bolder text-success mb-1">{{ metrics()?.accuracy_pct ?? 100 }}%</div>
              <div class="fs-10 text-body-tertiary">
                Bitácora Zero Trust: {{ metrics()?.audit_count ?? api.auditEntries().length }} eventos
              </div>
            </div>
          </div>
        </div>

        <div class="col-sm-6 col-xl-3">
          <div class="card border border-translucent h-100 shadow-sm phoenix-kpi-card">
            <div class="card-body p-3">
              <div class="d-flex justify-content-between align-items-start mb-2">
                <span class="fs-10 text-uppercase fw-bold text-body-tertiary">Celeridad Procesal</span>
                <span class="kpi-icon-box bg-primary-subtle text-primary"><span class="fas fa-bolt"></span></span>
              </div>
              <div class="fs-4 fw-bolder mb-1">-70% tiempo</div>
              <div class="fs-10 text-body-tertiary">
                LFM3-1.7B Local · {{ api.lastLatencyMs() }} ms RAG
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Gráficas Analíticas Phoenix (ECharts 100% Offline) -->
      <div class="row g-3">
        <div class="col-lg-7">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-chart-bar lexven-gold-text me-2"></span>Reducción de Tiempos por Acto Procesal (Minutos)
              </span>
              <span class="fs-11 text-body-tertiary">Manual vs. LexVen Local</span>
            </div>
            <div class="card-body p-2">
              <div #chartTiempo style="height: 250px; width: 100%;"></div>
            </div>
          </div>
        </div>

        <div class="col-lg-5">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-chart-pie text-info me-2"></span>Cobertura del Corpus por Materia
              </span>
              <span class="fs-11 text-body-tertiary">7 Materias VE</span>
            </div>
            <div class="card-body p-2">
              <div #chartMateria style="height: 250px; width: 100%;"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Accesos Rápidos + Causas Recientes del Despacho -->
      <div class="row g-3">
        <div class="col-lg-8">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
              <span class="fw-bold fs-9">
                <span class="fas fa-briefcase lexven-gold-text me-2"></span>Causas Recientes del Despacho
              </span>
              <button type="button" class="btn btn-sm btn-link text-decoration-none p-0 fs-10" (click)="api.activeTab.set('expedientes')">
                Ver todos los expedientes →
              </button>
            </div>
            <div class="table-responsive">
              <table class="table table-sm table-hover align-middle mb-0 fs-9">
                <thead>
                  <tr class="text-body-tertiary fs-10">
                    <th class="ps-3">Expediente</th>
                    <th>Materia</th>
                    <th>Estado</th>
                    <th>Vencimiento</th>
                    <th class="text-end pe-3">Acción rápida</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of metrics()?.recent_cases || []; track c.expediente) {
                    <tr>
                      <td class="ps-3">
                        <div class="fw-bold">{{ c.expediente }}</div>
                        <div class="fs-11 text-body-tertiary text-truncate" style="max-width: 240px;">{{ c.partes }}</div>
                      </td>
                      <td><span class="badge bg-primary-subtle text-primary">{{ c.materia }}</span></td>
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
                        <button
                          type="button"
                          class="btn btn-sm btn-phoenix-primary py-0 px-2 fs-10"
                          (click)="openCaseInCorrector(c)"
                        >
                          {{ c.severidad === 'danger' ? 'Auditar' : 'Trabajar' }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="col-lg-4">
          <div class="card border border-translucent h-100 shadow-sm">
            <div class="card-header bg-body-tertiary py-2 px-3">
              <span class="fw-bold fs-9">
                <span class="fas fa-rocket text-success me-2"></span>Escalabilidad &amp; Flujo Directo
              </span>
            </div>
            <div class="card-body p-3 d-flex flex-column gap-2">
              <button
                type="button"
                class="btn btn-phoenix-secondary text-start d-flex justify-content-between align-items-center"
                (click)="api.activeTab.set('ocr')"
              >
                <span><span class="fas fa-file-pdf text-info me-2"></span>Digitalizar escrito (OCR VL-2B)</span>
                <span class="fas fa-chevron-right fs-11"></span>
              </button>
              <button
                type="button"
                class="btn btn-phoenix-secondary text-start d-flex justify-content-between align-items-center"
                (click)="api.activeTab.set('boveda')"
              >
                <span><span class="fas fa-database text-success me-2"></span>Verificar Bóveda SHA-256</span>
                <span class="fas fa-chevron-right fs-11"></span>
              </button>
              <button
                type="button"
                class="btn btn-phoenix-secondary text-start d-flex justify-content-between align-items-center"
                (click)="api.activeTab.set('sync')"
              >
                <span><span class="fas fa-arrows-rotate lexven-gold-text me-2"></span>Feedback &amp; Sync Híbrido</span>
                <span class="fas fa-chevron-right fs-11"></span>
              </button>

              <div class="mt-auto p-2 rounded border border-translucent bg-body-tertiary fs-10 text-body-tertiary">
                <strong>Arquitectura Escalable:</strong> Opera 100% local hoy y permite sincronizar paquetes firmados del TSJ/Gaceta al conectar internet en el futuro.
              </div>
            </div>
          </div>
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
      // Re-render charts cleanly whenever light/dark 60-30-10 palette changes
      const isDark = this.api.darkTheme();
      const m = this.metrics();
      if (m) {
        setTimeout(() => this.renderCharts(m, isDark), 20);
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
    const textColor = isDark ? '#9aa7be' : '#536075';
    const gridBorder = isDark ? 'rgba(201,162,75,0.12)' : 'rgba(24,42,74,0.1)';
    const accentColor = isDark ? '#C9A24B' : '#182A4A';
    const secondaryColor = isDark ? '#3B527A' : '#8FA0BC';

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
              ? ['#C9A24B', '#2C4E86', '#1E9C6C', '#5C7299', '#9E7B30', '#38578A', '#7385A3']
              : ['#182A4A', '#314D7A', '#9E7623', '#177852', '#5A6D8C', '#7A6128', '#415A80'],
            data: m.materia_distribution,
          },
        ],
      });
    }
  }
}
