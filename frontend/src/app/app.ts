import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ActiveTab,
  CorpusBodySummary,
  DEVICE_PRESETS,
  DeviceCategory,
  DevicePreset,
  JudicialRole,
  QuickCase,
  SampleDraft,
  SlmProfile,
} from './core/models/lexven.models';
import { LexvenApiService } from './core/services/lexven-api.service';
import { BibliotecarioComponent } from './features/bibliotecario.component';
import { BovedaComponent } from './features/boveda.component';
import { CorrectorComponent } from './features/corrector.component';
import { DashboardComponent } from './features/dashboard.component';
import { DeviceSimulatorComponent } from './features/device-simulator.component';
import { ExpedientesComponent } from './features/expedientes.component';
import { GovernanceModalComponent } from './features/governance-modal.component';
import { LapsosComponent } from './features/lapsos.component';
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
    LapsosComponent,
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
      @if (showDeviceMenu() || showSlmMenu() || showRoleMenu() || showNotifications()) {
        <div class="lv-popover-backdrop" (click)="closeAllPopovers()"></div>
      }

      <!-- NAVBAR FLOTANTE GLASS CON BORDES REDONDEADOS -->
      <header class="lv-floating-navbar">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <!-- Izquierda: Collapse / Drawer + Marca + Estado -->
          <div class="d-flex align-items-center gap-2 gap-lg-3">
            @if (selectedDevice().id === 'desktop') {
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary px-2"
                (click)="toggleNavigation()"
                title="Abrir / Colapsar menú"
              >
                <span class="fas fa-bars"></span>
              </button>
            }

            <div class="d-flex align-items-center gap-2" style="cursor: pointer;" (click)="exitToDesktopDashboard()">
              <span class="lexven-brand-badge">LEX</span>
              <span class="fw-bolder fs-8 tracking-tight">
                LexVen <span class="lexven-gold-text fw-semibold d-none d-sm-inline">· Poder Judicial</span>
              </span>
            </div>

            <span class="airgap-pill d-none d-md-inline-flex">
              <span class="airgap-dot"></span>
              {{ api.syncMode() === 'AIR_GAPPED' ? 'AIR-GAPPED · LOCAL' : 'HÍBRIDO · LOCAL' }}
            </span>
          </div>

          <!-- Centro: Búsqueda Rápida Global -->
          @if (selectedDevice().id === 'desktop') {
            <div class="d-none d-xxl-flex align-items-center" style="width: 220px;">
              <div class="input-group input-group-sm">
                <span class="input-group-text bg-body-tertiary border-translucent">
                  <span class="fas fa-magnifying-glass text-body-tertiary"></span>
                </span>
                <input
                  type="text"
                  class="form-control border-translucent fs-10"
                  placeholder="Consulta rápida (Enter)..."
                  [ngModel]="globalQuery()"
                  (ngModelChange)="globalQuery.set($event)"
                  (keydown.enter)="runGlobalSearch()"
                />
              </div>
            </div>
          }

          <!-- Derecha: Dispositivos (Estilo Extensión), SLM, RBAC, Alertas, Gobernanza, Bitácora, Bot, Tema -->
          <div class="d-flex flex-wrap align-items-center gap-1 gap-lg-2">
            <!-- DROP MENU SELECTOR DE DISPOSITIVOS EN VIVO -->
            @if (!isEmbeddedSim()) {
              <div class="position-relative">
                <button
                  type="button"
                  class="btn btn-sm d-inline-flex align-items-center gap-1 text-nowrap"
                  [class.btn-primary]="selectedDevice().id !== 'desktop'"
                  [class.btn-phoenix-secondary]="selectedDevice().id === 'desktop'"
                  (click)="togglePopover('device')"
                  title="Simular vista en Laptop, Tablet, Android, iOS o Smartwatch"
                >
                  <span class="fas" [class]="selectedDevice().icon" [class.lexven-gold-text]="selectedDevice().id === 'desktop'"></span>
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
                          <span class="fas fa-display lexven-gold-text me-1"></span>Vista Multi-Dispositivo en Vivo
                        </div>
                        <small class="text-body-tertiary fs-11">Previsualiza LexVen en tiempo real en cualquier pantalla</small>
                      </div>
                      @if (selectedDevice().id !== 'desktop') {
                        <button type="button" class="btn btn-sm btn-primary py-1 px-2 fs-11" (click)="selectDevice(devicePresets[0])">
                          Volver a 100%
                        </button>
                      }
                    </div>

                    <!-- Buscador + Filtros por Categoría -->
                    <div class="d-flex flex-wrap gap-2 mb-2">
                      <div class="input-group input-group-sm flex-grow-1" style="min-width: 170px;">
                        <span class="input-group-text bg-body-tertiary border-translucent">
                          <span class="fas fa-search text-body-tertiary"></span>
                        </span>
                        <input
                          type="text"
                          class="form-control fs-10"
                          placeholder="Buscar iPhone, Galaxy, Watch, iPad..."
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

                    <!-- Favoritos (Estilo Extensión) -->
                    @if (deviceCategory() === 'Todas' && !deviceSearch().trim()) {
                      <div class="fs-11 fw-bold text-uppercase text-body-tertiary mb-2">
                        <span class="fas fa-star lexven-gold-text me-1"></span>Favoritos
                      </div>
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

                    <!-- Catálogo Completo / Filtrado -->
                    <div class="fs-11 fw-bold text-uppercase text-body-tertiary mb-2">
                      Dispositivos Disponibles ({{ filteredDevices().length }})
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

            <!-- Selector Glass 1-Línea SLM -->
            <div class="position-relative d-none d-sm-block">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary d-inline-flex align-items-center gap-1 fs-10 text-nowrap"
                (click)="togglePopover('slm')"
              >
                <span>LFM3 · {{ api.slmProfile() }}</span>
                <span class="fas fa-chevron-down fs-11 opacity-75"></span>
              </button>
              @if (showSlmMenu()) {
                <div class="lv-glass-popover lv-compact-popover p-1">
                  <button
                    type="button"
                    class="lv-popover-item"
                    [class.active]="api.slmProfile() === 'Q4_K_M'"
                    (click)="onProfileChange('Q4_K_M')"
                  >
                    <strong>LFM3 · Q4_K_M</strong>
                    <small class="text-body-tertiary d-block">1.1 GB · Estación / Móvil</small>
                  </button>
                  <button
                    type="button"
                    class="lv-popover-item"
                    [class.active]="api.slmProfile() === 'Q8_0'"
                    (click)="onProfileChange('Q8_0')"
                  >
                    <strong>LFM3 · Q8_0</strong>
                    <small class="text-body-tertiary d-block">1.85 GB · Servidor Interno</small>
                  </button>
                </div>
              }
            </div>

            <!-- Selector Glass 1-Línea Rol RBAC -->
            <div class="position-relative">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary d-inline-flex align-items-center gap-1 fs-10 fw-bold text-nowrap"
                (click)="togglePopover('role')"
              >
                <span>Rol: {{ api.role() }}</span>
                <span class="fas fa-chevron-down fs-11 opacity-75"></span>
              </button>
              @if (showRoleMenu()) {
                <div class="lv-glass-popover lv-compact-popover p-1">
                  @for (r of rolesList; track r) {
                    <button
                      type="button"
                      class="lv-popover-item"
                      [class.active]="api.role() === r"
                      (click)="onRoleChange(r)"
                    >
                      <strong>Rol: {{ r }}</strong>
                    </button>
                  }
                </div>
              }
            </div>

            <!-- Campana de Alertas Procesales -->
            <div class="position-relative">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary position-relative"
                (click)="togglePopover('notif')"
                title="Alertas de vigencia y lapsos"
              >
                <span class="fas fa-bell lexven-gold-text"></span>
                <span class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style="font-size: 9px;">
                  2
                </span>
              </button>

              @if (showNotifications()) {
                <div class="lv-glass-popover lv-notif-popover p-2">
                  <div class="d-flex justify-content-between align-items-center px-2 py-1 border-bottom border-translucent mb-2">
                    <strong class="fs-10">Alertas del Despacho</strong>
                    <button type="button" class="btn-close btn-sm" (click)="showNotifications.set(false)"></button>
                  </div>
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary text-start mb-1 w-100 fs-10"
                    (click)="jumpToAlerts('expedientes')"
                  >
                    <span class="fas fa-triangle-exclamation text-danger me-1"></span>
                    <strong>AP11-M-2026-001927:</strong> Citas derogadas (Arts. 73 y 159 CC).
                  </button>
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary text-start w-100 fs-10"
                    (click)="jumpToAlerts('lapsos')"
                  >
                    <span class="fas fa-clock text-warning me-1"></span>
                    <strong>Lapso próximo:</strong> Contestación Exp. AP11-V-2026-004812.
                  </button>
                </div>
              }
            </div>

            <button type="button" class="btn btn-sm btn-phoenix-secondary d-none d-xl-inline-flex align-items-center" (click)="openGovernance()">
              <span class="fas fa-landmark lexven-gold-text me-1"></span>Gobernanza
            </button>

            <button type="button" class="btn btn-sm btn-phoenix-secondary d-inline-flex align-items-center" (click)="showAuditDrawer.set(!showAuditDrawer())">
              <span class="fas fa-shield-halved text-success me-1"></span>
              <span class="d-none d-md-inline">Bitácora</span>
              <span class="badge bg-success-subtle text-success ms-1">{{ api.auditEntries().length }}</span>
            </button>

            <button
              type="button"
              class="btn btn-sm d-none d-lg-inline-flex"
              [class.btn-primary]="showAvatarPanel()"
              [class.btn-phoenix-secondary]="!showAvatarPanel()"
              (click)="showAvatarPanel.set(!showAvatarPanel())"
              title="Mostrar/ocultar Asistente 3D"
            >
              <span class="fas fa-robot"></span>
            </button>

            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary"
              (click)="api.setTheme(!api.darkTheme(), true)"
              title="Cambiar tema Oscuro / Claro"
            >
              <span class="fas" [class.fa-sun]="api.darkTheme()" [class.fa-moon]="!api.darkTheme()"></span>
            </button>
          </div>
        </div>
      </header>

      @if (selectedDevice().id !== 'desktop' && !isEmbeddedSim()) {
        <!-- SIMULADOR DE DISPOSITIVOS CENTRADO EN PANTALLA -->
        <app-device-simulator
          [device]="selectedDevice()"
          (exit)="selectDevice(devicePresets[0])"
          (openPicker)="togglePopover('device')"
        />
      } @else {
      <!-- CUERPO EQUILIBRADO CON SCROLL INDEPENDIENTE -->
      <div class="lv-body-grid">
        @if (mobileDrawerOpen()) {
          <div class="lv-sidebar-backdrop d-lg-none" (click)="mobileDrawerOpen.set(false)"></div>
        }

        <!-- Sidebar Flotante Redondeado (Glass Drawer en Tablet/Móvil) -->
        <aside
          class="lv-floating-sidebar p-2 p-lg-3 d-flex flex-column justify-content-between gap-3"
          [class.collapsed]="api.sidebarCollapsed()"
          [class.mobile-open]="mobileDrawerOpen()"
        >
          <div>
            @if (!api.sidebarCollapsed()) {
              <div class="sidebar-group-label">Despacho</div>
            }
            <ul class="nav flex-column gap-1 mb-2">
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'dashboard'"
                  (click)="switchTab('dashboard')"
                  title="Centro de Mando Judicial"
                >
                  <span class="fas fa-chart-pie fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Centro de Mando</span> }
                </button>
              </li>
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'bibliotecario'"
                  (click)="switchTab('bibliotecario')"
                  title="Chat Bibliotecario IA"
                >
                  <span class="fas fa-comments fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Chat Bibliotecario</span> }
                </button>
              </li>
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'expedientes'"
                  (click)="switchTab('expedientes')"
                  title="Expedientes del Tribunal"
                >
                  <span class="fas fa-folder-open fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Expedientes</span> }
                </button>
              </li>
            </ul>

            @if (!api.sidebarCollapsed()) {
              <div class="sidebar-group-label mt-2">Sustanciación</div>
            }
            <ul class="nav flex-column gap-1 mb-2">
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'corrector'"
                  (click)="switchTab('corrector')"
                  title="Corrector, Plantillas y Auditoría"
                >
                  <span class="fas fa-file-signature fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Corrector &amp; Auditoría</span> }
                </button>
              </li>
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'lapsos'"
                  (click)="switchTab('lapsos')"
                  title="Calculadora de Lapsos Procesales"
                >
                  <span class="fas fa-calendar-check fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Lapsos Procesales</span> }
                </button>
              </li>
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'ocr'"
                  (click)="switchTab('ocr')"
                  title="Escáner OCR Local"
                >
                  <span class="fas fa-file-pdf fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Escáner OCR</span> }
                </button>
              </li>
            </ul>

            @if (!api.sidebarCollapsed()) {
              <div class="sidebar-group-label mt-2">Soberanía &amp; IA</div>
            }
            <ul class="nav flex-column gap-1 mb-3">
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'boveda'"
                  (click)="switchTab('boveda')"
                  title="Bóveda Normativa SHA-256"
                >
                  <span class="fas fa-database fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Bóveda SHA-256</span> }
                </button>
              </li>
              <li class="nav-item">
                <button
                  type="button"
                  class="nav-link w-100 text-start d-flex align-items-center gap-2"
                  [class.active]="api.activeTab() === 'sync'"
                  (click)="switchTab('sync')"
                  title="Retroalimentación y Sync Híbrido"
                >
                  <span class="fas fa-arrows-rotate fa-fw"></span>
                  @if (!api.sidebarCollapsed()) { <span>Sync &amp; Feedback</span> }
                </button>
              </li>
            </ul>

            <!-- AVATAR JUDICIAL 3D REACTIVO -->
            @if (showAvatarPanel() && !api.sidebarCollapsed()) {
              <div class="bot-3d-card p-3 text-center">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <span class="fs-11 fw-bold text-uppercase lexven-gold-text">Asistente 3D</span>
                  <span class="badge bg-secondary-subtle text-body fs-11">{{ moodLabel() }}</span>
                </div>

                <div class="bot-3d-orb my-1" [class.mood-thinking]="api.botMood() === 'thinking'" [class.mood-speaking]="avatarSpeaking()">
                  <img [src]="'assets/img/avatar/bot-' + api.botMood() + '.png'" alt="Avatar Judicial 3D" />
                </div>

                <div class="fs-10 fw-semibold mt-2 text-truncate" [title]="api.botCaption()">
                  {{ api.botCaption() }}
                </div>

                <div class="d-flex justify-content-center align-items-end gap-1 my-2" style="height: 18px;">
                  <span class="avatar-wave-bar" [class.paused]="!avatarSpeaking()" style="animation-delay: 0s;"></span>
                  <span class="avatar-wave-bar" [class.paused]="!avatarSpeaking()" style="animation-delay: 0.15s;"></span>
                  <span class="avatar-wave-bar" [class.paused]="!avatarSpeaking()" style="animation-delay: 0.3s;"></span>
                  <span class="avatar-wave-bar" [class.paused]="!avatarSpeaking()" style="animation-delay: 0.45s;"></span>
                </div>

                <button
                  type="button"
                  class="btn btn-sm btn-phoenix-secondary w-100 fs-10 py-1"
                  (click)="toggleAvatarSpeech()"
                >
                  <span class="fas me-1" [class.fa-volume-high]="!avatarSpeaking()" [class.fa-volume-xmark]="avatarSpeaking()"></span>
                  {{ avatarSpeaking() ? 'Silenciar' : 'Escuchar Axioma' }}
                </button>
              </div>
            }
          </div>

          <!-- Telemetría Discreta -->
          @if (!api.sidebarCollapsed()) {
            <div class="pt-2 border-top border-translucent fs-11 text-body-tertiary">
              <div class="d-flex align-items-center gap-2 mb-1">
                <span
                  class="fas fa-circle fs-11"
                  [class.text-success]="api.health()?.lfm3?.available"
                  [class.text-warning]="!api.health()?.lfm3?.available"
                ></span>
                <strong class="text-truncate">
                  {{ api.health()?.lfm3?.available ? 'LFM3-1.7B · Ollama' : 'RAG Local Activo' }}
                </strong>
              </div>
              <div>Temp 0.1 · {{ api.slmProfile() === 'Q4_K_M' ? '1.9 GB' : '2.3 GB' }} RAM · {{ api.lastLatencyMs() }} ms</div>
            </div>
          }
        </aside>

        <!-- Área Principal con Scroll Independiente -->
        <section class="lv-main-scroll">
          <div
            class="container-fluid px-0"
            [class.pb-3]="api.activeTab() !== 'bibliotecario'"
            [style.max-width]="api.activeTab() === 'bibliotecario' ? '100%' : '1240px'"
          >
            <div class="lv-axioma-strip d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2 px-1">
              <div class="legal-serif fst-italic fs-10 text-body-secondary">
                <span class="lexven-gold-text fw-bold fst-normal me-1">Axioma:</span>
                «Toda afirmación jurídica se cita con fuente oficial, sentencia y gaceta, o no se emite.»
              </div>
              <span class="fs-11 text-body-tertiary">
                Exp. activo: <strong class="lexven-gold-text">{{ api.activeExpediente() }}</strong> · Rol: <strong>{{ api.role() }}</strong>
              </span>
            </div>

            <div class="lv-view-animate">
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
              } @else if (api.activeTab() === 'lapsos') {
                <app-lapsos />
              } @else if (api.activeTab() === 'boveda') {
                <app-boveda />
              } @else if (api.activeTab() === 'ocr') {
                <app-ocr-scanner />
              } @else if (api.activeTab() === 'sync') {
                <app-sync-feedback />
              }
            </div>

            @if (api.activeTab() !== 'bibliotecario') {
              <footer class="mt-3 pt-2 border-top border-translucent d-flex flex-wrap justify-content-between align-items-center fs-11 text-body-tertiary px-1">
                <span>LexVen v2.0 · Sistema Local de Celeridad Procesal Soberana (TSJ / DEM · IusHackatón 2026)</span>
                <span>CRBV Arts. 26 &amp; 257 · Ley de Infogobierno · Canaima GNU/Linux Ready</span>
              </footer>
            }
          </div>
        </section>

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
          [class.active]="api.activeTab() === 'dashboard'"
          (click)="switchTab('dashboard')"
        >
          <span class="fas fa-chart-pie fs-9"></span>
          <span>Inicio</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'bibliotecario'"
          (click)="switchTab('bibliotecario')"
        >
          <span class="fas fa-robot fs-9"></span>
          <span>Chat 3D</span>
        </button>
        <button
          type="button"
          class="lv-mobile-dock-btn"
          [class.active]="api.activeTab() === 'expedientes'"
          (click)="switchTab('expedientes')"
        >
          <span class="fas fa-folder-open fs-9"></span>
          <span>Causas</span>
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
  readonly rolesList: JudicialRole[] = ['Juez', 'Secretario', 'Escribiente'];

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
  readonly showSlmMenu = signal<boolean>(false);
  readonly showRoleMenu = signal<boolean>(false);
  readonly avatarSpeaking = signal<boolean>(false);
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
    if (tabParam && ['dashboard', 'bibliotecario', 'expedientes', 'corrector', 'lapsos', 'boveda', 'ocr', 'sync'].includes(tabParam)) {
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

  togglePopover(which: 'device' | 'slm' | 'role' | 'notif'): void {
    const dev = which === 'device' ? !this.showDeviceMenu() : false;
    const slm = which === 'slm' ? !this.showSlmMenu() : false;
    const role = which === 'role' ? !this.showRoleMenu() : false;
    const notif = which === 'notif' ? !this.showNotifications() : false;
    this.showDeviceMenu.set(dev);
    this.showSlmMenu.set(slm);
    this.showRoleMenu.set(role);
    this.showNotifications.set(notif);
  }

  closeAllPopovers(): void {
    this.showDeviceMenu.set(false);
    this.showSlmMenu.set(false);
    this.showRoleMenu.set(false);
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
    this.switchTab('dashboard');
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

  moodLabel(): string {
    const labels: Record<string, string> = {
      verified: 'Verificado',
      thinking: 'Analizando',
      strict: 'Alerta',
      inspecting: 'Escaneando',
      writing: 'Redactando',
      error: 'Bloqueo',
    };
    return labels[this.api.botMood()] ?? 'Activo';
  }

  switchTab(tab: ActiveTab): void {
    this.api.activeTab.set(tab);
    this.mobileDrawerOpen.set(false);
    if (tab === 'dashboard') this.api.setBotState('verified', 'Despacho listo · 100% Local');
    if (tab === 'bibliotecario') this.api.setBotState('verified', 'Listo · Citas verificadas');
    if (tab === 'expedientes') this.api.setBotState('inspecting', 'Expedientes del Tribunal');
    if (tab === 'corrector') this.api.setBotState('writing', 'Corrector y Blindaje activos');
    if (tab === 'lapsos') this.api.setBotState('thinking', 'Cómputo de lapsos legales');
    if (tab === 'boveda') this.api.setBotState('inspecting', 'Verificando corpus SHA-256');
    if (tab === 'ocr') this.api.setBotState('inspecting', 'Escáner OCR VL-2B listo');
    if (tab === 'sync') this.api.setBotState('verified', 'Sync híbrido & calibración');
  }

  onRoleChange(newRole: JudicialRole): void {
    this.api.role.set(newRole);
    this.showRoleMenu.set(false);
    void this.api.recordCustomAudit('CAMBIO_ROL_RBAC', `Operador activo: ${newRole}`);
  }

  onProfileChange(profile: SlmProfile): void {
    this.api.slmProfile.set(profile);
    this.showSlmMenu.set(false);
    void this.api.recordCustomAudit('CAMBIO_PERFIL_SLM', `Cuantización: ${profile}`);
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

  toggleAvatarSpeech(): void {
    if (this.avatarSpeaking()) {
      window.speechSynthesis?.cancel();
      this.avatarSpeaking.set(false);
      return;
    }
    const text = 'Axioma LexVen: Toda afirmación jurídica se cita con fuente oficial, sentencia y gaceta, o no se emite.';
    this.avatarSpeaking.set(true);
    if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'es-VE';
      utter.onend = () => this.avatarSpeaking.set(false);
      utter.onerror = () => this.avatarSpeaking.set(false);
      window.speechSynthesis.speak(utter);
    } else {
      setTimeout(() => this.avatarSpeaking.set(false), 3000);
    }
  }
}
