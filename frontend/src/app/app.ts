import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActiveTab,
  CorpusBodySummary,
  DEVICE_PRESETS,
  DeviceCategory,
  DevicePreset,
  QuickCase,
  SampleDraft,
} from './core/models/lexven.models';
import { LexvenApiService } from './core/services/lexven-api.service';
import { BibliotecarioComponent } from './features/bibliotecario.component';
import { BovedaComponent } from './features/boveda.component';
import { CorrectorComponent } from './features/corrector.component';
import { DashboardComponent } from './features/dashboard.component';
import { DeviceSimulatorComponent } from './features/device-simulator.component';
import { ExpedientesComponent } from './features/expedientes.component';
import { GovernanceModalComponent } from './features/governance-modal.component';
import { OcrScannerComponent } from './features/ocr-scanner.component';
import { SyncFeedbackComponent } from './features/sync-feedback.component';
import { WatchBotComponent } from './features/watch-bot.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    FormsModule,
    DashboardComponent,
    BibliotecarioComponent,
    CorrectorComponent,
    ExpedientesComponent,
    BovedaComponent,
    OcrScannerComponent,
    SyncFeedbackComponent,
    GovernanceModalComponent,
    WatchBotComponent,
    DeviceSimulatorComponent,
  ],
  template: `
    @if (api.themeGavel(); as gavelMode) {
      <!-- ANIMACIÓN DE MAZO JURÍDICO SINCRONIZADA AL IMPACTO -->
      <div class="lv-gavel-stage" [class.to-light]="gavelMode === 'light'" aria-hidden="true">
        @if (api.gavelImpacted()) {
          <div class="lv-gavel-corner-wave"></div>
          <div class="lv-gavel-corner-wave wave-2"></div>
          <div class="lv-gavel-impact-flash"></div>
        }
        <div class="lv-gavel-crest" [class.settled]="api.gavelImpacted()">
          <svg class="lv-gavel-svg" viewBox="0 0 140 120" fill="none" xmlns="http://www.w3.org/2000/svg">
            <!-- Estrado Base (Centrado en x=70) -->
            <rect x="26" y="96" width="88" height="10" rx="4" fill="#5A371C" stroke="#C9A24B" stroke-width="1.8" />
            <rect x="36" y="88" width="68" height="8" rx="3" fill="#7D4C27" stroke="#C9A24B" stroke-width="1.6" />
            <!-- Mazo Jurídico Sólido (pivote en extremo del mango x=118, y=66) -->
            <g class="lv-gavel-hammer" [class.settled]="api.gavelImpacted()">
              <!-- Mango conectado firmemente al cabezal -->
              <rect x="64" y="61.5" width="58" height="9" rx="4.5" fill="#7B4B27" stroke="#C9A24B" stroke-width="1.6" />
              <!-- Pomo dorado del mango -->
              <rect x="113" y="60.5" width="10" height="11" rx="4" fill="#C9A24B" />
              <!-- Cuello de unión mango-cabezal -->
              <rect x="61" y="57.5" width="9" height="17" rx="2.5" fill="#C9A24B" />
              <!-- Cabeza / Barril del Mazo (perpendicular al mango, toca y=88 al golpear) -->
              <rect x="44" y="45" width="22" height="41" rx="4" fill="#4E2E16" stroke="#C9A24B" stroke-width="1.8" />
              <!-- Brillo lateral madera -->
              <rect x="48" y="51" width="4" height="29" rx="2" fill="rgba(255,255,255,0.14)" />
              <!-- Aros dorados superior e inferior del cabezal -->
              <rect x="42" y="43" width="26" height="6.5" rx="3" fill="#C9A24B" />
              <rect x="42" y="81.5" width="26" height="6.5" rx="3" fill="#C9A24B" />
            </g>
          </svg>
        </div>
      </div>
    }

    @if (isSmartwatch()) {
      <!-- MODO SMARTWATCH: EXCLUSIVAMENTE ROSTRO DEL ROBOT 3D + VOZ REACTIVA -->
      <main class="lv-watch-shell" id="top">
        <app-watch-bot [shape]="watchShape()" [quickCases]="quickCases()" />
      </main>
    } @else {
    <main class="lv-viewport-shell" id="top">
      @if (showDeviceMenu() || showNotifications()) {
        <div class="lv-popover-backdrop" (click)="closeAllPopovers()"></div>
      }

      <!-- ENCABEZADO SOBRIO -->
      <header class="lv-floating-navbar">
        <div class="d-flex align-items-center justify-content-between gap-2">
          <!-- Izquierda: Menú + Marca LEXVEN + Indicador único IA Local -->
          <div class="d-flex align-items-center gap-2 gap-lg-3">
            @if (selectedDevice().id === 'desktop') {
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary px-2"
                (click)="toggleNavigation()"
                title="Abrir o contraer menú lateral"
              >
                <span class="fas fa-bars"></span>
              </button>
            }

            <div class="d-flex align-items-center gap-1" style="cursor: pointer;" (click)="exitToDesktopDashboard()">
              <span class="lexven-brand-badge">LEX</span>
              <span class="fw-bolder fs-7 tracking-tight vx-display text-body">VEN</span>
            </div>

            <span
              class="d-none d-md-inline-flex align-items-center gap-2 px-2 py-1 rounded border border-translucent bg-body-tertiary fs-11 text-body-secondary"
              [title]="api.health()?.lfm3?.available ? 'Modelo LFM3-1.7B ejecutándose localmente en Ollama' : 'Motor jurídico local'"
            >
              <span
                class="fas fa-circle"
                style="font-size: 7px;"
                [class.text-primary]="api.health()?.lfm3?.available"
                [class.text-warning]="!api.health()?.lfm3?.available"
              ></span>
              <span>IA Local</span>
            </span>
          </div>

          <!-- Centro: Búsqueda rápida -->
          @if (selectedDevice().id === 'desktop') {
            <div class="d-none d-xl-flex align-items-center flex-grow-1 justify-content-center px-3" style="max-width: 360px;">
              <div class="input-group input-group-sm">
                <span class="input-group-text bg-body-tertiary border-translucent">
                  <span class="fas fa-magnifying-glass text-body-tertiary"></span>
                </span>
                <input
                  type="text"
                  class="form-control border-translucent fs-10"
                  placeholder="Buscar norma, artículo o expediente..."
                  [ngModel]="globalQuery()"
                  (ngModelChange)="globalQuery.set($event)"
                  (keydown.enter)="runGlobalSearch()"
                />
              </div>
            </div>
          }

          <!-- Derecha: Acciones esenciales -->
          <div class="d-flex align-items-center gap-1 gap-lg-2">
            @if (!isEmbeddedSim()) {
              <div class="position-relative">
                <button
                  type="button"
                  class="btn btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                  [class.btn-primary]="selectedDevice().id !== 'desktop'"
                  [class.btn-phoenix-secondary]="selectedDevice().id === 'desktop'"
                  (click)="togglePopover('device')"
                  title="Previsualizar en dispositivos"
                >
                  <span class="fas" [class]="selectedDevice().icon"></span>
                  <span class="d-none d-sm-inline fs-10 fw-semibold">
                    {{ selectedDevice().id === 'desktop' ? 'Dispositivos' : selectedDevice().name }}
                  </span>
                  <span class="fas fa-chevron-down fs-11 opacity-75"></span>
                </button>

                @if (showDeviceMenu()) {
                  <div class="lv-glass-popover lv-device-popover p-3">
                    <div class="d-flex align-items-center justify-content-between gap-2 pb-2 mb-2 border-bottom border-translucent">
                      <div>
                        <div class="fw-bold fs-9">
                          <span class="fas fa-display text-primary me-1"></span>Vista Multi-Dispositivo
                        </div>
                        <small class="text-body-tertiary fs-11">Previsualización adaptable en tiempo real</small>
                      </div>
                      @if (selectedDevice().id !== 'desktop') {
                        <button type="button" class="btn btn-sm btn-primary py-1 px-2 fs-11" (click)="selectDevice(devicePresets[0])">
                          Volver a 100%
                        </button>
                      }
                    </div>

                    <div class="d-flex flex-wrap gap-2 mb-2">
                      <div class="input-group input-group-sm flex-grow-1" style="min-width: 170px;">
                        <span class="input-group-text bg-body-tertiary border-translucent">
                          <span class="fas fa-search text-body-tertiary"></span>
                        </span>
                        <input
                          type="text"
                          class="form-control fs-10"
                          placeholder="Buscar dispositivo..."
                          [ngModel]="deviceSearch()"
                          (ngModelChange)="deviceSearch.set($event)"
                        />
                      </div>
                    </div>

                    <div class="d-flex flex-wrap gap-1 mb-3">
                      @for (cat of deviceCategories; track cat) {
                        <button
                          type="button"
                          class="btn btn-sm py-0 px-2 fs-11"
                          [class.btn-primary]="deviceCategory() === cat"
                          [class.btn-phoenix-secondary]="deviceCategory() !== cat"
                          (click)="deviceCategory.set(cat)"
                        >
                          {{ cat }}
                        </button>
                      }
                    </div>

                    @if (deviceCategory() === 'Todas' && !deviceSearch().trim()) {
                      <div class="fs-11 fw-bold text-uppercase text-body-tertiary mb-2">Favoritos</div>
                      <div class="lv-device-grid mb-3">
                        @for (d of favoriteDevices(); track d.id) {
                          <button
                            type="button"
                            class="lv-device-tile"
                            [class.active]="selectedDevice().id === d.id"
                            (click)="selectDevice(d)"
                          >
                            <span class="lv-device-mini-frame" [attr.data-shape]="d.shape || 'phone'">
                              <span class="fas" [class]="d.icon"></span>
                            </span>
                            <span class="lv-device-tile-name">{{ d.name }}</span>
                            <span class="lv-device-tile-size">{{ d.width }}×{{ d.height }}</span>
                          </button>
                        }
                      </div>
                    }

                    <div class="fs-11 fw-bold text-uppercase text-body-tertiary mb-2">
                      Dispositivos ({{ filteredDevices().length }})
                    </div>
                    <div class="lv-device-grid lv-device-scroll">
                      @for (d of filteredDevices(); track d.id) {
                        <button
                          type="button"
                          class="lv-device-tile"
                          [class.active]="selectedDevice().id === d.id"
                          (click)="selectDevice(d)"
                        >
                          <span class="lv-device-mini-frame" [attr.data-shape]="d.shape || 'laptop'">
                            <span class="fas" [class]="d.icon"></span>
                          </span>
                          <span class="lv-device-tile-name">{{ d.name }}</span>
                          <span class="lv-device-tile-size">
                            {{ d.width ? d.width + '×' + d.height : 'Fluido 100%' }}
                          </span>
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }

            <!-- Alertas normativas -->
            <div class="position-relative">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary position-relative"
                (click)="togglePopover('notif')"
                title="Avisos normativos"
              >
                <span class="fas fa-bell text-warning"></span>
              </button>

              @if (showNotifications()) {
                <div class="lv-glass-popover lv-notif-popover p-2">
                  <div class="d-flex justify-content-between align-items-center px-2 py-1 border-bottom border-translucent mb-2">
                    <strong class="fs-10">Avisos Normativos</strong>
                    <button type="button" class="btn-close btn-sm" (click)="showNotifications.set(false)"></button>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary text-start mb-1 w-100 fs-10"
                    (click)="jumpToAlerts('expedientes')"
                  >
                    <span class="fas fa-triangle-exclamation text-warning me-1"></span>
                    <strong>AP11-M-2026-001927:</strong> Artículos 73 y 159 CC derogados.
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary text-start w-100 fs-10"
                    (click)="askLapsoAlertInChat()"
                  >
                    <span class="fas fa-clock text-primary me-1"></span>
                    <strong>Exp. AP11-V-2026-004812:</strong> Calcular lapso procesal en consulta.
                  </button>
                </div>
              }
            </div>

            <button type="button" class="btn btn-sm btn-phoenix-secondary d-none d-xl-inline-flex align-items-center" (click)="openGovernance()">
              <span class="fas fa-landmark text-body-secondary me-1"></span>Criterios
            </button>

            <button type="button" class="btn btn-sm btn-phoenix-secondary d-inline-flex align-items-center" (click)="showAuditDrawer.set(!showAuditDrawer())">
              <span class="fas fa-shield-halved text-body-secondary me-1"></span>
              <span class="d-none d-lg-inline">Registro</span>
            </button>

            <button
              type="button"
              class="btn btn-sm d-none d-lg-inline-flex align-items-center gap-1"
              [class.btn-primary]="api.botFloating()"
              [class.btn-phoenix-secondary]="!api.botFloating()"
              (click)="toggleBotFloating()"
              title="Desacoplar asistente flotante o fijarlo en el panel"
            >
              <span class="fas" [class.fa-up-right-from-square]="!api.botFloating()" [class.fa-thumbtack]="api.botFloating()"></span>
              <span class="fs-11">{{ api.botFloating() ? 'Fijar' : 'Flotar' }}</span>
            </button>

            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary"
              (click)="api.setTheme(!api.darkTheme(), true)"
              title="Alternar tema oscuro / claro"
            >
              <span class="fas" [class.fa-sun]="api.darkTheme()" [class.fa-moon]="!api.darkTheme()"></span>
            </button>
          </div>
        </div>
      </header>

      @if (selectedDevice().id !== 'desktop' && !isEmbeddedSim()) {
        <app-device-simulator
          [device]="selectedDevice()"
          (exit)="selectDevice(devicePresets[0])"
          (openPicker)="togglePopover('device')"
        />
      } @else {
      <div class="lv-body-grid">
        @if (mobileDrawerOpen()) {
          <div class="lv-sidebar-backdrop d-lg-none" (click)="mobileDrawerOpen.set(false)"></div>
        }

        <!-- COLUMNA IZQUIERDA: Navegación, Normativa y Expedientes recientes -->
        <aside
          class="lv-floating-sidebar p-2 p-lg-3 d-flex flex-column justify-content-between gap-2"
          [class.collapsed]="api.sidebarCollapsed()"
          [class.mobile-open]="mobileDrawerOpen()"
        >
          <div class="d-flex flex-column gap-3 overflow-y-auto overflow-x-hidden flex-shrink-0">
            <div>
              @if (!api.sidebarCollapsed()) {
                <div class="sidebar-group-label">Trabajo Jurídico</div>
              }
              <ul class="nav flex-column gap-1">
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'bibliotecario'"
                    (click)="switchTab('bibliotecario')"
                    title="Consulta jurídica con LEX AI"
                  >
                    <span class="fas fa-comments fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Consulta / Chat</span> }
                  </button>
                </li>
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'expedientes'"
                    (click)="switchTab('expedientes')"
                    title="Historial de consultas y conversaciones con LEX AI"
                  >
                    <span class="fas fa-clock-rotate-left fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Historial de Consultas</span> }
                  </button>
                </li>
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'dashboard'"
                    (click)="switchTab('dashboard')"
                    title="Resumen general"
                  >
                    <span class="fas fa-chart-pie fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Resumen</span> }
                  </button>
                </li>
              </ul>
            </div>

            <div>
              @if (!api.sidebarCollapsed()) {
                <div class="sidebar-group-label">Normativa y Documentos</div>
              }
              <ul class="nav flex-column gap-1">
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'corrector'"
                    (click)="switchTab('corrector')"
                    title="Revisión y corrección de escritos"
                  >
                    <span class="fas fa-file-signature fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Corrector de Escritos</span> }
                  </button>
                </li>
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'ocr'"
                    (click)="switchTab('ocr')"
                    title="Digitalización OCR local"
                  >
                    <span class="fas fa-file-pdf fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Digitalización OCR</span> }
                  </button>
                </li>
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'boveda'"
                    (click)="switchTab('boveda')"
                    title="Corpus legislativo y vigencia"
                  >
                    <span class="fas fa-scale-balanced fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Normativa y Corpus</span> }
                  </button>
                </li>
                <li class="nav-item">
                  <button
                    type="button"
                    class="nav-link w-100 text-start d-flex align-items-center gap-2"
                    [class.active]="api.activeTab() === 'sync'"
                    (click)="switchTab('sync')"
                    title="Sincronización y calibración"
                  >
                    <span class="fas fa-arrows-rotate fa-fw"></span>
                    @if (!api.sidebarCollapsed()) { <span>Sincronización</span> }
                  </button>
                </li>
              </ul>
            </div>

          </div>

          <!-- DOCK ÚNICO DEL ASISTENTE EN SIDEBAR IZQUIERDO: ocupa el espacio abierto con protagonismo -->
          @if ((api.activeTab() !== 'bibliotecario' || api.chatHasMessages()) && !api.botFloating() && showAvatarPanel() && !api.sidebarCollapsed()) {
            <div
              class="lx-sidebar-bot-dock"
              (mousemove)="onSidebarBotMove($event)"
              (mouseleave)="onSidebarBotLeave()"
            >
              <div
                class="lx-bot-figure-wrap"
                [class]="'pose-' + api.assistantPose()"
                [class.is-bouncing]="sidebarBotBouncing()"
                [style.transform]="'rotateX(' + sidebarBotTiltX() + 'deg) rotateY(' + sidebarBotTiltY() + 'deg)'"
                (click)="interactSidebarBot()"
                title="Haz clic para interactuar con LEX AI"
              >
                <div class="lx-bot-aura-soft"></div>
                <div class="lx-bot-stage-ring"></div>
                <div class="lx-bot-wave-ring"></div>
                <div class="lx-bot-wave-ring w2"></div>
                <div class="lx-bot-float-body">
                  <img class="lx-bot-figure-img" [src]="api.assistantSpriteUrl()" alt="Asistente LEX AI" />
                  <span class="lx-bot-visor-blink"></span>
                  <span class="lx-bot-scan-beam"></span>
                </div>
              </div>
              <div class="lx-bot-ground-shadow"></div>
              <div
                class="lx-bot-state-badge"
                [class.tone-warning]="api.assistantPose() === 'warning'"
                [class.tone-active]="api.assistantPose() === 'thinking' || api.assistantPose() === 'searching' || api.assistantPose() === 'talking'"
              >
                @if (api.assistantPose() === 'thinking' || api.assistantPose() === 'searching' || api.assistantPose() === 'talking') {
                  <span class="d-inline-flex align-items-center gap-1">
                    <span class="avatar-wave-bar" style="height: 8px;"></span>
                    <span class="avatar-wave-bar" style="height: 12px;"></span>
                    <span class="avatar-wave-bar" style="height: 7px;"></span>
                  </span>
                }
                <span>LEX AI · {{ api.assistantStateLabel() }}</span>
              </div>
              <div class="fs-11 text-body-secondary px-1 w-100 text-truncate" [title]="api.botCaption()">
                {{ api.botCaption() }}
              </div>
            </div>
          }

          <!-- Pie discreto de sistema local -->
          @if (!api.sidebarCollapsed()) {
            <div class="pt-2 border-top border-translucent fs-11 text-body-tertiary">
              <div class="d-flex align-items-center justify-content-between gap-2">
                <span class="text-truncate fw-semibold text-body-secondary">LFM3-1.7B · Local</span>
                <span class="vx-mono">{{ api.lastLatencyMs() }} ms</span>
              </div>
            </div>
          }
        </aside>

        <!-- Área Principal -->
        <section class="lv-main-scroll" [class.chat-mode]="api.activeTab() === 'bibliotecario'">
          <div
            class="container-fluid px-0 lv-main-inner"
            [class.chat-mode]="api.activeTab() === 'bibliotecario'"
            [class.pb-3]="api.activeTab() !== 'bibliotecario'"
            [style.max-width]="api.activeTab() === 'bibliotecario' ? '100%' : '1240px'"
          >
            @if (api.activeTab() !== 'bibliotecario') {
              <div class="lv-axioma-strip d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 px-1 pb-2 border-bottom border-translucent">
                <div class="fs-11 text-body-secondary">
                  <strong class="text-body me-1">Criterio editorial:</strong>
                  Toda afirmación jurídica se respalda con norma vigente, sentencia o gaceta verificable.
                </div>
                <span class="vx-mono fs-11 text-body-tertiary">
                  EXP: <strong class="text-body">{{ api.activeExpediente() }}</strong>
                </span>
              </div>
            }

            <div class="lv-view-animate" [class.chat-mode]="api.activeTab() === 'bibliotecario'">
              @if (api.activeTab() === 'dashboard') {
                <app-dashboard />
              } @else if (api.activeTab() === 'bibliotecario') {
                <app-bibliotecario
                  [salas]="salas()"
                  [materias]="materias()"
                  [cuerpos]="cuerpos()"
                  [quickCases]="quickCases()"
                />
              } @else if (api.activeTab() === 'expedientes') {
                <app-expedientes />
              } @else if (api.activeTab() === 'corrector') {
                <app-corrector [sampleDrafts]="sampleDrafts()" />
              } @else if (api.activeTab() === 'boveda') {
                <app-boveda />
              } @else if (api.activeTab() === 'ocr') {
                <app-ocr-scanner />
              } @else if (api.activeTab() === 'sync') {
                <app-sync-feedback />
              }
            </div>

            @if (api.activeTab() !== 'bibliotecario') {
              <footer class="mt-4 pt-3 border-top border-translucent d-flex flex-wrap justify-content-between align-items-center gap-2 fs-11 text-body-tertiary px-1">
                <div class="d-flex flex-wrap align-items-center gap-3">
                  <span><strong class="text-body">LEXVEN</strong> · Asistencia Jurídica Local</span>
                  <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none fs-11 text-body-tertiary" (click)="switchTab('boveda')">Normativa</button>
                  <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none fs-11 text-body-tertiary" (click)="openGovernance()">Criterios</button>
                </div>
                <span class="vx-mono">CRBV · CÓDIGO CIVIL · CÓDIGO PENAL · TSJ</span>
              </footer>
            }
          </div>
        </section>

        <!-- ÚNICO BOT FLOTANTE GLOBAL (cuando el usuario activa "Flotar", arrastrable por toda la pantalla) -->
        @if (api.botFloating()) {
          <div
            class="lx-global-floating-bot d-none d-md-flex"
            [style.left.px]="floatingBotPos().x"
            [style.top.px]="floatingBotPos().y"
            (pointerdown)="onFloatBotPointerDown($event)"
            (pointermove)="onFloatBotPointerMove($event)"
            (pointerup)="onFloatBotPointerUp()"
            title="Arrastra para mover a LEX AI por la pantalla"
          >
            <div class="d-flex align-items-center justify-content-between w-100 mb-1">
              <span class="fs-11 fw-semibold text-body-secondary">LEX AI</span>
              <button
                type="button"
                class="btn btn-link btn-sm p-0 text-decoration-none fs-11 text-body-tertiary"
                (pointerdown)="$event.stopPropagation()"
                (click)="toggleBotFloating()"
                title="Fijar nuevamente en el panel"
              >
                <span class="fas fa-thumbtack"></span>
              </button>
            </div>
            <div class="lx-bot-figure-wrap" [class]="'pose-' + api.assistantPose()">
              <div class="lx-bot-aura-soft"></div>
              <div class="lx-bot-stage-ring"></div>
              <div class="lx-bot-wave-ring"></div>
              <div class="lx-bot-wave-ring w2"></div>
              <div class="lx-bot-float-body">
                <img class="lx-bot-figure-img" [src]="api.assistantSpriteUrl()" alt="Asistente LEX AI" />
                <span class="lx-bot-visor-blink"></span>
                <span class="lx-bot-scan-beam"></span>
              </div>
            </div>
            <div class="lx-bot-ground-shadow"></div>
            <div
              class="lx-bot-state-badge mt-1"
              [class.tone-warning]="api.assistantPose() === 'warning'"
              [class.tone-active]="api.assistantPose() === 'thinking' || api.assistantPose() === 'searching' || api.assistantPose() === 'talking'"
            >
              <span>{{ api.assistantStateLabel() }}</span>
            </div>
            <div class="fs-11 text-body-tertiary text-center text-truncate w-100 mt-1" [title]="api.botCaption()">
              {{ api.botCaption() }}
            </div>
          </div>
        }

        <!-- Drawer Flotante Bitácora Forense -->
        @if (showAuditDrawer()) {
          <aside class="lv-floating-drawer p-3">
            <div class="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom border-translucent">
              <span class="fw-bold fs-9">
                <span class="fas fa-shield-halved text-success me-1"></span>Bitácora Zero Trust
              </span>
              <button type="button" class="btn-close btn-sm" (click)="showAuditDrawer.set(false)"></button>
            </div>
            <div class="d-flex flex-column gap-2">
              @for (entry of api.auditEntries(); track entry.id) {
                <div class="p-2 rounded border border-translucent bg-body-tertiary fs-10">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="badge bg-secondary-subtle text-body">{{ entry.role }}</span>
                    <span class="text-body-tertiary">{{ entry.timestamp }}</span>
                  </div>
                  <div class="fw-bold text-truncate">{{ entry.action }}</div>
                  <div class="text-body-tertiary mb-1">{{ entry.detail }}</div>
                  <div class="sha-chip text-success text-truncate">SHA-256: {{ entry.sha256 }}</div>
                </div>
              }
            </div>
          </aside>
        }
      </div>

      <!-- BARRA INFERIOR MÓVIL ANDROID / iOS -->
      <nav class="lv-mobile-dock" aria-label="Navegación móvil rápida">
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'bibliotecario'"
          (click)="switchTab('bibliotecario')"
        >
          <span class="fas fa-robot fs-9"></span>
          <span>LEX AI</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'dashboard'"
          (click)="switchTab('dashboard')"
        >
          <span class="fas fa-chart-pie fs-9"></span>
          <span>Inicio</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'expedientes'"
          (click)="switchTab('expedientes')"
        >
          <span class="fas fa-clock-rotate-left fs-9"></span>
          <span>Historial</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'corrector'"
          (click)="switchTab('corrector')"
        >
          <span class="fas fa-file-signature fs-9"></span>
          <span>Corrector</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="mobileDrawerOpen()"
          (click)="mobileDrawerOpen.set(!mobileDrawerOpen())"
        >
          <span class="fas fa-bars fs-9"></span>
          <span>Menú</span>
        </button>
      </nav>
      }

      @if (showGovernance()) {
        <app-governance-modal [bodies]="corpusBodies()" (close)="showGovernance.set(false)" />
      }
    </main>
    }
  `,
})
export class App implements OnInit, OnDestroy {
  protected readonly api = inject(LexvenApiService);

  readonly devicePresets = DEVICE_PRESETS;
  readonly deviceCategories: DeviceCategory[] = ['Todas', 'Smartwatch', 'iOS', 'Android', 'Tablet', 'Laptop'];

  readonly salas = signal<string[]>(['Todas']);
  readonly materias = signal<string[]>(['Todas']);
  readonly cuerpos = signal<string[]>(['Todos', 'CRBV (1999)', 'Código Civil', 'Código Penal', 'CPC / Infogobierno', 'Jurisprudencia TSJ']);
  readonly quickCases = signal<QuickCase[]>([]);
  readonly sampleDrafts = signal<SampleDraft[]>([]);
  readonly corpusBodies = signal<CorpusBodySummary[]>([]);
  readonly globalQuery = signal<string>('');

  readonly showGovernance = signal<boolean>(false);
  readonly showAuditDrawer = signal<boolean>(false);
  readonly showAvatarPanel = signal<boolean>(true);
  readonly showNotifications = signal<boolean>(false);
  readonly showDeviceMenu = signal<boolean>(false);
  readonly floatingBotPos = signal<{ x: number; y: number }>({
    x: typeof window !== 'undefined' ? Math.max(24, window.innerWidth - 200) : 960,
    y: typeof window !== 'undefined' ? Math.max(88, window.innerHeight - 280) : 440,
  });
  private draggingFloatBot = false;
  private dragOffset = { x: 0, y: 0 };
  readonly sidebarBotTiltX = signal<number>(0);
  readonly sidebarBotTiltY = signal<number>(0);
  readonly sidebarBotBouncing = signal<boolean>(false);
  readonly mobileDrawerOpen = signal<boolean>(false);
  readonly isSmartwatch = signal<boolean>(false);
  readonly isEmbeddedSim = signal<boolean>(false);
  readonly watchShape = signal<'round' | 'square'>('round');
  private forcedWatch = false;

  readonly selectedDevice = signal<DevicePreset>(DEVICE_PRESETS[0]);
  readonly deviceCategory = signal<DeviceCategory>('Todas');
  readonly deviceSearch = signal<string>('');

  readonly favoriteDevices = computed(() => this.devicePresets.filter((d) => d.favorite));
  readonly filteredDevices = computed(() => {
    const cat = this.deviceCategory();
    const q = this.deviceSearch().trim().toLowerCase();
    return this.devicePresets.filter((d) => {
      if (d.id === 'desktop' && (cat !== 'Todas' || q)) return false;
      const catOk = cat === 'Todas' || d.category === cat;
      const qOk = !q || d.name.toLowerCase().includes(q) || d.osLabel.toLowerCase().includes(q);
      return catOk && qOk;
    });
  });

  private readonly checkViewport = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const watch = this.forcedWatch || w <= 320 || (w <= 360 && h <= 430);
    this.isSmartwatch.set(watch);
    if (w >= 992) {
      this.mobileDrawerOpen.set(false);
    }
  };

  private readonly syncStorageTheme = (ev: StorageEvent): void => {
    if (ev.key === 'lexvenTheme' && ev.newValue) {
      this.api.setTheme(ev.newValue !== 'light', true);
    }
  };

  ngOnInit(): void {
    const params = new URLSearchParams(window.location.search);
    if (params.get('sim') === '1') {
      this.isEmbeddedSim.set(true);
    }
    if (params.get('watch') === '1') {
      this.forcedWatch = true;
    }
    if (params.get('shape') === 'square') {
      this.watchShape.set('square');
    } else if (params.get('shape') === 'round') {
      this.watchShape.set('round');
    }
    const tabParam = params.get('tab') as ActiveTab | null;
    if (tabParam && ['dashboard', 'bibliotecario', 'expedientes', 'corrector', 'boveda', 'ocr', 'sync'].includes(tabParam)) {
      this.api.activeTab.set(tabParam);
    }

    const saved = localStorage.getItem('lexvenTheme');
    this.api.setTheme(saved !== 'light', false);
    this.checkViewport();
    window.addEventListener('resize', this.checkViewport);
    window.addEventListener('storage', this.syncStorageTheme);
    void this.loadInitialData();
  }

  ngOnDestroy(): void {
    window.removeEventListener('resize', this.checkViewport);
    window.removeEventListener('storage', this.syncStorageTheme);
  }

  togglePopover(which: 'device' | 'notif'): void {
    const dev = which === 'device' ? !this.showDeviceMenu() : false;
    const notif = which === 'notif' ? !this.showNotifications() : false;
    this.showDeviceMenu.set(dev);
    this.showNotifications.set(notif);
  }

  closeAllPopovers(): void {
    this.showDeviceMenu.set(false);
    this.showNotifications.set(false);
  }

  selectDevice(preset: DevicePreset): void {
    this.selectedDevice.set(preset);
    this.closeAllPopovers();
    void this.api.recordCustomAudit(
      'VISTA_DISPOSITIVO',
      preset.id === 'desktop' ? 'Vista Escritorio 100%' : `Simulación: ${preset.name} (${preset.width}x${preset.height})`,
    );
  }

  exitToDesktopDashboard(): void {
    if (this.selectedDevice().id !== 'desktop') {
      this.selectedDevice.set(DEVICE_PRESETS[0]);
    }
    this.switchTab('bibliotecario');
  }

  toggleNavigation(): void {
    if (window.innerWidth < 992) {
      this.mobileDrawerOpen.set(!this.mobileDrawerOpen());
    } else {
      this.api.sidebarCollapsed.set(!this.api.sidebarCollapsed());
    }
  }

  private async loadInitialData(): Promise<void> {
    try {
      await this.api.getHealth();
      const topics = await this.api.getTopics();
      this.salas.set(topics.salas);
      this.materias.set(topics.materias ?? ['Todas']);
      this.cuerpos.set(topics.cuerpos);
      this.quickCases.set(topics.quick_cases);
      this.sampleDrafts.set(topics.sample_drafts);
      await this.api.refreshAuditLog();
    } catch {
      // Backend starting
    }
  }

  runGlobalSearch(): void {
    const q = this.globalQuery().trim();
    if (!q) return;
    this.globalQuery.set('');
    this.api.sharedChatQuery.set(q);
    this.switchTab('bibliotecario');
  }

  jumpToAlerts(tab: ActiveTab): void {
    this.showNotifications.set(false);
    this.switchTab(tab);
  }

  askLapsoAlertInChat(): void {
    this.showNotifications.set(false);
    this.api.sharedChatQuery.set('Calcula el lapso de contestación de la demanda conforme al CPC para el expediente AP11-V-2026-004812.');
    this.switchTab('bibliotecario');
  }

  switchTab(tab: ActiveTab): void {
    this.api.activeTab.set(tab);
    this.mobileDrawerOpen.set(false);
    if (tab === 'dashboard') this.api.setAssistantState('idle', 'Resumen operativo listo');
    if (tab === 'bibliotecario') this.api.setAssistantState('idle', 'Listo para consultar');
    if (tab === 'expedientes') this.api.setAssistantState('searching', 'Historial de consultas');
    if (tab === 'corrector') this.api.setAssistantState('talking', 'Revisión de escritos');
    if (tab === 'boveda') this.api.setAssistantState('searching', 'Corpus normativo');
    if (tab === 'ocr') this.api.setAssistantState('searching', 'Digitalización OCR lista');
    if (tab === 'sync') this.api.setAssistantState('idle', 'Sincronización local');
  }

  async openGovernance(): Promise<void> {
    try {
      const corpus = await this.api.getCorpus();
      this.corpusBodies.set(corpus.bodies);
    } catch {
      // ignore
    }
    this.showGovernance.set(true);
  }

  onSidebarBotMove(ev: MouseEvent): void {
    const el = ev.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (ev.clientX - rect.left) / rect.width - 0.5;
    const ny = (ev.clientY - rect.top) / rect.height - 0.5;
    this.sidebarBotTiltY.set(Number((nx * 20).toFixed(2)));
    this.sidebarBotTiltX.set(Number((-ny * 16).toFixed(2)));
  }

  onSidebarBotLeave(): void {
    this.sidebarBotTiltX.set(0);
    this.sidebarBotTiltY.set(0);
  }

  interactSidebarBot(): void {
    this.sidebarBotBouncing.set(false);
    queueMicrotask(() => this.sidebarBotBouncing.set(true));
    setTimeout(() => this.sidebarBotBouncing.set(false), 600);
    if (this.api.activeTab() !== 'bibliotecario') {
      this.switchTab('bibliotecario');
    }
  }

  toggleBotFloating(): void {
    this.api.botFloating.set(!this.api.botFloating());
  }

  onFloatBotPointerDown(ev: PointerEvent): void {
    const el = ev.currentTarget as HTMLElement | null;
    if (!el) return;
    this.draggingFloatBot = true;
    const pos = this.floatingBotPos();
    this.dragOffset = { x: ev.clientX - pos.x, y: ev.clientY - pos.y };
    el.setPointerCapture?.(ev.pointerId);
  }

  onFloatBotPointerMove(ev: PointerEvent): void {
    if (!this.draggingFloatBot) return;
    const maxX = Math.max(24, window.innerWidth - 180);
    const maxY = Math.max(72, window.innerHeight - 210);
    const x = Math.min(maxX, Math.max(12, ev.clientX - this.dragOffset.x));
    const y = Math.min(maxY, Math.max(68, ev.clientY - this.dragOffset.y));
    this.floatingBotPos.set({ x, y });
  }

  onFloatBotPointerUp(): void {
    this.draggingFloatBot = false;
  }
}
