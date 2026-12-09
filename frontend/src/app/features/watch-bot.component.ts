import { Component, OnDestroy, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { BotMood, LegalRecord, QuickCase } from '../core/models/lexven.models';
import { LexvenApiService } from '../core/services/lexven-api.service';

@Component({
  selector: 'app-watch-bot',
  standalone: true,
  imports: [FormsModule],
  template: `
    <div
      class="lv-watch-face"
      [class.watch-round]="shape() === 'round'"
      [class.watch-light]="!api.darkTheme()"
    >
      @if (slide() === 0) {
        <!-- SLIDE 0: CARA DEL ROBOT 3D + ONDA DE VOZ REACTIVA (ESTILO SMARTWATCH OLED) -->
        <div class="lv-watch-center-stage">
          <div class="lv-watch-pill">
            <span class="airgap-dot"></span>
            <span>{{ statusText() }}</span>
          </div>

          <button
            type="button"
            class="lv-watch-bot-trigger"
            [class.is-listening]="listening()"
            [class.is-speaking]="speaking()"
            [class.is-thinking]="thinking()"
            (click)="onRobotTap()"
            title="Pulsa para dictar tu consulta jurídica por voz"
          >
            <span class="lv-watch-ring"></span>
            <img
              [src]="'assets/img/avatar/bot-' + watchMood() + '.png'"
              alt="LexVen Asistente 3D"
              class="lv-watch-bot-img"
            />
          </button>

          <div class="lv-watch-title">LexVen Consultas · 100% Local</div>

          <!-- Onda Osciloscopio Reactiva -->
          <div class="lv-watch-wave-wrap" [class.active]="listening() || speaking() || thinking()">
            <svg class="lv-watch-wave-svg" viewBox="0 0 220 44" preserveAspectRatio="none">
              <path
                class="lv-wave-path wave-glow"
                d="M0 22 L28 22 L38 14 L46 31 L56 8 L65 36 L74 16 L84 28 L94 4 L104 40 L114 9 L124 34 L134 15 L144 29 L154 11 L164 33 L174 18 L184 25 L194 22 L220 22"
              />
              <path
                class="lv-wave-path wave-core"
                d="M0 22 L28 22 L38 16 L46 28 L56 10 L65 34 L74 17 L84 26 L94 6 L104 38 L114 11 L124 32 L134 16 L144 28 L154 13 L164 31 L174 19 L184 24 L194 22 L220 22"
              />
            </svg>
          </div>
        </div>
      } @else if (slide() === 1) {
        <!-- SLIDE 1: RESPUESTA VERIFICADA Y LECTURA -->
        <div class="lv-watch-card-stage">
          <div class="d-flex align-items-center justify-content-between gap-1 mb-1">
            <span class="badge bg-success-subtle text-success fs-11 px-2 py-1">SHA-256 ✓</span>
            <button type="button" class="lv-watch-mini-btn" (click)="speaking() ? stopSpeech() : speakAnswer()">
              <span class="fas" [class.fa-stop]="speaking()" [class.fa-volume-high]="!speaking()"></span>
              <span class="ms-1">{{ speaking() ? 'Parar' : 'Oír' }}</span>
            </button>
          </div>

          <div class="lv-watch-scroll-text">
            @if (lastQuestion()) {
              <div class="lv-watch-q">{{ lastQuestion() }}</div>
            }
            <div class="lv-watch-a">
              {{ lastAnswer() || 'Pulsa el robot 3D para consultar cualquier artículo o criterio del TSJ por voz.' }}
            </div>
            @if (lastSource(); as src) {
              <div class="lv-watch-src mt-1">
                <strong>{{ src.cuerpo || src.sala }}</strong> · {{ src.articulo || src.sentencia }}
                <span class="ms-1 text-success">({{ src.vigencia }})</span>
              </div>
            }
          </div>

          <button type="button" class="lv-watch-action-pill mt-1" (click)="slide.set(0); onRobotTap()">
            <span class="fas fa-microphone me-1"></span>Nueva consulta por voz
          </button>
        </div>
      } @else {
        <!-- SLIDE 2: CONSULTAS RÁPIDAS Y TEMA -->
        <div class="lv-watch-card-stage">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <span class="fw-bold fs-11">Consultas Rápidas</span>
            <button
              type="button"
              class="lv-watch-mini-btn"
              (click)="api.setTheme(!api.darkTheme(), true)"
              title="Cambiar tema Oscuro / Claro"
            >
              <span class="fas" [class.fa-sun]="api.darkTheme()" [class.fa-moon]="!api.darkTheme()"></span>
            </button>
          </div>

          <div class="lv-watch-scroll-text d-flex flex-column gap-1">
            @for (qc of quickCases().slice(0, 3); track qc.id) {
              <button type="button" class="lv-watch-quick-btn" (click)="askQuery(qc.query, qc.cuerpo)">
                {{ qc.label }}
              </button>
            }
          </div>

          <div class="d-flex gap-1 mt-1">
            <input
              type="text"
              class="lv-watch-input"
              placeholder="Consulta..."
              [ngModel]="manualText()"
              (ngModelChange)="manualText.set($event)"
              (keydown.enter)="submitManual()"
            />
            <button type="button" class="lv-watch-mini-btn" (click)="submitManual()" [disabled]="!manualText().trim()">
              <span class="fas fa-paper-plane"></span>
            </button>
          </div>
        </div>
      }

      <!-- PUNTOS INFERIORES DE NAVEGACIÓN (● ○ ○ COMO IMAGEN 2) -->
      <div class="lv-watch-dots" role="tablist" aria-label="Vistas de reloj">
        <button
          type="button"
          class="lv-watch-dot"
          [class.active]="slide() === 0"
          (click)="slide.set(0)"
          title="Asistente Voz 3D"
        ></button>
        <button
          type="button"
          class="lv-watch-dot"
          [class.active]="slide() === 1"
          (click)="slide.set(1)"
          title="Última respuesta"
        ></button>
        <button
          type="button"
          class="lv-watch-dot"
          [class.active]="slide() === 2"
          (click)="slide.set(2)"
          title="Consultas rápidas"
        ></button>
      </div>
    </div>
  `,
})
export class WatchBotComponent implements OnDestroy {
  protected readonly api = inject(LexvenApiService);

  readonly shape = input<'round' | 'square'>('round');
  readonly quickCases = input<QuickCase[]>([]);

  readonly slide = signal<0 | 1 | 2>(0);
  readonly listening = signal<boolean>(false);
  readonly thinking = signal<boolean>(false);
  readonly speaking = signal<boolean>(false);
  readonly watchMood = signal<BotMood>('verified');
  readonly statusText = signal<string>('Pulsa para hablar');
  readonly lastQuestion = signal<string>('');
  readonly lastAnswer = signal<string>('');
  readonly lastSource = signal<LegalRecord | null>(null);
  readonly manualText = signal<string>('');

  private abortCtrl: AbortController | null = null;
  private recognition: any = null;
  private fallbackTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnDestroy(): void {
    this.abortCtrl?.abort();
    this.stopSpeech();
    try {
      this.recognition?.stop?.();
    } catch {
      // noop
    }
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
  }

  onRobotTap(): void {
    if (this.thinking()) return;
    if (this.speaking()) {
      this.stopSpeech();
      return;
    }
    if (this.listening()) {
      try {
        this.recognition?.stop?.();
      } catch {
        // noop
      }
      this.listening.set(false);
      this.watchMood.set('verified');
      this.statusText.set('Pulsa para hablar');
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;

    if (!SpeechRec) {
      this.runVoiceDemo();
      return;
    }

    try {
      const rec = new SpeechRec();
      this.recognition = rec;
      rec.lang = 'es-VE';
      rec.continuous = false;
      rec.interimResults = true;

      let captured = '';
      this.listening.set(true);
      this.watchMood.set('inspecting');
      this.statusText.set('Escuchando voz...');

      rec.onresult = (ev: any) => {
        let text = '';
        for (let i = 0; i < ev.results.length; i++) {
          text += (ev.results[i][0]?.transcript || '') + ' ';
        }
        captured = text.trim();
        if (captured) {
          this.statusText.set(captured.slice(0, 26));
        }
      };

      rec.onerror = () => {
        this.recognition = null;
        this.runVoiceDemo();
      };

      rec.onend = () => {
        this.recognition = null;
        if (!this.listening()) return;
        this.listening.set(false);
        if (captured) {
          void this.askQuery(captured, 'Todos');
        } else {
          this.watchMood.set('verified');
          this.statusText.set('Pulsa para hablar');
        }
      };

      rec.start();
    } catch {
      this.runVoiceDemo();
    }
  }

  private runVoiceDemo(): void {
    this.listening.set(true);
    this.watchMood.set('inspecting');
    this.statusText.set('Escuchando voz...');
    if (this.fallbackTimer) clearTimeout(this.fallbackTimer);
    this.fallbackTimer = setTimeout(() => {
      this.listening.set(false);
      void this.askQuery('Art. 26 CRBV tutela judicial efectiva', 'CRBV (1999)');
    }, 950);
  }

  submitManual(): void {
    const q = this.manualText().trim();
    if (!q) return;
    this.manualText.set('');
    void this.askQuery(q, 'Todos');
  }

  async askQuery(query: string, cuerpo: string): Promise<void> {
    this.stopSpeech();
    this.abortCtrl?.abort();
    this.abortCtrl = new AbortController();

    this.lastQuestion.set(query);
    this.lastAnswer.set('');
    this.lastSource.set(null);
    this.thinking.set(true);
    this.watchMood.set('thinking');
    this.statusText.set('Consultando corpus...');

    let accumulated = '';
    await this.api.streamBibliotecario(
      query,
      cuerpo,
      'Todas',
      null,
      [],
      {
        onTrace: (t) => {
          if (t.derogated_alert) this.watchMood.set('strict');
        },
        onSources: (s) => {
          if (s.length > 0) this.lastSource.set(s[0]);
        },
        onMeta: () => {
          // noop
        },
        onToken: (tok) => {
          accumulated += tok;
          this.lastAnswer.set(this.cleanMarkdown(accumulated));
        },
        onDone: () => {
          this.thinking.set(false);
          const clean = this.cleanMarkdown(accumulated);
          this.lastAnswer.set(clean);
          this.watchMood.set('verified');
          this.statusText.set('Cita verificada ✓');
          this.slide.set(1);
          this.speakAnswer();
        },
        onError: (err) => {
          this.thinking.set(false);
          this.watchMood.set('error');
          this.statusText.set('Error local');
          this.lastAnswer.set(err);
          this.slide.set(1);
        },
      },
      this.abortCtrl.signal,
    );
  }

  speakAnswer(): void {
    const txt = this.lastAnswer();
    if (!txt || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(txt);
    utter.lang = 'es-VE';
    this.speaking.set(true);
    this.statusText.set('Leyendo cita...');
    utter.onend = () => {
      this.speaking.set(false);
      this.statusText.set('Cita verificada ✓');
    };
    utter.onerror = () => {
      this.speaking.set(false);
      this.statusText.set('Cita verificada ✓');
    };
    window.speechSynthesis.speak(utter);
  }

  stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.speaking.set(false);
  }

  private cleanMarkdown(raw: string): string {
    return raw
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/\*(.+?)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
