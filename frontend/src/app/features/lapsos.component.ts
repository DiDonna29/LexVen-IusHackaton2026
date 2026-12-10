import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DeadlineResult, DeadlineRule } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-lapsos',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="row g-3">
      <div class="col-lg-5">
        <div class="card h-100">
          <div class="card-header py-2 px-3 d-flex align-items-center gap-2">
            <span class="vx-phase-tag">[MOD·03]</span>
            <h5 class="mb-0 fw-bold fs-8">
              <span class="fas fa-calendar-check lexven-gold-text me-2"></span>Calculadora de Lapsos Procesales
            </h5>
          </div>
          <div class="card-body p-3">
            <div class="mb-3">
              <label class="form-label fs-10 fw-semibold">Acto o Recurso Procesal (CPC / LOPT / COPP / LOJCA)</label>
              <select class="form-select form-select-sm" [ngModel]="selectedRuleId()" (ngModelChange)="onRuleChange($event)">
                @for (r of rules(); track r.id) {
                  <option [value]="r.id">[{{ r.materia }}] {{ r.nombre }} ({{ r.dias }}d)</option>
                }
              </select>
            </div>

            <div class="mb-3">
              <label class="form-label fs-10 fw-semibold">Fecha de Inicio / Notificación / Citación</label>
              <input type="date" class="form-control form-control-sm" [ngModel]="startDate()" (ngModelChange)="startDate.set($event)" />
            </div>

            <div class="mb-3">
              <label class="form-label fs-10 fw-semibold">Cómputo de Días</label>
              <select class="form-select form-select-sm" [ngModel]="customMode()" (ngModelChange)="customMode.set($event)">
                <option value="despacho">Días de Despacho / Hábiles (Excluye fines de semana)</option>
                <option value="continuos">Días Continuos (Calendario)</option>
              </select>
            </div>

            <button type="button" class="btn btn-primary w-100 fw-bold" (click)="compute()">
              <span class="fas fa-calculator me-2"></span>Calcular Vencimiento
            </button>
          </div>
        </div>
      </div>

      <div class="col-lg-7">
        <div class="card border border-translucent shadow-sm h-100">
          <div class="card-header bg-body-tertiary py-2 px-3 d-flex justify-content-between align-items-center">
            <span class="fw-bold fs-9">Resultado del Cómputo Procesal</span>
            @if (result(); as res) {
              <span
                class="badge"
                [class.bg-danger]="res.estado === 'VENCIDO'"
                [class.bg-warning]="res.estado === 'URGENTE'"
                [class.bg-success]="res.estado === 'EN_LAPSO'"
              >
                {{ res.estado === 'VENCIDO' ? 'Vencido' : (res.estado === 'URGENTE' ? 'Vence pronto' : 'En lapso') }}
              </span>
            }
          </div>

          <div class="card-body p-3 p-lg-4">
            @if (result(); as res) {
              <div class="p-3 rounded border border-translucent bg-body-tertiary mb-3">
                <div class="fs-10 text-uppercase fw-bold lexven-gold-text mb-1">{{ res.materia }} · {{ res.norma }}</div>
                <h5 class="fw-bold mb-2">{{ res.nombre }}</h5>
                <p class="fs-9 text-body-secondary mb-3">{{ res.descripcion }}</p>

                <div class="row g-2 text-center">
                  <div class="col-4">
                    <div class="p-2 rounded border border-translucent bg-body-emphasis">
                      <div class="fs-11 text-body-tertiary">Inicio</div>
                      <div class="fw-bold fs-9">{{ res.fecha_inicio }}</div>
                    </div>
                  </div>
                  <div class="col-4">
                    <div class="p-2 rounded border border-warning bg-warning-subtle bg-opacity-10">
                      <div class="fs-11 text-warning">Vencimiento</div>
                      <div class="fw-bolder fs-8 lexven-gold-text">{{ res.fecha_vencimiento }}</div>
                    </div>
                  </div>
                  <div class="col-4">
                    <div class="p-2 rounded border border-translucent bg-body-emphasis">
                      <div class="fs-11 text-body-tertiary">Duración</div>
                      <div class="fw-bold fs-9">{{ res.dias }} días</div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                <span class="fs-10 text-body-tertiary">Modalidad: <strong>{{ res.tipo_computo }}</strong></span>
                <button type="button" class="btn btn-sm btn-phoenix-primary" (click)="askInChat(res)">
                  <span class="fas fa-comments me-1"></span>Consultar fundamento en Chat IA
                </button>
              </div>
            } @else {
              <div class="text-center py-5 text-body-tertiary fs-9">
                Seleccione el lapso procesal y la fecha de inicio para calcular el término legal venezolano.
              </div>
            }
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LapsosComponent implements OnInit {
  private readonly api = inject(LexvenApiService);

  readonly rules = signal<DeadlineRule[]>([]);
  readonly selectedRuleId = signal<string>('cpc_contestacion');
  readonly startDate = signal<string>(new Date().toISOString().slice(0, 10));
  readonly customMode = signal<string>('despacho');
  readonly result = signal<DeadlineResult | null>(null);

  ngOnInit(): void {
    void this.loadRules();
  }

  private async loadRules(): Promise<void> {
    const list = await this.api.getDeadlineRules();
    this.rules.set(list);
    if (list.length > 0) {
      this.selectedRuleId.set(list[0].id);
      this.customMode.set(list[0].tipo);
      await this.compute();
    }
  }

  onRuleChange(id: string): void {
    this.selectedRuleId.set(id);
    const found = this.rules().find((r) => r.id === id);
    if (found) this.customMode.set(found.tipo);
    void this.compute();
  }

  async compute(): Promise<void> {
    const res = await this.api.calculateDeadline(this.selectedRuleId(), this.startDate(), this.customMode());
    this.result.set(res);
  }

  askInChat(res: DeadlineResult): void {
    this.api.sharedChatQuery.set(`Explica el lapso de ${res.nombre} conforme a ${res.norma} en materia ${res.materia}`);
    this.api.activeTab.set('bibliotecario');
  }
}
