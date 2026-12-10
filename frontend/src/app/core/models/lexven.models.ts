export type JudicialRole = 'Usuario';
export type SlmProfile = 'Q4_K_M';
export type ActiveTab =
  | 'dashboard'
  | 'bibliotecario'
  | 'corrector'
  | 'expedientes'
  | 'boveda'
  | 'ocr'
  | 'sync';
export type BotMood = 'verified' | 'thinking' | 'strict' | 'inspecting' | 'writing' | 'error';

export type AssistantPose = 'idle' | 'thinking' | 'searching' | 'talking' | 'success' | 'warning';

export const ASSISTANT_POSE_ASSETS: Record<AssistantPose, string> = {
  idle: 'assets/img/avatar/bot-greeting.png',
  thinking: 'assets/img/avatar/bot-thinking.png',
  searching: 'assets/img/avatar/bot-inspecting.png',
  talking: 'assets/img/avatar/bot-writing.png',
  success: 'assets/img/avatar/bot-verified.png',
  warning: 'assets/img/avatar/bot-strict.png',
};

export const ASSISTANT_POSE_LABELS: Record<AssistantPose, string> = {
  idle: 'En reposo',
  thinking: 'Analizando',
  searching: 'Consultando fuentes',
  talking: 'Respondiendo',
  success: 'Respuesta lista',
  warning: 'Alerta normativa',
};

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
  raw_original?: string;
  raw_corrected?: string;
  raw_diff?: DiffSegment[];
  anonymized_original?: string;
  anonymized_corrected?: string;
  anonymized_diff?: DiffSegment[];
  entities: ProtectedEntity[];
  linked_norms?: { titulo: string; vigencia: string; gaceta: string }[];
  ai_used?: boolean;
  ai_model?: string;
  integrity_ok: boolean;
  integrity_summary: string;
  anonymized: boolean;
}

export interface ChatHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface ChatHistoryRecord {
  id: string;
  titulo: string;
  materia: string;
  cuerpo: string;
  fecha: string;
  doc_filename?: string | null;
  alerta_vigencia: boolean;
  fuentes: string[];
  mensajes: ChatHistoryMessage[];
}

export interface ChatHistoryPageResponse {
  items: ChatHistoryRecord[];
  total: number;
  all_total: number;
  alert_count: number;
  page: number;
  page_size: number;
  total_pages: number;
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

export type DeviceCategory = 'Todas' | 'Smartwatch' | 'iOS' | 'Android' | 'Tablet' | 'Laptop';

export interface DevicePreset {
  id: string;
  name: string;
  category: Exclude<DeviceCategory, 'Todas'> | 'Desktop';
  osLabel: string;
  width: number;
  height: number;
  favorite?: boolean;
  isWatch?: boolean;
  shape?: 'round' | 'square' | 'phone' | 'tablet' | 'laptop';
  icon: string;
}

export const DEVICE_PRESETS: DevicePreset[] = [
  {
    id: 'desktop',
    name: 'Escritorio Completo (100%)',
    category: 'Desktop',
    osLabel: 'PC · Fluido',
    width: 0,
    height: 0,
    shape: 'laptop',
    icon: 'fa-desktop',
  },
  {
    id: 'iphone-15-pro-max',
    name: 'iPhone 15 Pro Max',
    category: 'iOS',
    osLabel: 'iOS 18',
    width: 430,
    height: 932,
    favorite: true,
    shape: 'phone',
    icon: 'fa-mobile-screen-button',
  },
  {
    id: 'galaxy-s24',
    name: 'Samsung Galaxy S24',
    category: 'Android',
    osLabel: 'Android 15',
    width: 360,
    height: 780,
    favorite: true,
    shape: 'phone',
    icon: 'fa-mobile-screen',
  },
  {
    id: 'ipad-mini',
    name: 'iPad Mini',
    category: 'Tablet',
    osLabel: 'iPadOS',
    width: 768,
    height: 1024,
    favorite: true,
    shape: 'tablet',
    icon: 'fa-tablet-screen-button',
  },
  {
    id: 'dell-latitude',
    name: 'Dell Latitude 14"',
    category: 'Laptop',
    osLabel: 'Windows / Canaima',
    width: 1366,
    height: 768,
    favorite: true,
    shape: 'laptop',
    icon: 'fa-laptop',
  },
  {
    id: 'galaxy-watch-round',
    name: 'Smartwatch Circular AMOLED',
    category: 'Smartwatch',
    osLabel: 'Wear OS',
    width: 280,
    height: 280,
    favorite: true,
    isWatch: true,
    shape: 'round',
    icon: 'fa-clock',
  },
  {
    id: 'apple-watch-9',
    name: 'Apple Watch Series 9',
    category: 'Smartwatch',
    osLabel: 'watchOS',
    width: 242,
    height: 294,
    favorite: true,
    isWatch: true,
    shape: 'square',
    icon: 'fa-clock',
  },
  {
    id: 'iphone-15',
    name: 'iPhone 15 / 14',
    category: 'iOS',
    osLabel: 'iOS 18',
    width: 390,
    height: 844,
    shape: 'phone',
    icon: 'fa-mobile-screen-button',
  },
  {
    id: 'iphone-se',
    name: 'iPhone SE',
    category: 'iOS',
    osLabel: 'iOS',
    width: 375,
    height: 667,
    shape: 'phone',
    icon: 'fa-mobile-screen-button',
  },
  {
    id: 'galaxy-s24-ultra',
    name: 'Galaxy S24 Ultra',
    category: 'Android',
    osLabel: 'Android 15',
    width: 412,
    height: 915,
    shape: 'phone',
    icon: 'fa-mobile-screen',
  },
  {
    id: 'pixel-8',
    name: 'Google Pixel 8',
    category: 'Android',
    osLabel: 'Android 15',
    width: 412,
    height: 915,
    shape: 'phone',
    icon: 'fa-mobile-screen',
  },
  {
    id: 'xiaomi-13',
    name: 'Xiaomi 13 Pro',
    category: 'Android',
    osLabel: 'HyperOS',
    width: 393,
    height: 851,
    shape: 'phone',
    icon: 'fa-mobile-screen',
  },
  {
    id: 'galaxy-z-flip',
    name: 'Galaxy Z Flip',
    category: 'Android',
    osLabel: 'Android',
    width: 360,
    height: 820,
    shape: 'phone',
    icon: 'fa-mobile-screen',
  },
  {
    id: 'ipad-pro',
    name: 'iPad Pro 11"',
    category: 'Tablet',
    osLabel: 'iPadOS',
    width: 834,
    height: 1194,
    shape: 'tablet',
    icon: 'fa-tablet-screen-button',
  },
  {
    id: 'galaxy-tab-s9',
    name: 'Samsung Tab S9',
    category: 'Tablet',
    osLabel: 'Android',
    width: 800,
    height: 1280,
    shape: 'tablet',
    icon: 'fa-tablet-screen-button',
  },
  {
    id: 'macbook-16',
    name: 'MacBook Pro 16"',
    category: 'Laptop',
    osLabel: 'macOS',
    width: 1440,
    height: 900,
    shape: 'laptop',
    icon: 'fa-laptop',
  },
];
