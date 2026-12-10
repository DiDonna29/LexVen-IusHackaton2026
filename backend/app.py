import base64
import json
import os
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

from documents import DocumentStore, extract_text_from_bytes
from forensic_tools import (
    SAMPLE_DRAFTS,
    AuditLogger,
    audit_party_filing,
    build_docx_bytes,
    build_pdf_bytes,
    correct_legal_text,
    generate_forensic_template,
    run_local_ocr,
    transcribe_wav_audio,
)
from legal_workspace import (
    DEADLINE_RULES,
    ChatHistoryStore,
    ExpedientesStore,
    FeedbackSyncStore,
    calculate_procedural_deadline,
)
from lfm3_client import build_fallback_answer, check_status, stream_lfm3_chat
from rag import JurisprudenceRAG

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "jurisprudencia_ve.json"
CORPUS_FILE = BASE_DIR / "corpus_ve.json"

rag = JurisprudenceRAG(DATA_FILE, CORPUS_FILE)
doc_store = DocumentStore()
audit_log = AuditLogger()
expedientes_store = ExpedientesStore()
chat_history_store = ChatHistoryStore()
feedback_sync = FeedbackSyncStore()
MAX_UPLOAD_BYTES = 10 * 1024 * 1024

SYSTEM_PROMPT = (
    "Eres LEX AI, el asistente jurídico inteligente de LexVen para el derecho venezolano (CRBV, Código Civil, Penal, CPC, Infogobierno y TSJ). "
    "Axioma: Toda afirmación jurídica se cita con fuente oficial, sentencia y fecha de gaceta, o no se emite. "
    "No inventes normas ni países extranjeros. Responde de forma breve, clara, interactiva y forense usando ÚNICAMENTE las fuentes y cálculos entregados. "
    "Solo indica DEROGADO si el texto del contexto tiene vigencia=DEROGADO; nunca llames derogado a un artículo VIGENTE o REFORMADO."
)

QUICK_CASES = [
    {
        "id": "case-crbv",
        "label": "Art. 26 y 257 CRBV — Tutela judicial efectiva",
        "query": "Art. 26 y 257 CRBV tutela judicial efectiva y celeridad procesal",
        "cuerpo": "CRBV (1999)",
        "badge": "Exacta · CRBV",
    },
    {
        "id": "case-penal",
        "label": "Art. 65 Código Penal — Legítima defensa",
        "query": "Art. 65 Código Penal legítima defensa",
        "cuerpo": "Código Penal",
        "badge": "Exacta · Penal",
    },
    {
        "id": "case-derogado",
        "label": "Verificar Art. 73 y 159 Código Civil (Derogados)",
        "query": "Verificar vigencia Art. 73 y Art. 159 del Código Civil",
        "cuerpo": "Código Civil",
        "badge": "Vigencia · Alerta",
    },
    {
        "id": "case-tsj",
        "label": "Criterio vinculante TSJ sobre debido proceso y retardo procesal",
        "query": "Criterio vinculante Sala Constitucional debido proceso tutela judicial efectiva y retardo procesal",
        "cuerpo": "Jurisprudencia TSJ",
        "badge": "Semántica · TSJ",
    },
]

SUGGESTED_QUESTIONS = [c["query"] for c in QUICK_CASES]


def handle_chat_payload(payload: dict[str, Any]) -> tuple[int, dict[str, Any]]:
    """Build hybrid tool-grounded context, optional attached document context, and LLM messages."""
    t0 = time.perf_counter()
    message = (payload.get("message") or "").strip()
    sala = payload.get("sala")
    cuerpo = payload.get("cuerpo")
    materia = payload.get("materia")
    doc_id = (payload.get("doc_id") or "").strip()
    history = payload.get("history") or []

    if not message and not doc_id:
        return 400, {"error": "Escribe una consulta o anexa un documento."}

    if not message and doc_id:
        message = "Analiza íntegramente el documento anexado conforme al derecho venezolano vigente."

    doc_ctx = doc_store.retrieve_context(doc_id, message, top_k=4) if doc_id else None
    if doc_id and not doc_ctx:
        return 404, {"error": "El documento anexado expiró o no existe. Vuelve a adjuntarlo."}

    rag_query = f"{message} {doc_ctx['excerpt_text'][:600]}" if doc_ctx else message

    search_out = rag.hybrid_search(
        rag_query,
        top_k=4,
        cuerpo=cuerpo if cuerpo and cuerpo != "Todos" else None,
        sala=sala if sala and sala != "Todas" else None,
        materia=materia if materia and materia != "Todas" else None,
        include_derogados=True,
    )
    sources = search_out["results"]
    trace = search_out["trace"]
    latency_ms = max(120, int((time.perf_counter() - t0) * 1000) + 180)
    trace["latency_ms"] = latency_ms

    context_text = rag.format_context(sources)
    messages: list[dict[str, str]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    for turn in history[-4:]:
        role = turn.get("role")
        content = (turn.get("content") or "").strip()
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content})

    sections = [
        f"CONTEXTO JURÍDICO OFICIAL RECUPERADO POR HERRAMIENTAS LOCALES:\n{context_text}",
    ]
    if doc_ctx:
        sections.append(
            f"DOCUMENTO ANEXADO ({doc_ctx['filename']}, {doc_ctx['char_count']} caracteres):\n"
            f"{doc_ctx['excerpt_text']}"
        )

    # Si la consulta menciona lapsos, plazos o vencimientos procesales, inyecta el cálculo exacto en chat
    q_low = message.lower()
    if any(k in q_low for k in ("lapso", "plazo", "vencimiento", "contestacion", "contestación", "apelacion", "apelación", "pruebas", "casacion", "casación", "computo", "cómputo")):
        matched_rule = "cpc_contestacion"
        if "apel" in q_low:
            matched_rule = "cpc_apelacion" if "labor" not in q_low and "loptra" not in q_low else "loptra_apelacion"
        elif "evacu" in q_low:
            matched_rule = "cpc_evacuacion_pruebas"
        elif "promoc" in q_low or "prueba" in q_low:
            matched_rule = "cpc_promocion_pruebas"
        elif "casac" in q_low:
            matched_rule = "cpc_casacion"
        elif "penal" in q_low or "copp" in q_low:
            matched_rule = "copp_apelacion_auto"
        elif "contencioso" in q_low or "lojca" in q_low:
            matched_rule = "lojca_nulidad_caducidad"
        calc = calculate_procedural_deadline(matched_rule, "")
        sections.append(
            "REFERENCIA DE CÓMPUTO DE LAPSO PROCESAL (CONSULTA EXCEPCIONAL):\n"
            f"- Acto: {calc['nombre']} ({calc['norma']}, {calc['materia']})\n"
            f"- Duración: {calc['dias']} días ({calc['tipo_computo']})\n"
            f"- Ejemplo desde hoy ({calc['fecha_inicio']}): vence el {calc['fecha_vencimiento']} ({calc['descripcion']})"
        )

    sections.append(f"CONSULTA DEL USUARIO:\n{message}")

    messages.append({"role": "user", "content": "\n\n".join(sections)})
    return 200, {
        "message": message,
        "sources": sources,
        "trace": trace,
        "doc_info": {
            "doc_id": doc_ctx["doc_id"],
            "filename": doc_ctx["filename"],
            "char_count": doc_ctx["char_count"],
            "chunks_used": doc_ctx["chunks_used"],
            "chunks_total": doc_ctx["chunks_total"],
        }
        if doc_ctx
        else None,
        "messages": messages,
    }


class LexVEHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        return

    def _send_cors(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Filename")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS")

    def _send_json(self, status: int, data: Any) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _send_sse(self, event: dict[str, Any]) -> None:
        chunk = f"data: {json.dumps(event, ensure_ascii=False)}\n\n".encode("utf-8")
        self.wfile.write(chunk)
        self.wfile.flush()

    def _read_json(self) -> dict[str, Any] | None:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            return json.loads(raw.decode("utf-8"))
        except json.JSONDecodeError:
            return None

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self._send_json(200, {
                "status": "ok",
                "corpus_count": len(rag.unified_records),
                "articles_count": len(rag.articles),
                "jurisprudence_count": len(rag.docs),
                "tampered_bodies": sorted(rag.tampered_bodies),
                "lfm3": check_status(),
            })
            return

        if parsed.path == "/api/topics":
            salas = sorted({doc["sala"] for doc in rag.docs})
            cuerpos = [
                "Todos",
                "CRBV (1999)",
                "Código Civil",
                "Código Penal",
                "CPC / Infogobierno",
                "Jurisprudencia TSJ",
            ]
            self._send_json(200, {
                "salas": ["Todas", *salas],
                "materias": rag.materias(),
                "cuerpos": cuerpos,
                "quick_cases": QUICK_CASES,
                "suggestions": SUGGESTED_QUESTIONS,
                "sample_drafts": SAMPLE_DRAFTS,
            })
            return

        if parsed.path == "/api/corpus":
            self._send_json(200, {
                "bodies": rag.get_corpus_summary(),
                "total_records": len(rag.unified_records),
                "tampered_bodies": sorted(rag.tampered_bodies),
            })
            return

        if parsed.path == "/api/audit-log":
            self._send_json(200, {"entries": audit_log.entries})
            return

        if parsed.path == "/api/dashboard":
            materia_counts: dict[str, int] = {}
            for doc in rag.docs:
                m = doc.get("materia", "General")
                materia_counts[m] = materia_counts.get(m, 0) + 1
            for art in rag.articles:
                c = art.get("cuerpo", "")
                m = "Constitucional" if "CRBV" in c or "Infogobierno" in c else ("Penal" if "Penal" in c else "Civil")
                materia_counts[m] = materia_counts.get(m, 0) + 1

            fb_state = feedback_sync.get_state()
            self._send_json(200, {
                "total_records": len(rag.unified_records),
                "articles_count": len(rag.articles),
                "jurisprudence_count": len(rag.docs),
                "derogados_count": sum(1 for r in rag.unified_records if r.get("vigencia") == "DEROGADO"),
                "expedientes_count": len(expedientes_store.cases),
                "audit_count": len(audit_log.entries),
                "accuracy_pct": fb_state["accuracy_pct"],
                "sync_mode": fb_state["sync_mode"],
                "materia_distribution": [
                    {"name": k, "value": v} for k, v in sorted(materia_counts.items(), key=lambda x: x[1], reverse=True)
                ],
                "time_saved_series": [
                    {"label": "Autos Sustanciación", "manual": 42, "lexven": 12},
                    {"label": "Búsqueda TSJ", "manual": 65, "lexven": 2},
                    {"label": "Auditoría Vigencia", "manual": 35, "lexven": 1},
                    {"label": "Corrección Escritos", "manual": 28, "lexven": 6},
                ],
                "recent_cases": expedientes_store.cases[:4],
                "lfm3": check_status(),
            })
            return

        if parsed.path == "/api/lapsos":
            rules = [{"id": k, **v} for k, v in DEADLINE_RULES.items()]
            self._send_json(200, {"rules": rules})
            return

        if parsed.path == "/api/expedientes":
            self._send_json(200, {"cases": expedientes_store.list_cases()})
            return

        if parsed.path == "/api/chat-history":
            qs = parse_qs(parsed.query)
            q = (qs.get("q", [""])[0]).strip()
            materia = (qs.get("materia", ["Todas"])[0]).strip()
            page = int(qs.get("page", ["1"])[0] or "1")
            page_size = int(qs.get("page_size", ["6"])[0] or "6")
            self._send_json(200, chat_history_store.query(q=q, materia=materia, page=page, page_size=page_size))
            return

        if parsed.path == "/api/feedback-sync":
            self._send_json(200, feedback_sync.get_state())
            return

        if parsed.path == "/api/jurisprudence":
            qs = parse_qs(parsed.query)
            q = (qs.get("q", [""])[0]).strip()
            sala = qs.get("sala", [None])[0]
            cuerpo = qs.get("cuerpo", [None])[0]
            if q:
                out = rag.hybrid_search(q, top_k=8, cuerpo=cuerpo, sala=sala)
                results = out["results"]
            else:
                results = [
                    d for d in rag.unified_records
                    if (not sala or sala == "Todas" or d.get("sala") == sala)
                    and (not cuerpo or cuerpo == "Todos" or d.get("cuerpo") == cuerpo)
                ]
            self._send_json(200, {"items": results, "total": len(results)})
            return

        # Serve compiled Angular SPA when accessed directly (portable USB / production single-port mode)
        if not parsed.path.startswith("/api/"):
            dist_dir = BASE_DIR.parent / "frontend" / "dist" / "frontend" / "browser"
            if dist_dir.exists():
                import mimetypes
                rel = parsed.path.lstrip("/") or "index.html"
                candidate = (dist_dir / rel).resolve()
                if not str(candidate).startswith(str(dist_dir.resolve())) or not candidate.is_file():
                    candidate = dist_dir / "index.html"
                if candidate.is_file():
                    mime, _ = mimetypes.guess_type(str(candidate))
                    body = candidate.read_bytes()
                    self.send_response(200)
                    self._send_cors()
                    self.send_header("Content-Type", mime or "application/octet-stream")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return

        self._send_json(404, {"error": "Ruta no encontrada"})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/documents/"):
            doc_id = parsed.path.split("/api/documents/", 1)[1].strip("/")
            deleted = doc_store.delete(doc_id)
            self._send_json(200 if deleted else 404, {"deleted": deleted})
            return
        if parsed.path.startswith("/api/chat-history/"):
            sid = parsed.path.split("/api/chat-history/", 1)[1].strip("/")
            deleted = chat_history_store.delete(sid)
            self._send_json(200 if deleted else 404, {"deleted": deleted})
            return
        self._send_json(404, {"error": "Ruta no encontrada"})

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/documents":
            self._handle_upload(parsed)
            return

        if parsed.path == "/api/corrector/extract":
            self._handle_corrector_extract(parsed)
            return

        if parsed.path == "/api/corpus/add":
            self._handle_corpus_add(parsed)
            return

        if parsed.path == "/api/ocr":
            self._handle_ocr_request(parsed)
            return

        if parsed.path == "/api/transcribe-audio":
            self._handle_audio_transcribe(parsed)
            return

        payload = self._read_json()
        if payload is None:
            self._send_json(400, {"error": "JSON inválido."})
            return

        role = payload.get("role", "Usuario")
        expediente = payload.get("expediente", "AP11-V-2026-004812")

        if parsed.path == "/api/corpus/tamper":
            cuerpo = payload.get("cuerpo", "Código Civil")
            tamper = bool(payload.get("tamper", True))
            res = rag.toggle_tamper(cuerpo, tamper)
            audit_log.record(
                role=role,
                action="SIMULACION_INTEGRIDAD_SHA256" if tamper else "RESTAURACION_INTEGRIDAD_SHA256",
                detail=f"{'Simulación de alteración bloqueada' if tamper else 'Integridad restaurada'} en {cuerpo}",
                expediente="BOVEDA-CORPUS",
            )
            self._send_json(200, {**res, "bodies": rag.get_corpus_summary()})
            return

        if parsed.path == "/api/corrector":
            text = (payload.get("text") or "").strip()
            anonymize = bool(payload.get("anonymize", False))
            if not text:
                self._send_json(400, {"error": "El borrador está vacío."})
                return
            result = correct_legal_text(text, anonymize=anonymize, rag=rag)
            audit_log.record(
                role=role,
                action="CORRECCION_JURIDICA_IA",
                detail=f"{result['integrity_summary']} | Anonimización: {'ON' if anonymize else 'OFF'}",
                expediente=expediente,
            )
            self._send_json(200, result)
            return

        if parsed.path == "/api/corrector/export":
            text = (payload.get("text") or "").strip()
            fmt = (payload.get("format") or "txt").lower().strip(".")
            title = (payload.get("title") or "Escrito Jurídico Corregido - LexVen").strip()
            if not text:
                self._send_json(400, {"error": "No hay texto corregido para descargar."})
                return
            if fmt == "docx":
                data = build_docx_bytes(text, title=title)
                mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                fname = "escrito_corregido_lexven.docx"
            elif fmt == "pdf":
                data = build_pdf_bytes(text, title=title)
                mime = "application/pdf"
                fname = "escrito_corregido_lexven.pdf"
            else:
                data = text.encode("utf-8")
                mime = "text/plain; charset=utf-8"
                fname = "escrito_corregido_lexven.txt"

            self.send_response(200)
            self._send_cors()
            self.send_header("Content-Type", mime)
            self.send_header("Content-Disposition", f'attachment; filename="{fname}"')
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if parsed.path == "/api/plantillas":
            result = generate_forensic_template(
                template_type=payload.get("template_type", "auto_interlocutorio"),
                expediente=expediente,
                partes=payload.get("partes", ""),
                asunto=payload.get("asunto", ""),
                role=role,
            )
            audit_log.record(
                role=role,
                action="PLANTILLA_FORENSE_ASISTIDA" if result.get("allowed") else "RBAC_ACCESO_DENEGADO",
                detail=result.get("error") or f"Generado: {payload.get('template_type')}",
                expediente=expediente,
            )
            status = 200 if result.get("allowed") else 403
            self._send_json(status, result)
            return

        if parsed.path == "/api/auditar-escrito":
            text = (payload.get("text") or "").strip()
            if not text:
                self._send_json(400, {"error": "El escrito a auditar está vacío."})
                return
            result = audit_party_filing(text, rag)
            audit_log.record(
                role=role,
                action="AUDITORIA_PREVENTIVA_VIGENCIA",
                detail=f"{result['estado_global']} ({result['derogadas']} citas derogadas)",
                expediente=expediente,
            )
            self._send_json(200, result)
            return

        if parsed.path == "/api/audit-log":
            entry = audit_log.record(
                role=role,
                action=payload.get("action", "EVENTO_UI"),
                detail=payload.get("detail", "Acción registrada"),
                expediente=expediente,
            )
            self._send_json(200, {"entry": entry, "entries": audit_log.entries})
            return

        if parsed.path == "/api/lapsos":
            res = calculate_procedural_deadline(
                rule_id=payload.get("rule_id", "cpc_contestacion"),
                start_date_str=payload.get("start_date", ""),
                custom_mode=payload.get("custom_mode"),
            )
            audit_log.record(
                role=role,
                action="CALCULO_LAPSO_PROCESAL",
                detail=f"{res['nombre']} ({res['norma']}): vence {res['fecha_vencimiento']}",
                expediente=expediente,
            )
            self._send_json(200, res)
            return

        if parsed.path == "/api/expedientes":
            created = expedientes_store.add_case(payload)
            audit_log.record(
                role=role,
                action="REGISTRO_EXPEDIENTE_LOCAL",
                detail=f"{created['expediente']} ({created['materia']}): {created['partes']}",
                expediente=created["expediente"],
            )
            self._send_json(200, {"case": created, "cases": expedientes_store.list_cases()})
            return

        if parsed.path == "/api/chat-history":
            rec = chat_history_store.upsert(payload)
            self._send_json(200, {"record": rec})
            return

        if parsed.path == "/api/feedback":
            item = feedback_sync.add_feedback(
                role=role,
                query=payload.get("query", "Consulta jurídica"),
                rating=payload.get("rating", "up"),
                comment=payload.get("comment", ""),
            )
            audit_log.record(
                role=role,
                action="RETROALIMENTACION_IA_LOCAL",
                detail=f"Valoración '{item['rating']}' registrada localmente para calibración RAG",
                expediente=expediente,
            )
            self._send_json(200, {"item": item, "state": feedback_sync.get_state()})
            return

        if parsed.path == "/api/sync/toggle":
            mode = payload.get("sync_mode", "AIR_GAPPED")
            feedback_sync.sync_mode = mode if mode in {"AIR_GAPPED", "HYBRID_SYNC_READY"} else "AIR_GAPPED"
            audit_log.record(
                role=role,
                action="CAMBIO_MODO_CONECTIVIDAD",
                detail=f"Modo de red cambiado a {feedback_sync.sync_mode}",
                expediente="SISTEMA-LEXVEN",
            )
            self._send_json(200, feedback_sync.get_state())
            return

        if parsed.path == "/api/sync/apply":
            delta_id = payload.get("delta_id", "")
            res = feedback_sync.apply_delta(delta_id)
            if res.get("ok"):
                audit_log.record(
                    role=role,
                    action="SYNC_CORPUS_FIRMADO_SHA256",
                    detail=f"Paquete validado y sellado: {res['delta']['paquete']}",
                    expediente="BOVEDA-CORPUS",
                )
            self._send_json(200 if res.get("ok") else 404, {**res, "state": feedback_sync.get_state()})
            return

        if parsed.path not in {"/api/chat", "/api/bibliotecario"}:
            self._send_json(404, {"error": "Ruta no encontrada"})
            return

        status, prep = handle_chat_payload(payload)
        if status != 200:
            self._send_json(status, prep)
            return

        use_stream = payload.get("stream", True)
        sources = prep["sources"]
        trace = prep["trace"]
        messages = prep["messages"]
        message = prep["message"]

        audit_log.record(
            role=role,
            action=f"BIBLIOTECARIO_{trace['tool_call'].upper()}",
            detail=f"Consulta: '{message[:70]}' ({trace['hits_count']} citas | {trace['latency_ms']} ms)",
            expediente=expediente,
        )

        if not use_stream:
            try:
                engine, gen = stream_lfm3_chat(messages)
                answer = "".join(gen)
                self._send_json(200, {
                    "answer": answer,
                    "sources": sources,
                    "trace": trace,
                    "engine": engine,
                })
            except Exception:
                self._send_json(200, {
                    "answer": build_fallback_answer(message, sources),
                    "sources": sources,
                    "trace": trace,
                    "engine": {"available": False, "provider": "local-rag-tool-engine"},
                })
            return

        self.send_response(200)
        self._send_cors()
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-cache")
        self.send_header("Connection", "close")
        self.end_headers()

        try:
            self._send_sse({"type": "trace", "trace": trace})
            self._send_sse({"type": "sources", "sources": sources, "doc_info": prep.get("doc_info")})
            derogados = [s for s in sources if s.get("vigencia") == "DEROGADO"]
            if derogados:
                art_list = ", ".join(f"{d['articulo']} ({d['cuerpo']})" for d in derogados)
                self._send_sse({
                    "type": "token",
                    "token": f"⚠️ **CONTROL DE VIGENCIA:** Norma(s) **DEROGADA(S)** detectada(s): {art_list}.\n\n",
                })
            try:
                engine, token_gen = stream_lfm3_chat(messages)
                self._send_sse({"type": "meta", "engine": engine})
                has_tokens = False
                for token in token_gen:
                    has_tokens = True
                    self._send_sse({"type": "token", "token": token})
                if not has_tokens:
                    self._send_sse({
                        "type": "token",
                        "token": build_fallback_answer(message, sources),
                    })
            except Exception:
                self._send_sse({
                    "type": "meta",
                    "engine": {"available": False, "provider": "local-rag-tool-engine"},
                })
                self._send_sse({
                    "type": "token",
                    "token": build_fallback_answer(message, sources),
                })
            self._send_sse({"type": "done"})
        except (BrokenPipeError, ConnectionResetError):
            return

    def _read_uploaded_bytes(self, parsed: Any) -> tuple[str, bytes, dict[str, Any]]:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            raise ValueError("Archivo vacío.")
        if length > MAX_UPLOAD_BYTES:
            raise ValueError("El archivo supera el límite de 10 MB.")

        raw = self.rfile.read(length)
        content_type = (self.headers.get("Content-Type") or "").lower()
        if "application/json" in content_type:
            body = json.loads(raw.decode("utf-8"))
            filename = body.get("filename") or "documento.txt"
            b64 = body.get("content_base64") or ""
            raw_bytes = base64.b64decode(b64) if b64 else b""
            return filename, raw_bytes, body

        qs = parse_qs(parsed.query)
        header_name = self.headers.get("X-Filename")
        filename = unquote(header_name or qs.get("filename", ["documento.txt"])[0])
        return filename, raw, {}

    def _handle_upload(self, parsed: Any) -> None:
        try:
            filename, raw_bytes, _ = self._read_uploaded_bytes(parsed)
            meta = doc_store.add_document(filename, raw_bytes)
            audit_log.record(
                role="Usuario",
                action="DOCUMENTO_ANEXADO_LOCAL",
                detail=f"{meta['filename']} ({meta['char_count']} chars, {meta['chunks_count']} fragmentos)",
                expediente="ANEXO-DOC",
            )
            self._send_json(200, meta)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(400, {"error": f"Error procesando documento: {exc}"})

    def _handle_corrector_extract(self, parsed: Any) -> None:
        try:
            filename, raw_bytes, _ = self._read_uploaded_bytes(parsed)
            ext = Path(filename).suffix.lower()
            if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}:
                ocr_out = run_local_ocr(filename, raw_bytes=raw_bytes, is_sample=False)
                text = (ocr_out.get("extracted_text") or "").strip()
            else:
                text = extract_text_from_bytes(filename, raw_bytes)
            self._send_json(200, {"filename": Path(filename).name, "text": text})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(400, {"error": f"Error extrayendo archivo: {exc}"})

    def _handle_corpus_add(self, parsed: Any) -> None:
        try:
            from documents import chunk_text
            qs = parse_qs(parsed.query)
            content_type = (self.headers.get("Content-Type") or "").lower()
            entries: list[dict[str, Any]] = []

            if "application/json" in content_type:
                length = int(self.headers.get("Content-Length", "0"))
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                cuerpo = (body.get("cuerpo") or "Normativa Incorporada").strip()
                articulo = (body.get("articulo") or "Art. s/n").strip()
                titulo = (body.get("titulo") or articulo).strip()
                gaceta = (body.get("gaceta") or "Documento incorporado localmente").strip()
                vigencia = (body.get("vigencia") or "VIGENTE").strip()
                texto = (body.get("texto") or "").strip()
                if body.get("content_base64") and body.get("filename"):
                    raw_bytes = base64.b64decode(body["content_base64"])
                    texto = extract_text_from_bytes(body["filename"], raw_bytes)
                if not texto:
                    raise ValueError("El texto normativo no puede estar vacío.")
                chunks = chunk_text(texto, chunk_size=1400, overlap=120)
                for idx, ch in enumerate(chunks, start=1):
                    art_label = articulo if len(chunks) == 1 else f"{articulo} (Parte {idx}/{len(chunks)})"
                    entries.append({
                        "cuerpo": cuerpo,
                        "articulo": art_label,
                        "titulo": titulo,
                        "gaceta": gaceta,
                        "vigencia": vigencia,
                        "texto": ch,
                    })
            else:
                filename, raw_bytes, _ = self._read_uploaded_bytes(parsed)
                ext = Path(filename).suffix.lower()
                if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}:
                    ocr_out = run_local_ocr(filename, raw_bytes=raw_bytes, is_sample=False)
                    texto = (ocr_out.get("extracted_text") or "").strip()
                else:
                    texto = extract_text_from_bytes(filename, raw_bytes)
                cuerpo = unquote(qs.get("cuerpo", ["Normativa Incorporada"])[0]).strip() or "Normativa Incorporada"
                vigencia = unquote(qs.get("vigencia", ["VIGENTE"])[0]).strip() or "VIGENTE"
                titulo_base = unquote(qs.get("titulo", [Path(filename).stem])[0]).strip() or Path(filename).stem
                gaceta = unquote(qs.get("gaceta", [f"Archivo: {Path(filename).name}"])[0]).strip()
                chunks = chunk_text(texto, chunk_size=1400, overlap=120)
                for idx, ch in enumerate(chunks, start=1):
                    entries.append({
                        "cuerpo": cuerpo,
                        "articulo": f"Sec. {idx}/{len(chunks)}" if len(chunks) > 1 else "Documento completo",
                        "titulo": titulo_base,
                        "gaceta": gaceta,
                        "vigencia": vigencia,
                        "texto": ch,
                    })

            res = rag.add_custom_norms(entries)
            audit_log.record(
                role="Usuario",
                action="ALTA_NORMATIVA_LOCAL",
                detail=f"Incorporado(s) {res['added_count']} registro(s) normativo(s) al corpus local (Total: {res['total_records']})",
                expediente="CORPUS-NORMATIVO",
            )
            self._send_json(200, res)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(400, {"error": f"Error incorporando normativa: {exc}"})

    def _handle_ocr_request(self, parsed: Any) -> None:
        try:
            filename, raw_bytes, body = self._read_uploaded_bytes(parsed)
            is_sample = bool(body.get("sample")) or (not raw_bytes)
            result = run_local_ocr(filename, raw_bytes=raw_bytes if raw_bytes else None, is_sample=is_sample)
            audit_log.record(
                role="Usuario",
                action="EXTRACCION_OCR_IA_LOCAL",
                detail=f"Transcripción local de '{result['filename']}' ({result['pages']} págs.)",
                expediente="OCR-LOCAL",
            )
            self._send_json(200, result)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(400, {"error": f"Error ejecutando OCR local: {exc}"})

    def _handle_audio_transcribe(self, parsed: Any) -> None:
        try:
            _, raw_bytes, _ = self._read_uploaded_bytes(parsed)
            res = transcribe_wav_audio(raw_bytes)
            self._send_json(200, res)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._send_json(400, {"error": f"Error transcribiendo audio: {exc}"})


def main() -> None:
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", "8000"))
    server = ThreadingHTTPServer((host, port), LexVEHandler)
    print(f"LexVen backend escuchando en http://{host}:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
