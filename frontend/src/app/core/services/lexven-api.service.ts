import { computed, Injectable, signal } from '@angular/core';
import {
  ActiveTab,
  ASSISTANT_POSE_ASSETS,
  ASSISTANT_POSE_LABELS,
  AssistantPose,
  AuditFilingResponse,
  AuditLogEntry,
  BotMood,
  ChatHistoryPageResponse,
  ChatHistoryRecord,
  CorpusBodySummary,
  CorrectorResponse,
  DashboardMetrics,
  DeadlineResult,
  DeadlineRule,
  FeedbackSyncState,
  HealthResponse,
  JudicialCase,
  JudicialRole,
  OcrResponse,
  SlmProfile,
  StreamCallbacks,
  TemplateResponse,
  TopicsResponse,
  UploadedDocMeta,
} from '../models/lexven.models';

@Injectable({ providedIn: 'root' })
export class LexvenApiService {
  private readonly apiBase = '/api';

  readonly activeTab = signal<ActiveTab>('bibliotecario');
  readonly role = signal<JudicialRole>('Usuario');
  readonly slmProfile = signal<SlmProfile>('Q4_K_M');
  readonly darkTheme = signal<boolean>(true);
  readonly sidebarCollapsed = signal<boolean>(false);
  readonly health = signal<HealthResponse | null>(null);
  readonly auditEntries = signal<AuditLogEntry[]>([]);
  readonly lastLatencyMs = signal<number>(380);
  readonly sharedDraftText = signal<string>('');
  readonly sharedAuditText = signal<string>('');
  readonly sharedChatQuery = signal<string>('');
  readonly loadedChatSession = signal<ChatHistoryRecord | null>(null);
  readonly activeExpediente = signal<string>('AP11-V-2026-004812');
  readonly syncMode = signal<'AIR_GAPPED' | 'HYBRID_SYNC_READY'>('AIR_GAPPED');

  readonly botMood = signal<BotMood>('verified');
  readonly assistantPose = signal<AssistantPose>('idle');
  readonly botCaption = signal<string>('Listo para consultas jurídicas');
  readonly chatHasMessages = signal<boolean>(false);
  readonly botFloating = signal<boolean>(false);
  readonly assistantSpriteUrl = computed(() => ASSISTANT_POSE_ASSETS[this.assistantPose()]);
  readonly assistantStateLabel = computed(() => ASSISTANT_POSE_LABELS[this.assistantPose()]);
  readonly themeGavel = signal<'dark' | 'light' | null>(null);
  readonly gavelImpacted = signal<boolean>(false);
  private gavelImpactTimer: ReturnType<typeof setTimeout> | null = null;
  private gavelCleanupTimer: ReturnType<typeof setTimeout> | null = null;

  setAssistantState(pose: AssistantPose, caption: string): void {
    this.assistantPose.set(pose);
    this.botCaption.set(caption);
    const moodMap: Record<AssistantPose, BotMood> = {
      idle: 'verified',
      thinking: 'thinking',
      searching: 'inspecting',
      talking: 'writing',
      success: 'verified',
      warning: 'strict',
    };
    this.botMood.set(moodMap[pose]);
  }

  setBotState(mood: BotMood, caption: string): void {
    this.botMood.set(mood);
    this.botCaption.set(caption);
    const poseMap: Record<BotMood, AssistantPose> = {
      verified: this.chatHasMessages() ? 'success' : 'idle',
      thinking: 'thinking',
      inspecting: 'searching',
      writing: 'talking',
      strict: 'warning',
      error: 'warning',
    };
    this.assistantPose.set(poseMap[mood]);
  }

  setTheme(dark: boolean, animate = false): void {
    const apply = () => {
      this.darkTheme.set(dark);
      const mode = dark ? 'dark' : 'light';
      document.documentElement.setAttribute('data-bs-theme', mode);
      localStorage.setItem('phoenixTheme', mode);
      localStorage.setItem('lexvenTheme', mode);
    };

    if (!animate || typeof document === 'undefined') {
      apply();
      return;
    }

    const targetMode: 'dark' | 'light' = dark ? 'dark' : 'light';
    if (this.gavelImpactTimer) clearTimeout(this.gavelImpactTimer);
    if (this.gavelCleanupTimer) clearTimeout(this.gavelCleanupTimer);

    // Fase 1 (0ms -> 380ms): El mazo se eleva y golpea el estrado antes de cambiar el modo
    this.gavelImpacted.set(false);
    this.themeGavel.set(targetMode);

    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };

    // Fase 2 (380ms): Al instante del golpe, dispara el cambio de tema radial fluido (0.95s)
    this.gavelImpactTimer = setTimeout(() => {
      if (typeof doc.startViewTransition === 'function') {
        const vt = doc.startViewTransition(() => {
          this.gavelImpacted.set(true);
          apply();
        });
        vt.finished.finally(() => {
          this.gavelCleanupTimer = setTimeout(() => {
            this.themeGavel.set(null);
            this.gavelImpacted.set(false);
          }, 120);
        });
      } else {
        this.gavelImpacted.set(true);
        apply();
        this.gavelCleanupTimer = setTimeout(() => {
          this.themeGavel.set(null);
          this.gavelImpacted.set(false);
        }, 950);
      }
    }, 380);
  }

  async getHealth(): Promise<HealthResponse> {
    const res = await fetch(`${this.apiBase}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: HealthResponse = await res.json();
    this.health.set(data);
    return data;
  }

  async getTopics(): Promise<TopicsResponse> {
    const res = await fetch(`${this.apiBase}/topics`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async getDashboard(): Promise<DashboardMetrics> {
    const res = await fetch(`${this.apiBase}/dashboard`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: DashboardMetrics = await res.json();
    this.syncMode.set(data.sync_mode);
    return data;
  }

  async getDeadlineRules(): Promise<DeadlineRule[]> {
    const res = await fetch(`${this.apiBase}/lapsos`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.rules ?? [];
  }

  async calculateDeadline(rule_id: string, start_date: string, custom_mode?: string): Promise<DeadlineResult> {
    const res = await fetch(`${this.apiBase}/lapsos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule_id, start_date, custom_mode, role: this.role(), expediente: this.activeExpediente() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: DeadlineResult = await res.json();
    this.setBotState(data.estado === 'URGENTE' || data.estado === 'VENCIDO' ? 'strict' : 'verified', `Lapso: ${data.fecha_vencimiento}`);
    void this.refreshAuditLog();
    return data;
  }

  async getExpedientes(): Promise<JudicialCase[]> {
    const res = await fetch(`${this.apiBase}/expedientes`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.cases ?? [];
  }

  async getChatHistory(
    q = '',
    materia = 'Todas',
    page = 1,
    pageSize = 6,
  ): Promise<ChatHistoryPageResponse> {
    const qs = new URLSearchParams({
      q,
      materia,
      page: String(page),
      page_size: String(pageSize),
    });
    const res = await fetch(`${this.apiBase}/chat-history?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async saveChatHistory(payload: {
    id?: string | null;
    titulo?: string;
    materia: string;
    cuerpo: string;
    doc_filename?: string | null;
    alerta_vigencia: boolean;
    fuentes: string[];
    mensajes: { role: 'user' | 'assistant'; content: string; timestamp: string }[];
  }): Promise<ChatHistoryRecord> {
    const res = await fetch(`${this.apiBase}/chat-history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.record;
  }

  async deleteChatHistory(id: string): Promise<void> {
    const res = await fetch(`${this.apiBase}/chat-history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  }

  async addExpediente(payload: Partial<JudicialCase>): Promise<JudicialCase[]> {
    const res = await fetch(`${this.apiBase}/expedientes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, role: this.role() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    this.setBotState('verified', `Expediente ${data.case.expediente} guardado`);
    void this.refreshAuditLog();
    return data.cases ?? [];
  }

  async getFeedbackSync(): Promise<FeedbackSyncState> {
    const res = await fetch(`${this.apiBase}/feedback-sync`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FeedbackSyncState = await res.json();
    this.syncMode.set(data.sync_mode);
    return data;
  }

  async submitFeedback(query: string, rating: 'up' | 'down', comment = ''): Promise<FeedbackSyncState> {
    const res = await fetch(`${this.apiBase}/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, rating, comment, role: this.role(), expediente: this.activeExpediente() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    this.setBotState('verified', 'Retroalimentación local guardada');
    void this.refreshAuditLog();
    return data.state;
  }

  async toggleSyncMode(sync_mode: 'AIR_GAPPED' | 'HYBRID_SYNC_READY'): Promise<FeedbackSyncState> {
    const res = await fetch(`${this.apiBase}/sync/toggle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sync_mode, role: this.role() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FeedbackSyncState = await res.json();
    this.syncMode.set(data.sync_mode);
    this.setBotState(sync_mode === 'AIR_GAPPED' ? 'verified' : 'inspecting', sync_mode === 'AIR_GAPPED' ? 'Modo Air-Gapped Activo' : 'Sincronización Híbrida Lista');
    void this.refreshAuditLog();
    return data;
  }

  async applySyncDelta(delta_id: string): Promise<FeedbackSyncState> {
    const res = await fetch(`${this.apiBase}/sync/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ delta_id, role: this.role() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    this.setBotState('verified', 'Paquete TSJ sellado con SHA-256');
    void this.refreshAuditLog();
    return data.state;
  }

  async getCorpus(): Promise<{ bodies: CorpusBodySummary[]; total_records: number; tampered_bodies: string[] }> {
    const res = await fetch(`${this.apiBase}/corpus`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async toggleTamper(cuerpo: string, tamper: boolean): Promise<{ bodies: CorpusBodySummary[]; tampered: boolean }> {
    const res = await fetch(`${this.apiBase}/corpus/tamper`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cuerpo, tamper, role: this.role() }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (tamper) {
      this.setBotState('error', 'Alerta Zero Trust SHA-256');
    } else {
      this.setBotState('verified', 'Integridad SHA-256 restaurada');
    }
    void this.refreshAuditLog();
    void this.getHealth();
    return data;
  }

  async uploadDocument(file: File): Promise<UploadedDocMeta> {
    this.setBotState('inspecting', `Indexando ${file.name}...`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const res = await fetch(`${this.apiBase}/documents?filename=${encodeURIComponent(file.name)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
      },
      body: bytes,
    });
    const data = await res.json();
    if (!res.ok) {
      this.setBotState('error', 'Error al leer documento');
      throw new Error(data.error || `Error subiendo documento (${res.status})`);
    }
    this.setBotState('verified', `Anexado: ${data.filename}`);
    void this.refreshAuditLog();
    return data;
  }

  async deleteDocument(docId: string): Promise<void> {
    await fetch(`${this.apiBase}/documents/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
    });
  }

  async refreshAuditLog(): Promise<AuditLogEntry[]> {
    try {
      const res = await fetch(`${this.apiBase}/audit-log`);
      if (!res.ok) return this.auditEntries();
      const data = await res.json();
      this.auditEntries.set(data.entries ?? []);
      return data.entries ?? [];
    } catch {
      return this.auditEntries();
    }
  }

  async recordCustomAudit(action: string, detail: string, expediente = 'SISTEMA-LEXVEN'): Promise<void> {
    try {
      const res = await fetch(`${this.apiBase}/audit-log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: this.role(), action, detail, expediente }),
      });
      if (res.ok) {
        const data = await res.json();
        this.auditEntries.set(data.entries ?? []);
      }
    } catch {
      // Ignore transient network errors
    }
  }

  async correctText(text: string, anonymize: boolean, expediente = 'AP11-V-2026-004812'): Promise<CorrectorResponse> {
    this.setBotState('writing', 'Blindando entidades críticas...');
    const res = await fetch(`${this.apiBase}/corrector`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, anonymize, role: this.role(), expediente }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: CorrectorResponse = await res.json();
    this.setBotState('verified', '0 modificaciones en datos críticos');
    void this.refreshAuditLog();
    return data;
  }

  async generateTemplate(
    template_type: string,
    expediente: string,
    partes: string,
    asunto: string,
  ): Promise<TemplateResponse> {
    this.setBotState('writing', 'Generando plantilla forense...');
    const res = await fetch(`${this.apiBase}/plantillas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ template_type, expediente, partes, asunto, role: this.role() }),
    });
    const data: TemplateResponse = await res.json();
    if (!data.allowed) {
      this.setBotState('strict', 'Acceso restringido por RBAC');
    } else {
      this.setBotState('verified', 'Borrador forense listo');
    }
    void this.refreshAuditLog();
    return data;
  }

  async auditFiling(text: string, expediente = 'AP11-M-2026-001927'): Promise<AuditFilingResponse> {
    this.setBotState('inspecting', 'Auditando vigencia normativa...');
    const res = await fetch(`${this.apiBase}/auditar-escrito`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, role: this.role(), expediente }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: AuditFilingResponse = await res.json();
    if (data.derogadas > 0) {
      this.setBotState('strict', `${data.derogadas} norma(s) derogada(s)`);
    } else {
      this.setBotState('verified', 'Escrito sin citas derogadas');
    }
    void this.refreshAuditLog();
    return data;
  }

  async extractCorrectorFile(file: File): Promise<{ filename: string; text: string }> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const res = await fetch(`${this.apiBase}/corrector/extract?filename=${encodeURIComponent(file.name)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
      },
      body: bytes,
    });
    const raw = await res.text();
    let data: { filename?: string; text?: string; error?: string } = {};
    try {
      data = raw ? JSON.parse(raw) : {};
    } catch {
      throw new Error(raw || `Error extrayendo ${file.name} (HTTP ${res.status})`);
    }
    if (!res.ok) throw new Error(data.error || `Error extrayendo ${file.name}`);
    return { filename: data.filename || file.name, text: data.text || '' };
  }

  async addNormativeText(payload: {
    cuerpo: string;
    articulo: string;
    titulo: string;
    gaceta?: string;
    vigencia: 'VIGENTE' | 'REFORMADO' | 'DEROGADO';
    texto: string;
  }): Promise<{ added_count: number; total_records: number }> {
    this.setAssistantState('searching', 'Indexando nueva normativa...');
    const res = await fetch(`${this.apiBase}/corpus/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    await this.getHealth();
    void this.refreshAuditLog();
    this.setAssistantState('success', `Norma incorporada (${data.total_records} registros)`);
    return data;
  }

  async addNormativeFile(
    file: File,
    cuerpo: string,
    vigencia: 'VIGENTE' | 'REFORMADO' | 'DEROGADO',
    titulo?: string,
  ): Promise<{ added_count: number; total_records: number }> {
    this.setAssistantState('searching', `Incorporando ${file.name}...`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const qs = new URLSearchParams({
      filename: file.name,
      cuerpo: cuerpo || 'Normativa Incorporada',
      vigencia,
      titulo: titulo || file.name,
    });
    const res = await fetch(`${this.apiBase}/corpus/add?${qs.toString()}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': encodeURIComponent(file.name),
      },
      body: bytes,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    await this.getHealth();
    void this.refreshAuditLog();
    this.setAssistantState('success', `Norma incorporada (${data.total_records} registros)`);
    return data;
  }

  async exportCorrectedDocument(text: string, format: 'pdf' | 'docx' | 'txt', title = 'Escrito Jurídico Corregido - LexVen'): Promise<void> {
    if (format === 'txt') {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      this.triggerDownload(blob, 'escrito_corregido_lexven.txt');
      return;
    }
    const res = await fetch(`${this.apiBase}/corrector/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, format, title }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    this.triggerDownload(blob, `escrito_corregido_lexven.${format}`);
  }

  private triggerDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async runOcr(fileOrName: File | string): Promise<OcrResponse> {
    this.setBotState('inspecting', 'Capturando texto y transcribiendo con IA local...');
    let res: Response;
    if (typeof fileOrName === 'string') {
      res = await fetch(`${this.apiBase}/ocr`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename: fileOrName, sample: true, role: this.role() }),
      });
    } else {
      const bytes = new Uint8Array(await fileOrName.arrayBuffer());
      res = await fetch(`${this.apiBase}/ocr?filename=${encodeURIComponent(fileOrName.name)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Filename': encodeURIComponent(fileOrName.name),
        },
        body: bytes,
      });
    }
    const data = await res.json();
    if (!res.ok) {
      this.setBotState('error', 'No se pudo transcribir el documento');
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    this.setBotState('verified', 'Transcripción OCR + IA completada');
    void this.refreshAuditLog();
    return data;
  }

  async transcribeAudio(wavBlob: Blob): Promise<{ text: string; engine: string }> {
    const bytes = new Uint8Array(await wavBlob.arrayBuffer());
    const res = await fetch(`${this.apiBase}/transcribe-audio?filename=dictado.wav`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Filename': 'dictado.wav',
      },
      body: bytes,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async streamBibliotecario(
    message: string,
    cuerpo: string,
    materia: string,
    docId: string | null,
    history: { role: 'user' | 'assistant'; content: string }[],
    callbacks: StreamCallbacks,
    signal?: AbortSignal,
  ): Promise<void> {
    this.setBotState('thinking', 'Consultando corpus local...');
    let sawDerogated = false;
    try {
      const response = await fetch(`${this.apiBase}/bibliotecario`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          cuerpo,
          materia,
          doc_id: docId,
          history,
          role: this.role(),
          stream: true,
        }),
        signal,
      });

      if (!response.ok || !response.body) {
        this.setBotState('error', 'Error de conexión local');
        callbacks.onError(`Error del servidor (${response.status})`);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const rawEvent of events) {
          const line = rawEvent
            .split('\n')
            .find((l) => l.startsWith('data:'));
          if (!line) continue;

          const data = JSON.parse(line.slice(5).trim());
          if (data.type === 'trace' && data.trace) {
            this.lastLatencyMs.set(data.trace.latency_ms ?? 380);
            sawDerogated = Boolean(data.trace.derogated_alert);
            callbacks.onTrace(data.trace);
          } else if (data.type === 'sources') {
            callbacks.onSources(data.sources ?? []);
          } else if (data.type === 'meta') {
            callbacks.onMeta(data.engine);
          } else if (data.type === 'token') {
            callbacks.onToken(data.token ?? '');
          } else if (data.type === 'done') {
            this.setBotState(
              sawDerogated ? 'strict' : 'verified',
              sawDerogated ? 'Alerta: Norma derogada' : 'Citas verificadas SHA-256',
            );
            callbacks.onDone();
            void this.refreshAuditLog();
          }
        }
      }
      this.setBotState(
        sawDerogated ? 'strict' : 'verified',
        sawDerogated ? 'Alerta: Norma derogada' : 'Citas verificadas SHA-256',
      );
      callbacks.onDone();
      void this.refreshAuditLog();
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        this.setBotState('verified', 'Consulta detenida');
        callbacks.onDone();
        return;
      }
      this.setBotState('error', 'Backend local desconectado');
      callbacks.onError('No se pudo conectar con el backend local en localhost:8000.');
    }
  }
}
