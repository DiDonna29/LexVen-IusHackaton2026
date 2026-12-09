export type JudicialRole = 'Juez' | 'Secretario' | 'Escribiente';
export type SlmProfile = 'Q4_K_M' | 'Q8_0';
export type ActiveTab =
  | 'dashboard'
  | 'bibliotecario'
  | 'corrector'
  | 'lapsos'
  | 'expedientes'
  | 'boveda'
  | 'ocr'
  | 'sync';
export type BotMood = 'verified' | 'thinking' | 'strict' | 'inspecting' | 'writing' | 'error';

export interface UploadedDocMeta {
  doc_id: string;
  filename: string;
  char_count: number;
  chunks_count: number;
  preview: string;
}

export interface LegalRecord {
  id: string;
  tipo: 'NORMA' | 'JURISPRUDENCIA';
  cuerpo: string;
  cuerpo_completo?: string;
  articulo?: string;
  titulo?: string;
  texto?: string;
  gaceta?: string;
  vigencia: 'VIGENTE' | 'REFORMADO' | 'DEROGADO';
  nota_vigencia?: string;
  sala?: string;
  sentencia?: string;
  fecha?: string;
  tema?: string;
  normativa?: string[];
  resumen?: string;
  ponente?: string;
  caracter?: 'Vinculante' | 'Reiterado';
  ratio_decidendi?: string;
  decisum?: string;
  palabras_clave?: string[];
  sha256: string;
  score?: number;
  match_mode?: string;
}

export interface ToolTrace {
  tool_call: string;
  params: {
    consulta: string;
    cuerpo: string;
    articulos_detectados: string[];
    temperature: number;
  };
  qdrant_filter: string;
  hybrid_pipeline: string;
  hits_count: number;
  sha256_integrity: string;
  derogated_alert: boolean;
  derogated_articles: string[];
  latency_ms: number;
}

export interface HealthResponse {
  status: string;
  corpus_count: number;
  articles_count: number;
  jurisprudence_count: number;
  tampered_bodies: string[];
  lfm3: {
    available: boolean;
    provider: string;
    model: string;
    installed_models?: string[];
    detail: string;
    setup_command?: string;
  };
}

export interface QuickCase {
  id: string;
  label: string;
  query: string;
  cuerpo: string;
  badge: string;
}

export interface SampleDraft {
  id: string;
  titulo: string;
  expediente: string;
  texto: string;
}

export interface TopicsResponse {
  salas: string[];
  materias: string[];
  cuerpos: string[];
  quick_cases: QuickCase[];
  suggestions: string[];
  sample_drafts: SampleDraft[];
}

export interface ProtectedEntity {
  tipo: string;
  valor: string;
  bloqueado: boolean;
  preservado: boolean;
}

export interface DiffSegment {
  type: 'equal' | 'delete' | 'insert';
  text: string;
}

export interface CorrectorResponse {
  original: string;
  corrected: string;
  diff: DiffSegment[];
  entities: ProtectedEntity[];
  integrity_ok: boolean;
  integrity_summary: string;
  anonymized: boolean;
}

export interface TemplateResponse {
  allowed: boolean;
  template_type?: string;
  content?: string;
  time_saved?: string;
  citations_verified?: string[];
  error?: string;
}

export interface AuditFinding {
  cita: string;
  estado: 'VIGENTE' | 'REFORMADO' | 'DEROGADO' | 'NO_VERIFICADO';
  severidad: 'success' | 'warning' | 'danger';
  detalle: string;
  gaceta?: string;
  sha256?: string;
}

export interface AuditFilingResponse {
  total_citas: number;
  derogadas: number;
  no_verificadas: number;
  estado_global: string;
  findings: AuditFinding[];
}

export interface CorpusBodySummary {
  cuerpo: string;
  nombre_oficial: string;
  gaceta: string;
  motor: string;
  total: number;
  vigentes: number;
  reformados: number;
  derogados: number;
  sha256: string;
  integridad: string;
  tampered: boolean;
  items: LegalRecord[];
}

export interface OcrResponse {
  engine: string;
  filename: string;
  pages: number;
  latency_ms: number;
  extracted_text: string;
  extracted_table: { campo: string; valor: string; confianza: string }[];
}

export interface AuditLogEntry {
  id: number;
  timestamp: string;
  operator: string;
  role: JudicialRole;
  action: string;
  expediente: string;
  detail: string;
  sha256: string;
}

export interface StreamCallbacks {
  onTrace: (trace: ToolTrace) => void;
  onSources: (sources: LegalRecord[]) => void;
  onMeta: (engine: { available: boolean; provider: string; model?: string }) => void;
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (err: string) => void;
}

export interface DeadlineRule {
  id: string;
  nombre: string;
  materia: string;
  dias: number;
  tipo: 'despacho' | 'continuos';
  norma: string;
  descripcion: string;
}

export interface DeadlineResult {
  rule_id: string;
  nombre: string;
  materia: string;
  norma: string;
  descripcion: string;
  dias: number;
  tipo_computo: string;
  fecha_inicio: string;
  fecha_vencimiento: string;
  fecha_vencimiento_iso: string;
  dias_restantes: number;
  estado: 'VENCIDO' | 'URGENTE' | 'EN_LAPSO';
}

export interface JudicialCase {
  expediente: string;
  materia: string;
  tribunal: string;
  partes: string;
  estado: string;
  severidad: 'info' | 'danger' | 'warning' | 'success';
  vence: string;
  resumen: string;
  borrador_inicial: string;
}

export interface FeedbackItem {
  id: number;
  timestamp: string;
  role: string;
  query: string;
  rating: 'up' | 'down';
  comment: string;
}

export interface PendingDelta {
  id: string;
  paquete: string;
  origen: string;
  nuevos_registros: number;
  derogatorias_actualizadas: number;
  sha256: string;
  estado: 'LISTO_PARA_VALIDAR' | 'SINCRONIZADO_Y_SELLADO';
}

export interface FeedbackSyncState {
  sync_mode: 'AIR_GAPPED' | 'HYBRID_SYNC_READY';
  last_sync: string;
  accuracy_pct: number;
  total_feedback: number;
  feedback_items: FeedbackItem[];
  pending_deltas: PendingDelta[];
}

export interface DashboardMetrics {
  total_records: number;
  articles_count: number;
  jurisprudence_count: number;
  derogados_count: number;
  expedientes_count: number;
  audit_count: number;
  accuracy_pct: number;
  sync_mode: 'AIR_GAPPED' | 'HYBRID_SYNC_READY';
  materia_distribution: { name: string; value: number }[];
  time_saved_series: { label: string; manual: number; lexven: number }[];
  recent_cases: JudicialCase[];
  lfm3: HealthResponse['lfm3'];
}
