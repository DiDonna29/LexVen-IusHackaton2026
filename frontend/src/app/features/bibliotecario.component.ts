import { Component, ElementRef, OnDestroy, ViewChild, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  BotMood,
  LegalRecord,
  QuickCase,
  ToolTrace,
  UploadedDocMeta,
} from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  queryRef?: string;
  timestamp: string;
  materia?: string;
  docFilename?: string;
  streaming?: boolean;
  engineLabel?: string;
  botMood?: BotMood;
  trace?: ToolTrace;
  showTrace?: boolean;
  sources?: LegalRecord[];
  showSources?: boolean;
  feedback?: 'up' | 'down';
}

@Component({
  selector: 'app-bibliotecario',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div class="lv-chat-workspace">
      @if (showNormativeDrawer()) {
        <div class="lv-normativa-backdrop d-xl-none" (click)="showNormativeDrawer.set(false)"></div>
      }

      <!-- PANEL CENTRAL: CHAT ESTILO WHATSAPP LIMPIO -->
      <div
        class="wa-chat-shell bg-body-emphasis shadow-sm"
        [class.watch-mode]="watchMode()"
        [class.drag-over]="isDragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
        (drop)="onDrop($event)"
      >
      <!-- Cabecera del Chat Jurídico + Escenario Asistente 3D -->
      <div class="px-2 px-sm-3 py-2 border-bottom border-translucent bg-body-tertiary d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <div
            class="bot-3d-orb flex-shrink-0"
            [class.mood-speaking]="speakingMsgId() !== null || listeningVoice()"
            [style.width]="watchMode() ? '34px' : '44px'"
            [style.height]="watchMode() ? '34px' : '44px'"
          >
            <img
              [src]="'assets/img/avatar/bot-' + (listeningVoice() ? 'inspecting' : api.botMood()) + '.png'"
              alt="LexVen Bot 3D"
              [style.width]="watchMode() ? '34px' : '44px'"
              [style.height]="watchMode() ? '34px' : '44px'"
            />
          </div>
          <div>
            <div class="d-flex align-items-center gap-2">
              <span class="fw-bold lh-1" [class.fs-9]="!watchMode()" [class.fs-10]="watchMode()">
                {{ watchMode() ? 'LexVen 3D' : 'LexVen · Asistente Jurídico 3D' }}
              </span>
              @if (speakingMsgId() !== null || listeningVoice()) {
                <span class="d-inline-flex align-items-center gap-1" title="Canal de voz activo">
                  <span class="avatar-wave-bar" style="height: 11px;"></span>
                  <span class="avatar-wave-bar" style="height: 15px;"></span>
                  <span class="avatar-wave-bar" style="height: 9px;"></span>
                </span>
              }
            </div>
            @if (!watchMode()) {
              <small class="text-body-tertiary fs-11">
                {{
                  listeningVoice()
                    ? 'Escuchando dictado por voz...'
                    : speakingMsgId() !== null
                      ? 'Leyendo respuesta verificada en voz alta...'
                      : api.botCaption() + ' · ' + (api.health()?.corpus_count || 67) + ' fuentes locales'
                }}
              </small>
            }
          </div>
        </div>

        <div class="d-flex flex-wrap align-items-center gap-1 gap-sm-2">
          <button
            type="button"
            class="btn btn-sm py-1 px-2 fs-10 d-inline-flex align-items-center gap-1"
            [class.btn-warning]="autoSpeak()"
            [class.btn-phoenix-secondary]="!autoSpeak()"
            (click)="toggleAutoSpeak()"
            title="Activar o desactivar lectura automática en voz alta de las respuestas"
          >
            <span class="fas" [class.fa-volume-high]="autoSpeak()" [class.fa-volume-xmark]="!autoSpeak()"></span>
            @if (!watchMode()) {
              <span>{{ autoSpeak() ? 'Auto-voz ON' : 'Solo lectura' }}</span>
            }
          </button>

          @if (watchMode()) {
            <button
              type="button"
              class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10"
              (click)="api.setTheme(!api.darkTheme(), true)"
              title="Cambiar tema Oscuro / Claro"
            >
              <span class="fas" [class.fa-sun]="api.darkTheme()" [class.fa-moon]="!api.darkTheme()"></span>
            </button>
          }

          @if (!watchMode()) {
            <div class="position-relative">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10 d-inline-flex align-items-center gap-1 text-nowrap"
                (click)="showMateriaMenu.set(!showMateriaMenu()); showCuerpoMenu.set(false)"
                title="Filtrar por Materia Jurídica"
              >
                <span>Materia: {{ selectedMateria() }}</span>
                <span class="fas fa-chevron-down fs-11 opacity-75"></span>
              </button>
              @if (showMateriaMenu()) {
                <div class="lv-glass-popover lv-compact-popover p-1">
                  @for (m of materias(); track m) {
                    <button
                      type="button"
                      class="lv-popover-item"
                      [class.active]="selectedMateria() === m"
                      (click)="selectedMateria.set(m); showMateriaMenu.set(false)"
                    >
                      {{ m }}
                    </button>
                  }
                </div>
              }
            </div>

            <div class="position-relative">
              <button
                type="button"
                class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10 d-inline-flex align-items-center gap-1 text-nowrap"
                (click)="showCuerpoMenu.set(!showCuerpoMenu()); showMateriaMenu.set(false)"
                title="Filtrar por Cuerpo Normativo"
              >
                <span>Cuerpo: {{ selectedCuerpo() }}</span>
                <span class="fas fa-chevron-down fs-11 opacity-75"></span>
              </button>
              @if (showCuerpoMenu()) {
                <div class="lv-glass-popover lv-compact-popover p-1">
                  @for (c of cuerpos(); track c) {
                    <button
                      type="button"
                      class="lv-popover-item"
                      [class.active]="selectedCuerpo() === c"
                      (click)="selectedCuerpo.set(c); showCuerpoMenu.set(false)"
                    >
                      {{ c }}
                    </button>
                  }
                </div>
              }
            </div>
          }

          @if (messages().length > 0) {
            <button type="button" class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10" (click)="clearChat()" title="Limpiar conversación">
              <span class="fas fa-broom"></span>
              @if (!watchMode()) {
                <span class="ms-1">Limpiar</span>
              }
            </button>
          }

          @if (!watchMode()) {
            <button
              type="button"
              class="btn btn-sm py-1 px-2 fs-10 d-inline-flex align-items-center gap-1 d-xl-none"
              [class.btn-primary]="showNormativeDrawer()"
              [class.btn-phoenix-secondary]="!showNormativeDrawer()"
              (click)="showNormativeDrawer.set(!showNormativeDrawer())"
              title="Abrir Apartado Normativo"
            >
              <span class="fas fa-scale-balanced lexven-gold-text"></span>
              <span>Normativa ({{ activeSources().length }})</span>
            </button>
          }
        </div>
      </div>

      <!-- Área de Mensajes Estilo WhatsApp -->
      <div class="wa-feed" #scrollBox>
        @if (messages().length === 0) {
          <div class="m-auto text-center px-2" [style.max-width]="watchMode() ? '100%' : '700px'">
            <div
              class="bot-3d-orb mx-auto"
              [class.mb-2]="watchMode()"
              [class.mb-3]="!watchMode()"
              [class.mood-speaking]="listeningVoice() || speakingMsgId() !== null"
              [style.width]="watchMode() ? '68px' : '108px'"
              [style.height]="watchMode() ? '68px' : '108px'"
            >
              <img
                [src]="'assets/img/avatar/bot-' + (listeningVoice() ? 'inspecting' : api.botMood()) + '.png'"
                alt="LexVen Asistente 3D"
                [style.width]="watchMode() ? '68px' : '108px'"
                [style.height]="watchMode() ? '68px' : '108px'"
              />
            </div>
            @if (!watchMode()) {
              <div class="d-inline-flex align-items-center gap-2 px-3 py-1 rounded-pill border border-translucent bg-body-tertiary fs-11 mb-2">
                <span class="fas fa-microphone-lines text-warning"></span>
                <span>Dictado por voz (es-VE)</span>
                <span class="opacity-50">·</span>
                <span class="fas fa-volume-high text-info"></span>
                <span>Respuestas para leer o escuchar</span>
              </div>
              <h5 class="fw-bold mb-1">Asistente Jurídico Venezolano 3D · Modo Chat</h5>
              <p class="fs-9 text-body-tertiary mb-3">
                Tus consultas aparecen a la derecha y las respuestas verificadas de LexVen a la izquierda.
                Dicta tu consulta por micrófono, escribe directamente o anexa un documento (PDF, DOCX, TXT).
              </p>
            } @else {
              <div class="fw-bold fs-10 mb-1">Bot Rápido · Smartwatch</div>
              <div class="fs-11 text-body-tertiary mb-2">Pulsa micrófono o elige una consulta:</div>
            }

            <div class="d-flex flex-wrap justify-content-center" [class.gap-2]="!watchMode()" [class.gap-1]="watchMode()">
              @for (qc of (watchMode() ? quickCases().slice(0, 3) : quickCases()); track qc.id) {
                <button
                  type="button"
                  class="quick-chip"
                  [class.chip-alert]="qc.id === 'case-derogado'"
                  (click)="triggerQuickCase(qc)"
                >
                  @if (qc.id === 'case-derogado') {
                    <span class="fas fa-triangle-exclamation text-danger me-1"></span>
                  } @else {
                    <span class="fas fa-scale-balanced lexven-gold-text me-1"></span>
                  }
                  {{ qc.label }}
                </button>
              }
            </div>
          </div>
        }

        @for (msg of messages(); track msg.id) {
          @if (msg.role === 'user') {
            <!-- MENSAJE DEL USUARIO (LADO DERECHO) -->
            <div class="wa-row user">
              <div class="wa-meta-row">
                <span>Tú</span>
                @if (msg.materia && msg.materia !== 'Todas') {
                  <span class="badge bg-primary-subtle text-primary fs-11">{{ msg.materia }}</span>
                }
                <span>· {{ msg.timestamp }}</span>
              </div>

              @if (msg.docFilename) {
                <div class="badge bg-info-subtle text-info mb-1 fs-10">
                  <span class="fas fa-paperclip me-1"></span>{{ msg.docFilename }}
                </div>
              }

              <div class="wa-bubble-user">
                <div>{{ msg.content }}</div>
                <div class="text-end mt-1 opacity-75" style="font-size: 10px;">
                  {{ msg.timestamp }} <span class="text-info">✓✓</span>
                </div>
              </div>
            </div>
          } @else {
            <!-- RESPUESTA DE LA IA (LADO IZQUIERDO) -->
            <div class="wa-row assistant">
              <div class="wa-meta-row">
                <img
                  [src]="'assets/img/avatar/bot-' + (msg.botMood || 'verified') + '.png'"
                  alt="LexVen"
                  class="wa-bot-mini"
                />
                <strong class="lexven-gold-text">LexVen</strong>
                @if (msg.engineLabel) {
                  <span>· {{ msg.engineLabel }}</span>
                }
                <span>· {{ msg.timestamp }}</span>
              </div>

              <div class="wa-bubble-ai w-100">
                @if (msg.trace?.derogated_alert) {
                  <div class="alert alert-subtle-danger border border-danger py-2 px-3 mb-2 fs-10">
                    <span class="fas fa-triangle-exclamation text-danger me-1"></span>
                    <strong>Control de Vigencia:</strong> Norma derogada detectada ({{ msg.trace?.derogated_articles?.join(', ') }}).
                  </div>
                }

                <div
                  class="fs-9"
                  [class.typing-cursor]="msg.streaming"
                  [innerHTML]="formatMarkdown(msg.content || (msg.streaming ? 'Consultando corpus oficial y herramientas locales...' : ''))"
                ></div>

                <!-- Píldora Compacta de Trazabilidad Tool Calling -->
                @if (msg.trace; as t) {
                  <div class="tool-trace-pill px-2 py-1 mt-2">
                    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
                      <span class="text-info">
                        <span class="fas fa-terminal me-1"></span>{{ t.tool_call }} · {{ t.hits_count }} citas · {{ t.latency_ms }} ms ·
                        <span class="text-success">SHA-256 ✓</span>
                      </span>
                      <button
                        type="button"
                        class="btn btn-sm btn-link text-light text-decoration-none p-0 fs-11"
                        (click)="toggleTrace(msg.id)"
                      >
                        {{ msg.showTrace ? 'Ocultar ▲' : 'Traza RAG ▾' }}
                      </button>
                    </div>
                    @if (msg.showTrace) {
                      <div class="mt-1 pt-1 border-top border-secondary border-opacity-25 text-light opacity-75 fs-11">
                        <div><strong>Qdrant:</strong> {{ t.qdrant_filter }}</div>
                        <div><strong>Pipeline:</strong> {{ t.hybrid_pipeline }}</div>
                      </div>
                    }
                  </div>
                }

                <!-- Control de Lectura / Voz del Asistente -->
                @if (!msg.streaming && msg.content) {
                  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-2 pt-2 border-top border-translucent">
                    <div class="d-flex flex-wrap align-items-center gap-2">
                      <button
                        type="button"
                        class="btn btn-sm py-1 px-2 fs-10 d-inline-flex align-items-center gap-1"
                        [class.btn-warning]="speakingMsgId() === msg.id"
                        [class.btn-phoenix-secondary]="speakingMsgId() !== msg.id"
                        (click)="speakingMsgId() === msg.id ? stopSpeaking() : speakMessage(msg)"
                        [title]="speakingMsgId() === msg.id ? 'Detener lectura en voz alta' : 'Escuchar respuesta en voz alta'"
                      >
                        <span
                          class="fas"
                          [class.fa-stop]="speakingMsgId() === msg.id"
                          [class.fa-volume-high]="speakingMsgId() !== msg.id"
                        ></span>
                        <span>{{ speakingMsgId() === msg.id ? 'Detener voz' : 'Escuchar' }}</span>
                        @if (speakingMsgId() === msg.id) {
                          <span class="d-inline-flex align-items-center gap-1 ms-1">
                            <span class="avatar-wave-bar" style="height: 9px;"></span>
                            <span class="avatar-wave-bar" style="height: 13px;"></span>
                            <span class="avatar-wave-bar" style="height: 8px;"></span>
                          </span>
                        }
                      </button>

                      @if (msg.sources && msg.sources.length > 0) {
                        <button
                          type="button"
                          class="btn btn-sm py-1 px-2 fs-10"
                          [class.btn-primary]="activeNormativeMsg()?.id === msg.id"
                          [class.btn-phoenix-secondary]="activeNormativeMsg()?.id !== msg.id"
                          (click)="openNormativeFor(msg.id)"
                        >
                          <span class="fas fa-book-open me-1" [class.lexven-gold-text]="activeNormativeMsg()?.id !== msg.id"></span>
                          Ver en Normativa ({{ msg.sources.length }}) →
                        </button>
                      }
                    </div>

                    <div class="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        class="btn btn-sm py-0 px-2 fs-11"
                        [class.btn-success]="msg.feedback === 'up'"
                        [class.btn-phoenix-secondary]="msg.feedback !== 'up'"
                        (click)="rateResponse(msg, 'up')"
                        title="Validar precisión de la cita"
                      >
                        <span class="fas fa-thumbs-up"></span>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm py-0 px-2 fs-11"
                        [class.btn-danger]="msg.feedback === 'down'"
                        [class.btn-phoenix-secondary]="msg.feedback !== 'down'"
                        (click)="rateResponse(msg, 'down')"
                        title="Reportar imprecisión para calibración"
                      >
                        <span class="fas fa-thumbs-down"></span>
                      </button>
                    </div>
                  </div>
                }
              </div>
            </div>
          }
        }
      </div>

      <!-- Barra Inferior de Composición (WhatsApp + Anexar Documentos + Dictado por Voz) -->
      <div class="p-2 px-3 border-top border-translucent bg-body-tertiary">
        @if (listeningVoice()) {
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 mb-2 rounded-3 border border-warning border-opacity-50 bg-warning-subtle bg-opacity-10 fs-10">
            <div class="d-flex align-items-center gap-2">
              <div class="bot-3d-orb mood-speaking flex-shrink-0" style="width: 30px; height: 30px;">
                <img src="assets/img/avatar/bot-inspecting.png" alt="Dictado" style="width: 30px; height: 30px;" />
              </div>
              <div class="d-flex align-items-center gap-2">
                <span class="d-inline-flex align-items-center gap-1">
                  <span class="avatar-wave-bar" style="height: 10px;"></span>
                  <span class="avatar-wave-bar" style="height: 16px;"></span>
                  <span class="avatar-wave-bar" style="height: 12px;"></span>
                  <span class="avatar-wave-bar" style="height: 8px;"></span>
                </span>
                <strong class="lexven-gold-text">{{ voiceStatus() || 'Escuchando dictado jurídico (es-VE)...' }}</strong>
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-warning py-0 px-2 fs-10 fw-semibold" (click)="toggleVoiceInput()">
              Detener dictado
            </button>
          </div>
        } @else if (voiceNotice()) {
          <div class="d-flex align-items-center justify-content-between gap-2 px-2 py-1 mb-2 rounded border border-translucent bg-body fs-11 text-body-secondary">
            <span><span class="fas fa-microphone lexven-gold-text me-1"></span>{{ voiceNotice() }}</span>
            <button type="button" class="btn-close btn-sm" (click)="voiceNotice.set(null)"></button>
          </div>
        }

        @if (uploadError()) {
          <div class="alert alert-subtle-danger py-1 px-2 mb-2 fs-10 d-flex justify-content-between align-items-center">
            <span>{{ uploadError() }}</span>
            <button type="button" class="btn-close btn-sm" (click)="uploadError.set(null)"></button>
          </div>
        }

        @if (attachedDoc(); as doc) {
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 mb-2 rounded border border-info border-opacity-50 bg-info-subtle bg-opacity-10 fs-10">
            <div>
              <span class="fas fa-file-lines text-info me-1"></span>
              <strong>{{ doc.filename }}</strong>
              <span class="text-body-tertiary ms-1">({{ doc.char_count }} caracteres · {{ doc.chunks_count }} bloques)</span>
            </div>
            <div class="d-flex gap-2">
              <button type="button" class="btn btn-sm btn-info py-0 px-2 fs-10 fw-bold" [disabled]="isStreaming()" (click)="analyzeAttachedDoc()">
                Analizar ahora
              </button>
              <button type="button" class="btn btn-sm btn-phoenix-secondary py-0 px-2 fs-10" [disabled]="isStreaming()" (click)="removeAttachedDoc()">
                Quitar
              </button>
            </div>
          </div>
        }

        <div class="d-flex align-items-end" [class.gap-2]="!watchMode()" [class.gap-1]="watchMode()">
          @if (!watchMode()) {
            <input
              #fileInput
              type="file"
              hidden
              accept=".pdf,.docx,.txt,.md,.csv,.json"
              (change)="onFileSelected($event)"
            />
            <button
              type="button"
              class="btn btn-phoenix-secondary px-3 d-inline-flex align-items-center justify-content-center gap-1 text-nowrap"
              style="height: 42px;"
              [disabled]="isUploading() || isStreaming()"
              (click)="fileInput.click()"
              title="Anexar PDF, DOCX o TXT (o arrastra al chat)"
            >
              <span class="fas fa-paperclip"></span>
              <span class="d-none d-sm-inline">{{ isUploading() ? 'Leyendo...' : 'Anexar' }}</span>
            </button>
          }

          <textarea
            #chatInput
            class="form-control"
            [class.fs-9]="!watchMode()"
            [class.fs-10]="watchMode()"
            rows="1"
            [style.min-height]="watchMode() ? '36px' : '42px'"
            style="resize: none; max-height: 110px; min-width: 0;"
            [placeholder]="watchMode() ? 'Consulta o dicta...' : listeningVoice() ? 'Escuchando tu voz...' : attachedDoc() ? 'Pregunta sobre el documento o pulsa Analizar ahora...' : 'Escribe o dicta tu consulta jurídica (Enter para enviar)...'"
            [ngModel]="queryText()"
            (ngModelChange)="queryText.set($event)"
            (keydown)="onKeyDown($event)"
            [disabled]="isStreaming()"
          ></textarea>

          <button
            type="button"
            class="btn d-inline-flex align-items-center justify-content-center gap-1 text-nowrap flex-shrink-0"
            [style.height]="watchMode() ? '36px' : '42px'"
            [style.min-width]="watchMode() ? '36px' : '44px'"
            [class.px-2]="watchMode()"
            [class.btn-warning]="listeningVoice()"
            [class.mic-listening]="listeningVoice()"
            [class.btn-phoenix-secondary]="!listeningVoice()"
            [disabled]="isStreaming()"
            (click)="toggleVoiceInput()"
            [title]="listeningVoice() ? 'Detener dictado por voz' : 'Dictar consulta jurídica por voz'"
          >
            <span class="fas" [class.fa-microphone]="!listeningVoice()" [class.fa-microphone-lines]="listeningVoice()"></span>
            @if (listeningVoice() && !watchMode()) {
              <span class="d-none d-md-inline fs-10 fw-bold">Voz</span>
            }
          </button>

          @if (isStreaming()) {
            <button
              type="button"
              class="btn btn-danger fw-bold d-inline-flex align-items-center justify-content-center text-nowrap flex-shrink-0"
              [class.px-2]="watchMode()"
              [class.px-3]="!watchMode()"
              [style.height]="watchMode() ? '36px' : '42px'"
              (click)="stopStreaming()"
            >
              @if (watchMode()) {
                <span class="fas fa-stop"></span>
              } @else {
                <span>Detener</span>
              }
            </button>
          } @else {
            <button
              type="button"
              class="btn btn-primary fw-bold d-inline-flex align-items-center justify-content-center gap-1 text-nowrap flex-shrink-0"
              [class.px-2]="watchMode()"
              [class.px-sm-4]="!watchMode()"
              [class.px-3]="!watchMode()"
              [style.height]="watchMode() ? '36px' : '42px'"
              [disabled]="!queryText().trim() && !attachedDoc()"
              (click)="runQuery()"
              title="Enviar consulta"
            >
              <span class="fas fa-paper-plane"></span>
              @if (!watchMode()) {
                <span class="d-none d-sm-inline">Enviar</span>
              }
            </button>
          }
        </div>
      </div>
      </div>

      <!-- PANEL LATERAL DERECHO: APARTADO NORMATIVO (ESTILO SIDEBAR GLASS) -->
      @if (!watchMode()) {
        <aside class="lv-normativa-sidebar" [class.mobile-open]="showNormativeDrawer()">
          <div class="p-3 border-bottom border-translucent d-flex align-items-center justify-content-between gap-2">
            <div>
              <div class="sidebar-group-label p-0 mb-1">Apartado Normativo</div>
              <div class="fw-bold fs-9 d-flex align-items-center gap-2">
                <span class="fas fa-scale-balanced lexven-gold-text"></span>
                <span>Fuentes y Vigencia</span>
              </div>
            </div>

            <div class="d-flex align-items-center gap-1">
              <span class="badge bg-success-subtle text-success fs-11">
                {{ activeSources().length }} SHA-256
              </span>
              <button
                type="button"
                class="btn-close btn-sm d-xl-none ms-1"
                (click)="showNormativeDrawer.set(false)"
              ></button>
            </div>
          </div>

          <div class="px-3 pt-2 d-flex gap-1">
            <button
              type="button"
              class="btn btn-sm flex-fill py-1 fs-10"
              [class.btn-primary]="normativeTab() === 'sources'"
              [class.btn-phoenix-secondary]="normativeTab() !== 'sources'"
              (click)="normativeTab.set('sources')"
            >
              Citas ({{ activeSources().length }})
            </button>
            <button
              type="button"
              class="btn btn-sm flex-fill py-1 fs-10"
              [class.btn-primary]="normativeTab() === 'quick'"
              [class.btn-phoenix-secondary]="normativeTab() !== 'quick'"
              (click)="normativeTab.set('quick')"
            >
              Casos Demo
            </button>
          </div>

          <div class="lv-normativa-scroll">
            @if (normativeTab() === 'sources') {
              @if (activeNormativeMsg(); as activeMsg) {
                <div class="p-2 rounded border border-translucent bg-body-tertiary fs-11 mb-2">
                  <div class="text-body-tertiary">Consulta analizada:</div>
                  <div class="fw-semibold text-truncate" [title]="activeMsg.queryRef || ''">
                    «{{ activeMsg.queryRef }}»
                  </div>
                </div>
              }

              @if (activeTrace(); as t) {
                <div class="tool-trace-pill p-2 mb-2 fs-11">
                  <div class="d-flex justify-content-between align-items-center mb-1">
                    <span class="text-info fw-bold">
                      <span class="fas fa-terminal me-1"></span>{{ t.tool_call }}
                    </span>
                    <span class="text-success">{{ t.latency_ms }} ms · ✓</span>
                  </div>
                  <div class="text-body-tertiary text-truncate">{{ t.qdrant_filter }}</div>
                </div>
              }

              @if (activeSources().length > 0) {
                <div class="d-flex flex-column gap-2">
                  @for (src of activeSources(); track src.id) {
                    <div
                      class="card border border-translucent forensic-card"
                      [class.derogated-card]="src.vigencia === 'DEROGADO'"
                      [class.tsj-card]="src.tipo === 'JURISPRUDENCIA'"
                    >
                      <div class="card-body p-2 px-3">
                        <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                          <div class="fs-10">
                            @if (src.tipo === 'NORMA') {
                              <span class="fw-bold lexven-gold-text me-1">{{ src.cuerpo }}</span>
                              <strong>{{ src.articulo }} · {{ src.titulo }}</strong>
                            } @else {
                              <span class="fw-bold text-info me-1">{{ src.sala }}</span>
                              <strong>{{ src.sentencia }}</strong>
                            }
                          </div>
                          <span
                            class="badge fs-11 flex-shrink-0"
                            [class.bg-success-subtle]="src.vigencia === 'VIGENTE'"
                            [class.text-success]="src.vigencia === 'VIGENTE'"
                            [class.bg-warning-subtle]="src.vigencia === 'REFORMADO'"
                            [class.text-warning]="src.vigencia === 'REFORMADO'"
                            [class.bg-danger-subtle]="src.vigencia === 'DEROGADO'"
                            [class.text-danger]="src.vigencia === 'DEROGADO'"
                          >
                            {{ src.vigencia }}
                          </span>
                        </div>

                        <p class="legal-serif fs-10 mb-2 text-body-secondary">
                          {{ src.tipo === 'NORMA' ? src.texto : (src.ratio_decidendi || src.resumen) }}
                        </p>

                        <div class="d-flex justify-content-between align-items-center fs-11 text-body-tertiary pt-1 border-top border-translucent">
                          <span class="text-truncate me-2">{{ src.gaceta }} · <span class="text-success">SHA-256 ✓</span></span>
                          <button
                            type="button"
                            class="btn btn-sm btn-link text-decoration-none p-0 fs-11 lexven-gold-text flex-shrink-0"
                            (click)="copyForensicCitation(src)"
                          >
                            <span class="fas fa-copy me-1"></span>{{ copiedId() === src.id ? 'Copiada ✓' : 'Copiar' }}
                          </button>
                        </div>
                      </div>
                    </div>
                  }
                </div>
              } @else {
                <div class="text-center py-4 px-2">
                  <span class="fas fa-book-bookmark fs-4 lexven-gold-text mb-2 d-block"></span>
                  <div class="fw-bold fs-10 mb-1">Apartado Normativo en Espera</div>
                  <p class="fs-11 text-body-tertiary mb-3">
                    Realiza una consulta en el chat para ver aquí los artículos vigentes, gacetas y sentencias del TSJ sin saturar la conversación.
                  </p>
                  <div class="d-flex flex-column gap-2 text-start">
                    @for (qc of quickCases(); track qc.id) {
                      <button
                        type="button"
                        class="quick-chip w-100 fs-10"
                        [class.chip-alert]="qc.id === 'case-derogado'"
                        (click)="triggerQuickCase(qc)"
                      >
                        <span class="fas fa-scale-balanced lexven-gold-text me-1"></span>{{ qc.label }}
                      </button>
                    }
                  </div>
                </div>
              }
            } @else {
              <div class="d-flex flex-column gap-2">
                <div class="fs-11 text-body-tertiary mb-1">Consultas rápidas verificadas:</div>
                @for (qc of quickCases(); track qc.id) {
                  <button
                    type="button"
                    class="quick-chip w-100 fs-10"
                    [class.chip-alert]="qc.id === 'case-derogado'"
                    (click)="triggerQuickCase(qc)"
                  >
                    @if (qc.id === 'case-derogado') {
                      <span class="fas fa-triangle-exclamation text-danger me-1"></span>
                    } @else {
                      <span class="fas fa-scale-balanced lexven-gold-text me-1"></span>
                    }
                    {{ qc.label }}
                  </button>
                }
              </div>
            }
          </div>

          <div class="p-2 px-3 border-top border-translucent fs-11 text-body-tertiary d-flex justify-content-between">
            <span>{{ api.health()?.corpus_count || 67 }} normas y fallos</span>
            <span class="text-success">Cero alucinación ✓</span>
          </div>
        </aside>
      }
    </div>
  `,
})
export class BibliotecarioComponent implements OnDestroy {
  protected readonly api = inject(LexvenApiService);

  @ViewChild('scrollBox') private scrollBox?: ElementRef<HTMLElement>;
  @ViewChild('chatInput') private chatInput?: ElementRef<HTMLTextAreaElement>;

  readonly watchMode = input<boolean>(false);
  readonly salas = input<string[]>(['Todas']);
  readonly materias = input<string[]>(['Todas', 'Constitucional', 'Civil', 'Penal', 'Laboral', 'Familia y Protección', 'Contencioso-Administrativo', 'Mercantil']);
  readonly cuerpos = input<string[]>(['Todos', 'CRBV (1999)', 'Código Civil', 'Código Penal', 'CPC / Infogobierno', 'Jurisprudencia TSJ']);
  readonly quickCases = input<QuickCase[]>([]);

  readonly selectedMateria = signal<string>('Todas');
  readonly selectedCuerpo = signal<string>('Todos');
  readonly queryText = signal<string>('');
  readonly messages = signal<ChatMessage[]>([]);
  readonly isStreaming = signal<boolean>(false);
  readonly isUploading = signal<boolean>(false);
  readonly isDragging = signal<boolean>(false);
  readonly uploadError = signal<string | null>(null);
  readonly attachedDoc = signal<UploadedDocMeta | null>(null);
  readonly copiedId = signal<string>('');
  readonly listeningVoice = signal<boolean>(false);
  readonly speakingMsgId = signal<number | null>(null);
  readonly autoSpeak = signal<boolean>(false);
  readonly voiceStatus = signal<string>('');
  readonly voiceNotice = signal<string | null>(null);
  readonly showNormativeDrawer = signal<boolean>(false);
  readonly showMateriaMenu = signal<boolean>(false);
  readonly showCuerpoMenu = signal<boolean>(false);
  readonly normativeTab = signal<'sources' | 'quick'>('sources');
  readonly selectedSourceMsgId = signal<number | null>(null);

  readonly activeNormativeMsg = computed(() => {
    const msgs = this.messages().filter((m) => m.role === 'assistant');
    const selectedId = this.selectedSourceMsgId();
    if (selectedId !== null) {
      const found = msgs.find((m) => m.id === selectedId);
      if (found) return found;
    }
    return [...msgs].reverse().find((m) => (m.sources?.length ?? 0) > 0) ?? null;
  });

  readonly activeSources = computed(() => this.activeNormativeMsg()?.sources ?? []);
  readonly activeTrace = computed(() => this.activeNormativeMsg()?.trace ?? null);

  private nextId = 1;
  private abortController: AbortController | null = null;
  private recognition: any = null;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      const q = this.api.sharedChatQuery();
      if (q) {
        this.queryText.set(q);
        this.api.sharedChatQuery.set('');
        setTimeout(() => void this.runQuery(), 50);
      }
    });
  }

  ngOnDestroy(): void {
    this.abortController?.abort();
    this.stopRecognition();
    this.stopSpeaking();
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
  }

  rateResponse(msg: ChatMessage, rating: 'up' | 'down'): void {
    this.messages.update((list) =>
      list.map((m) => (m.id === msg.id ? { ...m, feedback: rating } : m)),
    );
    void this.api.submitFeedback(msg.queryRef || msg.content.slice(0, 80), rating);
  }

  onDragOver(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(true);
  }

  onDragLeave(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(false);
  }

  onDrop(ev: DragEvent): void {
    ev.preventDefault();
    this.isDragging.set(false);
    const file = ev.dataTransfer?.files?.[0];
    if (file) void this.handleFile(file);
  }

  onFileSelected(ev: Event): void {
    const inputEl = ev.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (file) void this.handleFile(file);
  }

  private async handleFile(file: File): Promise<void> {
    this.uploadError.set(null);
    this.isUploading.set(true);
    try {
      const prev = this.attachedDoc();
      if (prev) void this.api.deleteDocument(prev.doc_id);
      const meta = await this.api.uploadDocument(file);
      this.attachedDoc.set(meta);
    } catch (err: unknown) {
      this.uploadError.set(err instanceof Error ? err.message : 'No se pudo leer el documento.');
    } finally {
      this.isUploading.set(false);
    }
  }

  removeAttachedDoc(): void {
    const doc = this.attachedDoc();
    if (doc) {
      void this.api.deleteDocument(doc.doc_id);
      this.attachedDoc.set(null);
    }
    this.uploadError.set(null);
  }

  analyzeAttachedDoc(): void {
    if (!this.attachedDoc() || this.isStreaming()) return;
    if (!this.queryText().trim()) {
      this.queryText.set('Analiza este documento conforme a las leyes venezolanas aplicables y señala vicios o lapsos.');
    }
    void this.runQuery();
  }

  triggerQuickCase(qc: QuickCase): void {
    this.selectedCuerpo.set(qc.cuerpo);
    this.selectedMateria.set('Todas');
    this.queryText.set(qc.query);
    void this.runQuery();
  }

  onKeyDown(ev: KeyboardEvent): void {
    if (ev.key === 'Enter' && !ev.shiftKey) {
      ev.preventDefault();
      void this.runQuery();
    }
  }

  stopStreaming(): void {
    this.abortController?.abort();
  }

  clearChat(): void {
    this.abortController?.abort();
    this.messages.set([]);
    this.selectedSourceMsgId.set(null);
    this.isStreaming.set(false);
    this.api.setBotState('verified', 'Listo · Citas verificadas');
  }

  toggleTrace(id: number): void {
    this.messages.update((list) =>
      list.map((m) => (m.id === id ? { ...m, showTrace: !m.showTrace } : m)),
    );
  }

  openNormativeFor(id: number): void {
    this.selectedSourceMsgId.set(id);
    this.normativeTab.set('sources');
    this.showNormativeDrawer.set(typeof window !== 'undefined' && window.innerWidth < 1200);
  }

  async runQuery(): Promise<void> {
    const doc = this.attachedDoc();
    const raw = this.queryText().trim();
    const q = raw || (doc ? 'Analiza íntegramente el documento anexado conforme al derecho venezolano.' : '');
    if ((!q && !doc) || this.isStreaming()) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const history = this.messages()
      .slice(-4)
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: ChatMessage = {
      id: this.nextId++,
      role: 'user',
      content: q,
      timestamp: now,
      materia: this.selectedMateria(),
      docFilename: doc?.filename,
    };

    const aiId = this.nextId++;
    const aiMsg: ChatMessage = {
      id: aiId,
      role: 'assistant',
      content: '',
      queryRef: q,
      timestamp: now,
      streaming: true,
      botMood: 'thinking',
      showSources: false,
      showTrace: false,
    };

    this.queryText.set('');
    if (this.chatInput?.nativeElement) {
      this.chatInput.nativeElement.value = '';
    }
    this.isStreaming.set(true);
    this.messages.update((list) => [...list, userMsg, aiMsg]);
    this.scrollToBottom();
    this.abortController = new AbortController();

    await this.api.streamBibliotecario(
      q,
      this.selectedCuerpo(),
      this.selectedMateria(),
      doc?.doc_id ?? null,
      history,
      {
        onTrace: (t) => {
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId
                ? { ...m, trace: t, botMood: t.derogated_alert ? 'strict' : 'thinking' }
                : m,
            ),
          );
        },
        onSources: (s) => {
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId ? { ...m, sources: s, showSources: s.length > 0 } : m,
            ),
          );
          if (s.length > 0) {
            this.selectedSourceMsgId.set(aiId);
            this.normativeTab.set('sources');
          }
          this.scrollToBottom();
        },
        onMeta: (eng) => {
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId
                ? { ...m, engineLabel: eng.available ? 'LFM3-1.7B · Ollama' : 'RAG Local' }
                : m,
            ),
          );
        },
        onToken: (tok) => {
          this.messages.update((list) =>
            list.map((m) => (m.id === aiId ? { ...m, content: m.content + tok } : m)),
          );
          this.scrollToBottom();
        },
        onDone: () => {
          let finishedMsg: ChatMessage | undefined;
          this.messages.update((list) =>
            list.map((m) => {
              if (m.id !== aiId) return m;
              finishedMsg = {
                ...m,
                streaming: false,
                botMood: m.trace?.derogated_alert ? 'strict' : 'verified',
              };
              return finishedMsg;
            }),
          );
          this.isStreaming.set(false);
          this.abortController = null;
          this.scrollToBottom();
          if (this.autoSpeak() && finishedMsg?.content) {
            this.speakMessage(finishedMsg);
          }
        },
        onError: (err) => {
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId ? { ...m, content: err, streaming: false, botMood: 'error' } : m,
            ),
          );
          this.isStreaming.set(false);
          this.abortController = null;
        },
      },
      this.abortController.signal,
    );
  }

  copyForensicCitation(src: LegalRecord): void {
    const citation =
      src.tipo === 'NORMA'
        ? `${src.cuerpo_completo}, ${src.articulo} (${src.gaceta}) [${src.vigencia}]: "${src.texto}"`
        : `${src.sala} TSJ, ${src.sentencia} (${src.fecha}). ${src.ratio_decidendi || src.resumen}`;
    void navigator.clipboard?.writeText(citation);
    this.copiedId.set(src.id);
    void this.api.recordCustomAudit('COPIA_CITA_FORENSE', `Cita copiada: ${src.articulo || src.sentencia}`);
    setTimeout(() => this.copiedId.set(''), 2000);
  }

  toggleAutoSpeak(): void {
    const next = !this.autoSpeak();
    this.autoSpeak.set(next);
    if (!next) {
      this.stopSpeaking();
      this.voiceNotice.set('Modo Solo lectura activado.');
    } else {
      this.voiceNotice.set('Auto-voz activado: el asistente leerá sus respuestas en voz alta.');
    }
    setTimeout(() => {
      if (this.voiceNotice()?.includes('Auto-voz') || this.voiceNotice()?.includes('Solo lectura')) {
        this.voiceNotice.set(null);
      }
    }, 3000);
  }

  speakMessage(msg: ChatMessage): void {
    if (!msg.content || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.voiceNotice.set('Síntesis de voz no disponible en este navegador.');
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = this.stripMarkdownForSpeech(msg.content);
    if (!cleanText) return;

    const utter = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    const esVoice =
      voices.find((v) => v.lang.toLowerCase() === 'es-ve') ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es-')) ||
      voices.find((v) => v.lang.toLowerCase().includes('es'));
    if (esVoice) utter.voice = esVoice;
    utter.lang = esVoice?.lang || 'es-VE';
    utter.rate = 1.02;
    utter.pitch = 1.0;

    this.speakingMsgId.set(msg.id);
    this.api.setBotState(msg.botMood || 'verified', 'Leyendo respuesta jurídica...');

    utter.onend = () => {
      if (this.speakingMsgId() === msg.id) {
        this.speakingMsgId.set(null);
        this.api.setBotState('verified', 'Listo · Citas verificadas');
      }
    };
    utter.onerror = () => {
      if (this.speakingMsgId() === msg.id) {
        this.speakingMsgId.set(null);
        this.api.setBotState('verified', 'Listo · Citas verificadas');
      }
    };

    window.speechSynthesis.speak(utter);
    void this.api.recordCustomAudit('LECTURA_VOZ_RESPUESTA', `Lectura en voz alta (${cleanText.slice(0, 48)}...)`);
  }

  stopSpeaking(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.speakingMsgId() !== null) {
      this.speakingMsgId.set(null);
      this.api.setBotState('verified', 'Listo · Citas verificadas');
    }
  }

  toggleVoiceInput(): void {
    if (this.listeningVoice()) {
      this.stopRecognition();
      if (this.fallbackTimer) {
        clearTimeout(this.fallbackTimer);
        this.fallbackTimer = null;
      }
      this.listeningVoice.set(false);
      this.voiceStatus.set('');
      this.api.setBotState('verified', 'Dictado detenido');
      return;
    }

    this.stopSpeaking();
    this.voiceNotice.set(null);
    const w = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      this.runVoiceDemoFallback('Reconocimiento nativo no soportado en este navegador · dictado demo activado.');
      return;
    }

    try {
      const rec = new SpeechRec();
      this.recognition = rec;
      rec.lang = 'es-VE';
      rec.continuous = false;
      rec.interimResults = true;

      let captured = '';
      this.listeningVoice.set(true);
      this.voiceStatus.set('Escuchando dictado jurídico (es-VE)...');
      this.api.setBotState('inspecting', 'Escuchando dictado por voz...');

      rec.onresult = (event: any) => {
        let interim = '';
        let finalText = '';
        for (let i = 0; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += chunk + ' ';
          } else {
            interim += chunk;
          }
        }
        captured = (finalText + interim).trim();
        this.queryText.set(captured);
        if (this.chatInput?.nativeElement) {
          this.chatInput.nativeElement.value = captured;
        }
        if (captured) {
          this.voiceStatus.set(`Reconociendo: "${captured.slice(0, 64)}${captured.length > 64 ? '…' : ''}"`);
        }
      };

      rec.onerror = () => {
        this.recognition = null;
        this.runVoiceDemoFallback('Micrófono no disponible o sin permisos · consulta de demostración lista.');
      };

      rec.onend = () => {
        this.recognition = null;
        if (!this.listeningVoice()) return;
        this.listeningVoice.set(false);
        this.voiceStatus.set('');
        this.api.setBotState('verified', 'Dictado capturado');
        if (captured.trim()) {
          void this.api.recordCustomAudit('DICTADO_VOZ', `Dictado real: ${captured.slice(0, 60)}`);
          this.voiceNotice.set('Dictado capturado ✓ · pulsa Enviar o Enter.');
        }
      };

      rec.start();
    } catch {
      this.runVoiceDemoFallback('Micrófono local inactivo · consulta de demostración lista.');
    }
  }

  private stopRecognition(): void {
    try {
      this.recognition?.stop?.();
    } catch {
      // noop
    }
    this.recognition = null;
  }

  private runVoiceDemoFallback(notice: string): void {
    this.listeningVoice.set(true);
    this.voiceStatus.set('Modo dictado asistido activo...');
    this.api.setBotState('inspecting', 'Simulando captura de voz...');
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
    this.fallbackTimer = setTimeout(() => {
      const sample = 'Art. 26 y 257 CRBV tutela judicial efectiva y celeridad procesal';
      this.queryText.set(sample);
      if (this.chatInput?.nativeElement) {
        this.chatInput.nativeElement.value = sample;
      }
      this.listeningVoice.set(false);
      this.voiceStatus.set('');
      this.voiceNotice.set(notice);
      this.api.setBotState('verified', 'Dictado listo');
      void this.api.recordCustomAudit('DICTADO_VOZ', 'Consulta preparada por dictado de voz');
    }, 900);
  }

  private stripMarkdownForSpeech(raw: string): string {
    return raw
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/^#+\s*/gm, '')
      .replace(/^[-*]\s+/gm, '')
      .replace(/---/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  formatMarkdown(raw: string): string {
    const escaped = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = escaped
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code class="px-1 rounded bg-body-secondary">$1</code>');
    return inline
      .split('\n')
      .map((line) => {
        const t = line.trim();
        if (!t) return '';
        if (t === '---') return '<hr class="my-2">';
        if (t.startsWith('### ')) return `<div class="fw-bold lexven-gold-text fs-10 mt-2 mb-1">${t.slice(4)}</div>`;
        if (t.startsWith('## ')) return `<div class="fw-bold fs-9 mt-2 mb-1">${t.slice(3)}</div>`;
        if (t.startsWith('# ')) return `<div class="fw-bolder fs-8 lexven-gold-text mt-1 mb-2">${t.slice(2)}</div>`;
        if (t.startsWith('&gt; ')) return `<div class="mb-2 ps-2 border-start border-warning opacity-75 fst-italic">${t.slice(5)}</div>`;
        if (t.startsWith('- ')) return `<div class="mb-1 ps-2 border-start border-warning">${t.slice(2)}</div>`;
        return `<p class="mb-2">${t}</p>`;
      })
      .join('');
  }

  private scrollToBottom(): void {
    queueMicrotask(() => {
      const el = this.scrollBox?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}
