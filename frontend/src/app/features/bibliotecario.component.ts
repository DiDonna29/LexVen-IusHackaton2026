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

      <!-- PANEL CENTRAL DE CHAT LEX AI -->
      <div
        class="wa-chat-shell bg-body-emphasis shadow-sm"
        [class.watch-mode]="watchMode()"
        [class.drag-over]="isDragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
        (drop)="onDrop($event)"
      >
      <!-- Cabecera sobria del Chat Jurídico -->
      <div class="px-2 px-sm-3 py-2 border-bottom border-translucent bg-body-tertiary d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div class="d-flex align-items-center gap-2">
          <span class="fas fa-scale-balanced text-primary"></span>
          <div>
            <div class="d-flex align-items-center gap-2">
              <span class="fw-bold lh-1" [class.fs-9]="!watchMode()" [class.fs-10]="watchMode()">
                {{ watchMode() ? 'LEX AI' : 'Consulta Jurídica · LEX AI' }}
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
                      ? 'Leyendo respuesta en voz alta...'
                      : (api.health()?.corpus_count || 67) + ' fuentes normativas indexadas'
                }}
              </small>
            }
          </div>
        </div>

        <div class="d-flex flex-wrap align-items-center gap-1 gap-sm-2">
          <button
            type="button"
            class="btn btn-sm py-1 px-2 fs-10 d-inline-flex align-items-center gap-1"
            [class.btn-primary]="autoSpeak()"
            [class.btn-phoenix-secondary]="!autoSpeak()"
            (click)="toggleAutoSpeak()"
            title="Activar o desactivar lectura en voz alta de las respuestas"
          >
            <span class="fas" [class.fa-volume-high]="autoSpeak()" [class.fa-volume-xmark]="!autoSpeak()"></span>
            @if (!watchMode()) {
              <span>{{ autoSpeak() ? 'Voz automática' : 'Solo lectura' }}</span>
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
                (click)="showMateriaMenu.set(!showMateriaMenu())"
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
          }

          @if (messages().length > 0) {
            <button type="button" class="btn btn-sm btn-phoenix-secondary py-1 px-2 fs-10" (click)="clearChat()" title="Nueva consulta">
              <span class="fas fa-rotate-left"></span>
              @if (!watchMode()) {
                <span class="ms-1">Nueva consulta</span>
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
              title="Abrir Fuentes y Vigencia"
            >
              <span class="fas fa-scale-balanced text-primary"></span>
              <span>Fuentes ({{ activeSources().length }})</span>
            </button>
          }
        </div>
      </div>

      <!-- Área de Mensajes -->
      <div
        class="wa-feed"
        #scrollBox
      >
        @if (messages().length === 0) {
          <div class="m-auto w-100 d-flex justify-content-center px-2 py-2">
            @if (!watchMode()) {
              <div class="lv-chat-welcome-shell">
                <div
                  class="lv-chat-welcome-block"
                  (mousemove)="onStagePointerMove($event)"
                  (mouseleave)="onStagePointerLeave()"
                >
                  @if (!api.botFloating()) {
                    <div class="d-flex flex-column align-items-center justify-content-center">
                      <div
                        class="lx-bot-figure-wrap"
                        [class]="'pose-' + api.assistantPose()"
                        [class.is-bouncing]="botBouncing()"
                        [style.transform]="'rotateX(' + botTiltX() + 'deg) rotateY(' + botTiltY() + 'deg)'"
                        (mouseenter)="botHovered.set(true)"
                        (mouseleave)="botHovered.set(false)"
                        (click)="interactWithBot()"
                        title="Haz clic para interactuar con LEX AI"
                      >
                        <div class="lx-bot-aura-soft"></div>
                        <div class="lx-bot-stage-ring"></div>
                        <div class="lx-bot-wave-ring"></div>
                        <div class="lx-bot-wave-ring w2"></div>
                        <div class="lx-bot-float-body">
                          <img
                            class="lx-bot-figure-img"
                            [src]="api.assistantSpriteUrl()"
                            alt="Asistente LEX AI"
                          />
                          <span class="lx-bot-visor-blink"></span>
                          <span class="lx-bot-scan-beam"></span>
                        </div>
                      </div>
                      <div class="lx-bot-ground-shadow"></div>
                    </div>
                  }

                  <div class="d-flex flex-column gap-2" style="min-width: 0;">
                    <div class="d-flex align-items-center justify-content-between gap-2 pb-2 border-bottom border-translucent">
                      <span class="sidebar-group-label p-0 m-0">Asistente Jurídico · LEX AI</span>
                      <span
                        class="lx-bot-state-badge"
                        [class.tone-warning]="api.assistantPose() === 'warning'"
                        [class.tone-active]="api.assistantPose() === 'thinking' || api.assistantPose() === 'searching' || api.assistantPose() === 'talking'"
                      >
                        @if (listeningVoice() || isTypingInput() || isStreaming()) {
                          <span class="d-inline-flex align-items-center gap-1">
                            <span class="avatar-wave-bar" style="height: 8px;"></span>
                            <span class="avatar-wave-bar" style="height: 12px;"></span>
                            <span class="avatar-wave-bar" style="height: 7px;"></span>
                          </span>
                        }
                        <span>{{ api.assistantStateLabel() }}</span>
                      </span>
                    </div>

                    <h3 class="fw-bold mb-1">
                      {{ isTypingInput() ? 'Leyendo su planteamiento...' : listeningVoice() ? 'Escuchando dictado por voz...' : botGreetingTitle() }}
                    </h3>
                    <p class="fs-9 text-body-secondary mb-2" style="line-height: 1.6;">
                      {{
                        listeningVoice()
                          ? (voiceStatus() || 'Dicte su consulta con claridad y presione Detener dictado al finalizar.')
                          : botGreetingSubtitle()
                      }}
                    </p>

                    <div class="d-flex flex-wrap gap-2 mt-1">
                      <button
                        type="button"
                        class="btn btn-sm vx-cta-primary px-3 py-2 fw-semibold"
                        (click)="focusChatInput()"
                      >
                        <span class="fas fa-keyboard me-2"></span>Escribir consulta
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-phoenix-secondary px-3 py-2 fw-semibold"
                        [class.mic-listening]="listeningVoice()"
                        (click)="toggleVoiceInput()"
                      >
                        <span class="fas me-2" [class.fa-microphone]="!listeningVoice()" [class.fa-stop]="listeningVoice()"></span>
                        {{ listeningVoice() ? 'Detener dictado' : 'Dictar por voz' }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm btn-phoenix-secondary px-3 py-2 fw-semibold"
                        (click)="toggleAutoSpeak()"
                      >
                        <span class="fas me-2" [class.fa-volume-high]="autoSpeak()" [class.fa-volume-xmark]="!autoSpeak()"></span>
                        {{ autoSpeak() ? 'Voz automática: SÍ' : 'Activar voz automática' }}
                      </button>
                    </div>
                  </div>
                </div>

                <!-- Capacidades operativas (ocupa el espacio inferior de forma útil y equilibrada) -->
                <div class="lv-welcome-capabilities">
                  <div class="lv-capability-card">
                    <div class="d-flex align-items-center gap-2 mb-1">
                      <span class="fas fa-file-lines text-primary"></span>
                      <strong class="fs-10">Revisión de Escritos</strong>
                    </div>
                    <p class="fs-11 text-body-tertiary mb-0">
                      Arrastre o anexe archivos PDF, Word o TXT directamente al chat para analizarlos con normativa vigente.
                    </p>
                  </div>

                  <div class="lv-capability-card">
                    <div class="d-flex align-items-center gap-2 mb-1">
                      <span class="fas fa-microphone-lines text-primary"></span>
                      <strong class="fs-10">Dictado y Lectura (es-VE)</strong>
                    </div>
                    <p class="fs-11 text-body-tertiary mb-0">
                      Dicte consultas por micrófono con transcripción local o escuche en voz alta cada respuesta fundamentada.
                    </p>
                  </div>

                  <div class="lv-capability-card">
                    <div class="d-flex align-items-center gap-2 mb-1">
                      <span class="fas fa-scale-balanced text-primary"></span>
                      <strong class="fs-10">Control de Vigencia y Lapsos</strong>
                    </div>
                    <p class="fs-11 text-body-tertiary mb-0">
                      Las fuentes citadas y alertas de artículos derogados aparecen automáticamente en el Apartado Normativo.
                    </p>
                  </div>
                </div>
              </div>
            } @else {
              <div class="fw-bold fs-10 mb-1 text-center">LEX AI · Smartwatch</div>
              <div class="fs-11 text-body-tertiary mb-2 text-center">Pulsa micrófono para consultar</div>
            }
          </div>
        }

        @for (msg of messages(); track msg.id) {
          @if (msg.role === 'user') {
            <div class="wa-row user">
              <div class="wa-meta-row">
                <span>Consulta</span>
                @if (msg.materia && msg.materia !== 'Todas') {
                  <span class="badge bg-primary-subtle text-primary fs-11">{{ msg.materia }}</span>
                }
                <span>· {{ msg.timestamp }}</span>
              </div>

              @if (msg.docFilename) {
                <div class="badge bg-primary-subtle text-primary mb-1 fs-10">
                  <span class="fas fa-paperclip me-1"></span>{{ msg.docFilename }}
                </div>
              }

              <div class="wa-bubble-user">
                <div>{{ msg.content }}</div>
              </div>
            </div>
          } @else {
            <div class="wa-row assistant">
              <div class="wa-meta-row">
                <strong class="text-body">LEX AI</strong>
                @if (msg.engineLabel) {
                  <span>· {{ msg.engineLabel }}</span>
                }
                <span>· {{ msg.timestamp }}</span>
              </div>

              <div class="wa-bubble-ai w-100">
                @if (msg.streaming) {
                  <div class="d-flex align-items-center justify-content-between gap-2 pb-2 mb-2 border-bottom border-translucent fs-11 text-primary">
                    <div class="d-flex align-items-center gap-2">
                      <span class="d-inline-flex align-items-center gap-1">
                        <span class="avatar-wave-bar" style="height: 8px;"></span>
                        <span class="avatar-wave-bar" style="height: 13px;"></span>
                        <span class="avatar-wave-bar" style="height: 9px;"></span>
                      </span>
                      <span class="fw-semibold">{{ api.assistantStateLabel() }} · {{ liveBotStatusText() }}</span>
                    </div>
                  </div>
                }

                @if (msg.trace?.derogated_alert) {
                  <div class="p-2 px-3 mb-3 rounded border border-warning border-opacity-50 bg-warning-subtle bg-opacity-10 fs-10">
                    <span class="fas fa-triangle-exclamation text-warning me-2"></span>
                    <strong>Alerta normativa:</strong> Se detectaron artículos derogados o reformados ({{ msg.trace?.derogated_articles?.join(', ') }}).
                  </div>
                }

                <div
                  class="fs-9"
                  [class.typing-cursor]="msg.streaming"
                  [innerHTML]="formatMarkdown(msg.content || (msg.streaming ? 'Consultando normativa oficial y jurisprudencia local...' : ''))"
                ></div>

                @if (!msg.streaming && msg.content) {
                  <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-2 border-top border-translucent">
                    <div class="d-flex flex-wrap align-items-center gap-2">
                      <button
                        type="button"
                        class="btn btn-sm py-1 px-2 fs-10 d-inline-flex align-items-center gap-1"
                        [class.btn-primary]="speakingMsgId() === msg.id"
                        [class.btn-phoenix-secondary]="speakingMsgId() !== msg.id"
                        (click)="speakingMsgId() === msg.id ? stopSpeaking() : speakMessage(msg)"
                        [title]="speakingMsgId() === msg.id ? 'Detener lectura en voz alta' : 'Escuchar respuesta'"
                      >
                        <span
                          class="fas"
                          [class.fa-stop]="speakingMsgId() === msg.id"
                          [class.fa-volume-high]="speakingMsgId() !== msg.id"
                        ></span>
                        <span>{{ speakingMsgId() === msg.id ? 'Detener voz' : 'Escuchar' }}</span>
                      </button>

                      @if (msg.sources && msg.sources.length > 0) {
                        <button
                          type="button"
                          class="btn btn-sm py-1 px-2 fs-10"
                          [class.btn-primary]="activeNormativeMsg()?.id === msg.id"
                          [class.btn-phoenix-secondary]="activeNormativeMsg()?.id !== msg.id"
                          (click)="openNormativeFor(msg.id)"
                        >
                          <span class="fas fa-book-open me-1"></span>
                          Fuentes citadas ({{ msg.sources.length }})
                        </button>
                      }
                    </div>

                    <div class="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        class="btn btn-sm py-0 px-2 fs-11"
                        [class.btn-primary]="msg.feedback === 'up'"
                        [class.btn-phoenix-secondary]="msg.feedback !== 'up'"
                        (click)="rateResponse(msg, 'up')"
                        title="Respuesta precisa"
                      >
                        <span class="fas fa-thumbs-up"></span>
                      </button>
                      <button
                        type="button"
                        class="btn btn-sm py-0 px-2 fs-11"
                        [class.btn-warning]="msg.feedback === 'down'"
                        [class.btn-phoenix-secondary]="msg.feedback !== 'down'"
                        (click)="rateResponse(msg, 'down')"
                        title="Reportar imprecisión"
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

      <!-- Barra Inferior de Composición limpia -->
      <div class="p-2 px-3 border-top border-translucent bg-body-tertiary">
        @if (listeningVoice()) {
          <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 p-2 mb-2 rounded border border-warning border-opacity-50 bg-warning-subtle bg-opacity-10 fs-10">
            <div class="d-flex align-items-center gap-2">
              <span class="fas fa-microphone-lines text-warning"></span>
              <strong>{{ voiceStatus() || 'Escuchando dictado jurídico (es-VE)...' }}</strong>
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
            (ngModelChange)="onComposerInput($event)"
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

      <!-- COLUMNA DERECHA: APARTADO NORMATIVO (FUENTES, VIGENCIA Y RETROALIMENTACIÓN) -->
      @if (!watchMode()) {
        <aside class="lv-normativa-sidebar" [class.mobile-open]="showNormativeDrawer()">
          <div class="p-3 border-bottom border-translucent d-flex align-items-center justify-content-between gap-2">
            <div>
              <div class="sidebar-group-label p-0 mb-1">Apartado Normativo</div>
              <div class="fw-bold fs-9 d-flex align-items-center gap-2">
                <span class="fas fa-scale-balanced text-primary"></span>
                <span>Fuentes y Vigencia</span>
              </div>
            </div>

            <div class="d-flex align-items-center gap-1">
              <button
                type="button"
                class="btn btn-sm py-1 px-2 fs-11"
                [class.btn-primary]="showAddNorm()"
                [class.btn-phoenix-secondary]="!showAddNorm()"
                (click)="showAddNorm.set(!showAddNorm())"
                title="Incorporar nueva normativa o documento al corpus de la IA local"
              >
                <span class="fas" [class.fa-plus]="!showAddNorm()" [class.fa-chevron-up]="showAddNorm()"></span>
                <span class="ms-1">Añadir norma</span>
              </button>
              <button
                type="button"
                class="btn-close btn-sm d-xl-none ms-1"
                (click)="showNormativeDrawer.set(false)"
              ></button>
            </div>
          </div>

          <div class="lv-normativa-scroll">
            <!-- FORMULARIO PARA INCORPORAR NUEVA NORMATIVA A LA IA LOCAL -->
            @if (showAddNorm()) {
              <div class="p-2 px-3 mb-3 rounded border border-translucent bg-body-tertiary">
                <div class="d-flex justify-content-between align-items-center mb-2">
                  <strong class="fs-10 text-body">Alimentar Corpus Normativo Local</strong>
                  <span class="vx-mono fs-11 text-body-tertiary">BM25 + LFM3</span>
                </div>

                @if (normNotice()) {
                  <div class="p-2 mb-2 rounded border border-primary border-opacity-50 bg-primary-subtle bg-opacity-10 fs-11">
                    {{ normNotice() }}
                  </div>
                }

                <div class="mb-2">
                  <input #normFileInput type="file" hidden accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg,.webp" (change)="onNormFileSelected($event)" />
                  <button
                    type="button"
                    class="btn btn-sm btn-phoenix-secondary w-100 fs-11"
                    [disabled]="addingNorm()"
                    (click)="normFileInput.click()"
                  >
                    <span class="fas fa-file-arrow-up me-1 text-primary"></span>
                    {{ addingNorm() ? 'Indexando documento...' : 'Subir Ley, Gaceta o Sentencia (PDF / Word / TXT)' }}
                  </button>
                </div>

                <div class="row g-2 mb-2">
                  <div class="col-7">
                    <input
                      type="text"
                      class="form-control form-control-sm fs-11"
                      placeholder="Cuerpo (ej. LOTTT, LOPNNA)"
                      [ngModel]="normCuerpo()"
                      (ngModelChange)="normCuerpo.set($event)"
                    />
                  </div>
                  <div class="col-5">
                    <select
                      class="form-select form-select-sm fs-11"
                      [ngModel]="normVigencia()"
                      (ngModelChange)="normVigencia.set($event)"
                    >
                      <option value="VIGENTE">VIGENTE</option>
                      <option value="REFORMADO">REFORMADO</option>
                      <option value="DEROGADO">DEROGADO</option>
                    </select>
                  </div>
                </div>

                <div class="row g-2 mb-2">
                  <div class="col-5">
                    <input
                      type="text"
                      class="form-control form-control-sm fs-11"
                      placeholder="Art. / N°"
                      [ngModel]="normArticulo()"
                      (ngModelChange)="normArticulo.set($event)"
                    />
                  </div>
                  <div class="col-7">
                    <input
                      type="text"
                      class="form-control form-control-sm fs-11"
                      placeholder="Título / Materia"
                      [ngModel]="normTitulo()"
                      (ngModelChange)="normTitulo.set($event)"
                    />
                  </div>
                </div>

                <textarea
                  class="form-control form-control-sm fs-11 mb-2"
                  rows="3"
                  placeholder="Pegue el artículo, decreto o criterio vinculante..."
                  [ngModel]="normTexto()"
                  (ngModelChange)="normTexto.set($event)"
                ></textarea>

                <button
                  type="button"
                  class="btn btn-sm vx-cta-primary w-100 fs-11 fw-semibold"
                  [disabled]="addingNorm() || !normTexto().trim()"
                  (click)="submitCustomNorm()"
                >
                  {{ addingNorm() ? 'Indexando en IA local...' : 'Guardar en Base Normativa' }}
                </button>
              </div>
            }

            @if (activeNormativeMsg(); as activeMsg) {
              <div class="pb-2 mb-2 border-bottom border-translucent fs-11">
                <div class="text-body-tertiary">Consulta analizada:</div>
                <div class="fw-semibold text-truncate" [title]="activeMsg.queryRef || ''">
                  «{{ activeMsg.queryRef }}»
                </div>
              </div>
            }

            @if (activeSources().length > 0) {
              <div class="d-flex flex-column">
                @for (src of activeSources(); track src.id) {
                  <div class="lv-doc-row flex-column align-items-stretch">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-1">
                      <div class="fs-10">
                        @if (src.tipo === 'NORMA') {
                          <span class="fw-bold text-primary me-1">{{ src.cuerpo }}</span>
                          <strong>{{ src.articulo }} · {{ src.titulo }}</strong>
                        } @else {
                          <span class="fw-bold text-primary me-1">{{ src.sala }}</span>
                          <strong>{{ src.sentencia }}</strong>
                        }
                      </div>
                      <span
                        class="badge fs-11 flex-shrink-0"
                        [class.bg-success-subtle]="src.vigencia === 'VIGENTE'"
                        [class.text-success]="src.vigencia === 'VIGENTE'"
                        [class.bg-warning-subtle]="src.vigencia === 'REFORMADO' || src.vigencia === 'DEROGADO'"
                        [class.text-warning]="src.vigencia === 'REFORMADO' || src.vigencia === 'DEROGADO'"
                      >
                        {{ src.vigencia }}
                      </span>
                    </div>

                    <p class="legal-serif fs-10 mb-2 text-body-secondary">
                      {{ src.tipo === 'NORMA' ? src.texto : (src.ratio_decidendi || src.resumen) }}
                    </p>

                    <div class="d-flex justify-content-between align-items-center fs-11 text-body-tertiary">
                      <span class="text-truncate me-2">{{ src.gaceta }}</span>
                      <button
                        type="button"
                        class="btn btn-sm btn-link text-decoration-none p-0 fs-11 text-primary flex-shrink-0"
                        (click)="copyForensicCitation(src)"
                      >
                        {{ copiedId() === src.id ? 'Copiada' : 'Copiar cita' }}
                      </button>
                    </div>
                  </div>
                }
              </div>
            } @else {
              <div class="py-3 border-bottom border-translucent mb-2">
                <div class="fw-semibold fs-10 mb-1">Fuentes y Vigencia Normativa</div>
                <p class="fs-11 text-body-tertiary mb-0">
                  Realice una consulta o seleccione una referencia del listado para verificar artículos vigentes, sentencias o alertas de derogación.
                </p>
              </div>
            }

            <div class="mt-2 pt-1">
              <div class="sidebar-group-label p-0 mb-2">Normas y Consultas de Referencia</div>
              <div class="d-flex flex-column">
                @for (qc of quickCases(); track qc.id) {
                  <button
                    type="button"
                    class="lv-doc-row"
                    (click)="triggerQuickCase(qc)"
                  >
                    <div class="fs-10 pe-2">
                      <div class="fw-medium">{{ qc.label }}</div>
                      <div class="vx-mono fs-11 text-body-tertiary">{{ qc.cuerpo }}</div>
                    </div>
                    <span
                      class="badge fs-11 flex-shrink-0"
                      [class.bg-warning-subtle]="qc.id === 'case-derogado'"
                      [class.text-warning]="qc.id === 'case-derogado'"
                      [class.bg-secondary-subtle]="qc.id !== 'case-derogado'"
                      [class.text-body-secondary]="qc.id !== 'case-derogado'"
                    >
                      {{ qc.id === 'case-derogado' ? 'ALERTA' : 'CONSULTAR' }}
                    </span>
                  </button>
                }
                <button
                  type="button"
                  class="lv-doc-row"
                  (click)="queryText.set('¿Cuál es el lapso de contestación de la demanda en el CPC?'); runQuery()"
                >
                  <div class="fs-10 pe-2">
                    <div class="fw-medium">Cómputo de lapso procesal (caso excepcional)</div>
                    <div class="vx-mono fs-11 text-body-tertiary">CPC</div>
                  </div>
                  <span class="badge bg-secondary-subtle text-body-secondary fs-11 flex-shrink-0">CONSULTAR</span>
                </button>
              </div>
            </div>
          </div>

          <div class="p-2 px-3 border-top border-translucent fs-11 text-body-tertiary d-flex justify-content-between">
            <span>{{ api.health()?.corpus_count || 67 }} normas y fallos</span>
            <span>Base local indexada</span>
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
  readonly selectedSourceMsgId = signal<number | null>(null);
  readonly showAddNorm = signal<boolean>(false);
  readonly normCuerpo = signal<string>('');
  readonly normArticulo = signal<string>('');
  readonly normTitulo = signal<string>('');
  readonly normVigencia = signal<'VIGENTE' | 'REFORMADO' | 'DEROGADO'>('VIGENTE');
  readonly normTexto = signal<string>('');
  readonly addingNorm = signal<boolean>(false);
  readonly normNotice = signal<string | null>(null);
  readonly botTiltX = signal<number>(0);
  readonly botTiltY = signal<number>(0);
  readonly botHovered = signal<boolean>(false);
  readonly botBouncing = signal<boolean>(false);
  readonly botPromptIdx = signal<number>(0);
  readonly isTypingInput = signal<boolean>(false);
  private typingTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly botPrompts = [
    {
      title: '¿En qué puedo ayudarte hoy?',
      sub: 'Pregúntame sobre leyes venezolanas, criterios del TSJ o analiza un escrito.',
    },
    {
      title: '¡Listo para investigar tu caso!',
      sub: 'Puedo verificar artículos vigentes, detectar normas derogadas o revisar un PDF.',
    },
    {
      title: 'Consulta por texto o dictado de voz',
      sub: 'Pulsa el micrófono para dictarme directamente o escribe tu pregunta abajo.',
    },
    {
      title: '¿Necesitas calcular un lapso excepcional?',
      sub: 'Indícame el acto procesal en el chat y te doy el fundamento y cómputo exacto.',
    },
  ];

  readonly botGreetingTitle = computed(() => this.botPrompts[this.botPromptIdx()].title);
  readonly botGreetingSubtitle = computed(() => this.botPrompts[this.botPromptIdx()].sub);

  readonly liveBotMode = computed<'listening' | 'speaking' | 'thinking' | 'responding' | 'reading' | 'alert' | 'idle'>(() => {
    if (this.listeningVoice()) return 'listening';
    if (this.speakingMsgId() !== null) return 'speaking';
    if (this.isStreaming()) {
      const last = this.messages()[this.messages().length - 1];
      if (last?.role === 'assistant' && last.content.trim().length > 0) return 'responding';
      return 'thinking';
    }
    if (this.isTypingInput()) return 'reading';
    if (this.api.botMood() === 'strict' || this.api.botMood() === 'error') return 'alert';
    return 'idle';
  });

  readonly botStateClass = computed(() => `state-${this.liveBotMode()}`);

  readonly liveBotSprite = computed(() => {
    const mode = this.liveBotMode();
    if (mode === 'listening' || mode === 'reading') return 'inspecting';
    if (mode === 'thinking') return 'thinking';
    if (mode === 'responding' || mode === 'speaking') return 'writing';
    if (mode === 'alert') return 'strict';
    if (this.messages().length === 0 && !this.botHovered() && !this.queryText().trim()) return 'greeting';
    return 'verified';
  });

  readonly liveBotBadge = computed(() => {
    const map: Record<string, string> = {
      listening: 'ESCUCHANDO',
      speaking: 'HABLANDO',
      thinking: 'ANALIZANDO',
      responding: 'RESPONDIENDO',
      reading: 'LEYENDO',
      alert: 'ALERTA VIGENCIA',
      idle: 'EN VIVO',
    };
    return map[this.liveBotMode()] ?? 'EN VIVO';
  });

  readonly liveBotStatusText = computed(() => {
    const mode = this.liveBotMode();
    if (mode === 'listening') return this.voiceStatus() || 'Escuchando tu dictado de voz en tiempo real...';
    if (mode === 'speaking') return 'Leyendo en voz alta la respuesta verificada...';
    if (mode === 'thinking') return 'Buscando artículos, gacetas y fallos TSJ en el corpus local...';
    if (mode === 'responding') return 'Redactando respuesta fundamentada con LFM3-1.7B...';
    if (mode === 'reading') return 'Leyendo lo que escribes en tiempo real...';
    if (mode === 'alert') return '¡Atención! Se detectó al menos una norma derogada en esta consulta.';
    return this.botPrompts[this.botPromptIdx()].sub;
  });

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
  readonly currentSessionId = signal<string | null>(null);
  private abortController: AbortController | null = null;
  private recognition: any = null;
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private audioProc: ScriptProcessorNode | null = null;
  private recordedChunks: Float32Array[] = [];
  private recordedSampleRate = 16000;
  private speechCaptured = '';

  constructor() {
    effect(() => {
      this.api.chatHasMessages.set(this.messages().length > 0);
    });
    effect(() => {
      const q = this.api.sharedChatQuery();
      if (q) {
        this.queryText.set(q);
        this.api.sharedChatQuery.set('');
        setTimeout(() => void this.runQuery(), 50);
      }
    });
    effect(() => {
      const session = this.api.loadedChatSession();
      if (session) {
        this.api.loadedChatSession.set(null);
        this.currentSessionId.set(session.id);
        this.selectedMateria.set(session.materia || 'Todas');
        this.selectedCuerpo.set(session.cuerpo || 'Todos');
        const restored: ChatMessage[] = session.mensajes.map((m) => ({
          id: this.nextId++,
          role: m.role,
          content: m.content,
          timestamp: m.timestamp,
          materia: session.materia,
          botMood: session.alerta_vigencia ? 'strict' : 'verified',
        }));
        this.messages.set(restored);
        this.selectedSourceMsgId.set(null);
        this.api.setAssistantState(
          session.alerta_vigencia ? 'warning' : 'idle',
          `Conversación cargada (${restored.length} mensajes)`,
        );
        this.scrollToBottom();
      }
    });
  }

  ngOnDestroy(): void {
    this.api.chatHasMessages.set(false);
    this.abortController?.abort();
    this.stopRecognition();
    this.cleanupAudioRecorder();
    this.stopSpeaking();
    if (this.typingTimer) clearTimeout(this.typingTimer);
  }

  onComposerInput(val: string): void {
    this.queryText.set(val);
    if (this.typingTimer) clearTimeout(this.typingTimer);
    if (val.trim()) {
      this.isTypingInput.set(true);
      this.api.setAssistantState('searching', 'Leyendo planteamiento...');
      this.typingTimer = setTimeout(() => {
        this.isTypingInput.set(false);
        if (!this.isStreaming() && !this.listeningVoice()) {
          this.api.setAssistantState('idle', 'Listo para consultar');
        }
      }, 1500);
    } else {
      this.isTypingInput.set(false);
    }
  }

  onStagePointerMove(ev: MouseEvent): void {
    if (this.watchMode()) return;
    const el = ev.currentTarget as HTMLElement | null;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const nx = (ev.clientX - rect.left) / rect.width - 0.5;
    const ny = (ev.clientY - rect.top) / rect.height - 0.5;
    this.botTiltY.set(Number((nx * 22).toFixed(2)));
    this.botTiltX.set(Number((-ny * 18).toFixed(2)));
  }

  onStagePointerLeave(): void {
    this.botTiltX.set(0);
    this.botTiltY.set(0);
  }

  interactWithBot(): void {
    this.botBouncing.set(false);
    queueMicrotask(() => this.botBouncing.set(true));
    this.botPromptIdx.update((i) => (i + 1) % this.botPrompts.length);
    setTimeout(() => this.botBouncing.set(false), 600);
  }

  focusChatInput(): void {
    this.chatInput?.nativeElement?.focus();
  }

  async onNormFileSelected(ev: Event): Promise<void> {
    const inputEl = ev.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;

    this.normNotice.set(null);
    this.addingNorm.set(true);
    try {
      const cuerpo = this.normCuerpo().trim() || file.name.replace(/\.[^.]+$/, '');
      const res = await this.api.addNormativeFile(file, cuerpo, this.normVigencia(), this.normTitulo().trim() || file.name);
      this.normNotice.set(`Incorporado "${file.name}" (+${res.added_count} bloque(s)). Total corpus: ${res.total_records}.`);
      this.normCuerpo.set('');
      this.normTitulo.set('');
    } catch (err: unknown) {
      this.normNotice.set(err instanceof Error ? err.message : 'No se pudo incorporar el archivo normativo.');
    } finally {
      this.addingNorm.set(false);
    }
  }

  async submitCustomNorm(): Promise<void> {
    const texto = this.normTexto().trim();
    if (!texto) return;
    this.normNotice.set(null);
    this.addingNorm.set(true);
    try {
      const res = await this.api.addNormativeText({
        cuerpo: this.normCuerpo().trim() || 'Normativa Incorporada',
        articulo: this.normArticulo().trim() || 'Art. s/n',
        titulo: this.normTitulo().trim() || this.normArticulo().trim() || 'Disposición normativa',
        vigencia: this.normVigencia(),
        texto,
      });
      this.normNotice.set(`Norma indexada (+${res.added_count}). Total corpus local: ${res.total_records}.`);
      this.normTexto.set('');
      this.normArticulo.set('');
      this.normTitulo.set('');
    } catch (err: unknown) {
      this.normNotice.set(err instanceof Error ? err.message : 'No se pudo guardar la norma.');
    } finally {
      this.addingNorm.set(false);
    }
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
    this.currentSessionId.set(null);
    this.selectedSourceMsgId.set(null);
    this.isStreaming.set(false);
    this.api.setAssistantState('idle', 'Listo para consultar');
  }

  toggleTrace(id: number): void {
    this.messages.update((list) =>
      list.map((m) => (m.id === id ? { ...m, showTrace: !m.showTrace } : m)),
    );
  }

  openNormativeFor(id: number): void {
    this.selectedSourceMsgId.set(id);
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

    this.isTypingInput.set(false);
    this.queryText.set('');
    if (this.chatInput?.nativeElement) {
      this.chatInput.nativeElement.value = '';
    }
    this.isStreaming.set(true);
    this.api.setAssistantState('thinking', 'Analizando planteamiento...');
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
          this.api.setAssistantState(
            t.derogated_alert ? 'warning' : 'searching',
            t.derogated_alert ? 'Norma derogada detectada' : 'Consultando fuentes y vigencia...',
          );
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId
                ? { ...m, trace: t, botMood: t.derogated_alert ? 'strict' : 'inspecting' }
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
            if (this.api.assistantPose() === 'thinking') {
              this.api.setAssistantState('searching', 'Revisando normativa aplicable...');
            }
          }
          this.scrollToBottom();
        },
        onMeta: (eng) => {
          this.messages.update((list) =>
            list.map((m) =>
              m.id === aiId
                ? { ...m, engineLabel: eng.available ? 'LFM3-1.7B · Local' : 'RAG Local' }
                : m,
            ),
          );
        },
        onToken: (tok) => {
          if (this.api.assistantPose() !== 'talking') {
            this.api.setAssistantState('talking', 'Explicando fundamento jurídico...');
          }
          this.messages.update((list) =>
            list.map((m) => (m.id === aiId ? { ...m, content: m.content + tok, botMood: 'writing' } : m)),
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
          this.api.setAssistantState(
            finishedMsg?.trace?.derogated_alert ? 'warning' : 'success',
            finishedMsg?.trace?.derogated_alert ? 'Alerta de vigencia en cita' : 'Respuesta fundamentada lista',
          );
          this.isStreaming.set(false);
          this.abortController = null;
          this.scrollToBottom();
          void this.persistCurrentConversation();
          if (this.autoSpeak() && finishedMsg?.content) {
            this.speakMessage(finishedMsg);
          }
        },
        onError: (err) => {
          this.api.setAssistantState('warning', 'Interrupción en la consulta');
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

  private async persistCurrentConversation(): Promise<void> {
    const msgs = this.messages().filter((m) => m.content.trim().length > 0);
    if (!msgs.length) return;
    const fuentes: string[] = [];
    let alerta = false;
    let docName: string | null = null;
    for (const m of msgs) {
      if (m.docFilename) docName = m.docFilename;
      if (m.trace?.derogated_alert) alerta = true;
      for (const s of m.sources ?? []) {
        const label = s.tipo === 'NORMA' ? `${s.cuerpo} · ${s.articulo}` : `${s.sala} · ${s.sentencia}`;
        if (!fuentes.includes(label)) fuentes.push(label);
      }
    }
    try {
      const saved = await this.api.saveChatHistory({
        id: this.currentSessionId(),
        materia: this.selectedMateria(),
        cuerpo: this.selectedCuerpo(),
        doc_filename: docName,
        alerta_vigencia: alerta,
        fuentes,
        mensajes: msgs.map((m) => ({ role: m.role, content: m.content, timestamp: m.timestamp })),
      });
      this.currentSessionId.set(saved.id);
    } catch {
      // keep non-blocking
    }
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

  async toggleVoiceInput(): Promise<void> {
    if (this.listeningVoice()) {
      await this.finishVoiceInput();
      return;
    }

    this.stopSpeaking();
    this.voiceNotice.set(null);
    this.speechCaptured = '';
    this.recordedChunks = [];

    if (!navigator.mediaDevices?.getUserMedia) {
      this.voiceNotice.set('Tu navegador no permite acceso al micrófono en este contexto.');
      return;
    }

    try {
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch (err: unknown) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.voiceNotice.set('Permiso de micrófono denegado. Habilita el micrófono en el ícono de la barra del navegador e intenta de nuevo.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.voiceNotice.set('No se detectó ningún micrófono conectado en este equipo.');
      } else {
        this.voiceNotice.set('No se pudo abrir el micrófono del navegador.');
      }
      this.api.setBotState('error', 'Micrófono sin acceso');
      return;
    }

    // Inicia grabación PCM local en paralelo (funciona 100% offline en Brave, Chrome, Edge y Firefox)
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
      this.recordedSampleRate = this.audioCtx.sampleRate;
      const source = this.audioCtx.createMediaStreamSource(this.micStream);
      this.audioProc = this.audioCtx.createScriptProcessor(4096, 1, 1);
      this.audioProc.onaudioprocess = (ev) => {
        if (!this.listeningVoice()) return;
        const data = ev.inputBuffer.getChannelData(0);
        this.recordedChunks.push(new Float32Array(data));
      };
      source.connect(this.audioProc);
      this.audioProc.connect(this.audioCtx.destination);
    } catch {
      // Si AudioContext falla, seguimos con SpeechRecognition si está disponible
    }

    this.listeningVoice.set(true);
    this.voiceStatus.set('Escuchando micrófono... habla y pulsa Detener dictado al terminar.');
    this.api.setBotState('inspecting', 'Escuchando dictado por voz...');

    // Intenta también Web SpeechRecognition para transcripción instantánea cuando el navegador lo soporta
    const w = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        this.recognition = rec;
        rec.lang = 'es-VE';
        rec.continuous = true;
        rec.interimResults = true;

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
          const combined = (finalText + interim).trim();
          if (combined) {
            this.speechCaptured = combined;
            this.queryText.set(combined);
            if (this.chatInput?.nativeElement) {
              this.chatInput.nativeElement.value = combined;
            }
            this.voiceStatus.set(`Reconociendo: "${combined.slice(0, 64)}${combined.length > 64 ? '…' : ''}"`);
          }
        };

        rec.onerror = () => {
          // En navegadores como Brave, Web Speech API falla por red: seguimos grabando audio local sin cerrar el micrófono
          this.recognition = null;
        };

        rec.onend = () => {
          this.recognition = null;
        };

        rec.start();
      } catch {
        this.recognition = null;
      }
    }
  }

  private async finishVoiceInput(): Promise<void> {
    this.stopRecognition();
    this.listeningVoice.set(false);
    const chunks = [...this.recordedChunks];
    const sampleRate = this.recordedSampleRate;
    this.cleanupAudioRecorder();

    if (this.speechCaptured.trim()) {
      this.voiceStatus.set('');
      this.api.setBotState('verified', 'Dictado capturado');
      this.voiceNotice.set('Dictado capturado ✓ · pulsa Enviar o Enter.');
      void this.api.recordCustomAudit('DICTADO_VOZ', `Dictado: ${this.speechCaptured.slice(0, 60)}`);
      return;
    }

    if (chunks.length === 0) {
      this.voiceStatus.set('');
      this.api.setBotState('verified', 'Dictado detenido');
      return;
    }

    this.voiceStatus.set('');
    this.voiceNotice.set('Transcribiendo audio grabado localmente...');
    this.api.setBotState('thinking', 'Transcribiendo voz local...');

    try {
      const wavBlob = this.encodeWav16k(chunks, sampleRate);
      const res = await this.api.transcribeAudio(wavBlob);
      const text = (res.text || '').trim();
      if (text) {
        const current = this.queryText().trim();
        const nextVal = current ? `${current} ${text}` : text;
        this.queryText.set(nextVal);
        if (this.chatInput?.nativeElement) {
          this.chatInput.nativeElement.value = nextVal;
        }
        this.voiceNotice.set('Dictado transcrito localmente ✓ · pulsa Enviar o Enter.');
        this.api.setBotState('verified', 'Dictado capturado');
        void this.api.recordCustomAudit('DICTADO_VOZ', `Dictado offline: ${text.slice(0, 60)}`);
      } else {
        this.voiceNotice.set('No se detectaron palabras claras en el audio. Intenta hablar más cerca del micrófono.');
        this.api.setBotState('verified', 'LEX AI listo');
      }
    } catch {
      this.voiceNotice.set('No se pudo transcribir el audio grabado.');
      this.api.setBotState('verified', 'LEX AI listo');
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

  private cleanupAudioRecorder(): void {
    try {
      this.audioProc?.disconnect();
    } catch {
      // noop
    }
    this.audioProc = null;
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }
    this.recordedChunks = [];
  }

  private encodeWav16k(chunks: Float32Array[], inputRate: number): Blob {
    const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
    const merged = new Float32Array(totalLen);
    let offset = 0;
    for (const c of chunks) {
      merged.set(c, offset);
      offset += c.length;
    }

    const targetRate = 16000;
    const ratio = inputRate / targetRate;
    const outLen = Math.max(1, Math.floor(merged.length / ratio));
    const buffer = new ArrayBuffer(44 + outLen * 2);
    const view = new DataView(buffer);

    const writeStr = (pos: number, s: string) => {
      for (let i = 0; i < s.length; i++) view.setUint8(pos + i, s.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + outLen * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, outLen * 2, true);

    for (let i = 0; i < outLen; i++) {
      const idx = Math.min(merged.length - 1, Math.floor(i * ratio));
      const sample = Math.max(-1, Math.min(1, merged[idx]));
      view.setInt16(44 + i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }

    return new Blob([buffer], { type: 'audio/wav' });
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
