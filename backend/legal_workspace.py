from datetime import date, datetime, timedelta
from typing import Any


DEADLINE_RULES: dict[str, dict[str, Any]] = {
    "cpc_contestacion": {
        "nombre": "Contestación de la Demanda / Cuestiones Previas",
        "materia": "Civil",
        "dias": 20,
        "tipo": "despacho",
        "norma": "Art. 344 y Art. 346 CPC",
        "descripcion": "Lapso ordinario de emplazamiento tras practicada la citación.",
    },
    "cpc_promocion_pruebas": {
        "nombre": "Promoción de Pruebas (Juicio Ordinario)",
        "materia": "Civil",
        "dias": 15,
        "tipo": "despacho",
        "norma": "Art. 388 y Art. 396 CPC",
        "descripcion": "Primer lapso probatorio vencido el lapso de contestación.",
    },
    "cpc_evacuacion_pruebas": {
        "nombre": "Evacuación de Pruebas",
        "materia": "Civil",
        "dias": 30,
        "tipo": "despacho",
        "norma": "Art. 400 CPC",
        "descripcion": "Lapso para evacuar las pruebas admitidas por el Tribunal.",
    },
    "cpc_apelacion": {
        "nombre": "Recurso de Apelación Civil",
        "materia": "Civil",
        "dias": 5,
        "tipo": "despacho",
        "norma": "Art. 298 CPC",
        "descripcion": "Término para apelar de la sentencia definitiva o interlocutoria.",
    },
    "cpc_casacion_anuncio": {
        "nombre": "Anuncio de Recurso de Casación Civil",
        "materia": "Civil",
        "dias": 10,
        "tipo": "despacho",
        "norma": "Art. 314 CPC",
        "descripcion": "Anuncio ante el Tribunal Superior que dictó la sentencia.",
    },
    "cpc_casacion_formalizacion": {
        "nombre": "Formalización de Casación Civil",
        "materia": "Civil",
        "dias": 40,
        "tipo": "continuos",
        "norma": "Art. 317 CPC",
        "descripcion": "Días continuos (más término de distancia) ante la Sala de Casación Civil.",
    },
    "lopt_audiencia_preliminar": {
        "nombre": "Fijación de Audiencia Preliminar Laboral",
        "materia": "Laboral",
        "dias": 10,
        "tipo": "despacho",
        "norma": "Art. 128 LOPT",
        "descripcion": "Décimo día hábil siguiente a la constancia de notificación del demandado.",
    },
    "copp_apelacion_auto": {
        "nombre": "Apelación de Autos Penales",
        "materia": "Penal",
        "dias": 5,
        "tipo": "despacho",
        "norma": "Art. 440 COPP",
        "descripcion": "Lapso para interponer recurso fundado contra autos del Juez de Control.",
    },
    "copp_apelacion_sentencia": {
        "nombre": "Apelación de Sentencia Definitiva Penal",
        "materia": "Penal",
        "dias": 10,
        "tipo": "despacho",
        "norma": "Art. 445 COPP",
        "descripcion": "Lapso siguiente a la notificación de la sentencia de juicio.",
    },
    "lojca_caducidad": {
        "nombre": "Caducidad de Demanda de Nulidad (Efectos Particulares)",
        "materia": "Contencioso-Administrativo",
        "dias": 180,
        "tipo": "continuos",
        "norma": "Art. 32.1 LOJCA",
        "descripcion": "Días continuos contados desde la notificación del acto administrativo.",
    },
}


def calculate_procedural_deadline(rule_id: str, start_date_str: str, custom_mode: str | None = None) -> dict[str, Any]:
    """Calculate expiration date for Venezuelan procedural deadlines."""
    rule = DEADLINE_RULES.get(rule_id, DEADLINE_RULES["cpc_contestacion"])
    try:
        start_dt = datetime.strptime(start_date_str, "%Y-%m-%d").date()
    except ValueError:
        start_dt = date.today()

    count_type = custom_mode if custom_mode in {"despacho", "continuos"} else rule["tipo"]
    days_target = int(rule["dias"])

    cur = start_dt
    counted = 0
    while counted < days_target:
        cur += timedelta(days=1)
        if count_type == "continuos":
            counted += 1
        else:
            # Skip Saturday (5) and Sunday (6) as non-working court days
            if cur.weekday() < 5:
                counted += 1

    today = date.today()
    remaining = (cur - today).days
    return {
        "rule_id": rule_id,
        "nombre": rule["nombre"],
        "materia": rule["materia"],
        "norma": rule["norma"],
        "descripcion": rule["descripcion"],
        "dias": days_target,
        "tipo_computo": "Días de Despacho / Hábiles" if count_type == "despacho" else "Días Continuos",
        "fecha_inicio": start_dt.strftime("%d/%m/%Y"),
        "fecha_vencimiento": cur.strftime("%d/%m/%Y"),
        "fecha_vencimiento_iso": cur.isoformat(),
        "dias_restantes": remaining,
        "estado": "VENCIDO" if remaining < 0 else ("URGENTE" if remaining <= 3 else "EN_LAPSO"),
    }


class ExpedientesStore:
    """Local judicial case workspace for quick switching across LexVen tools."""

    def __init__(self) -> None:
        self.cases: list[dict[str, Any]] = [
            {
                "expediente": "AP11-V-2026-004812",
                "materia": "Civil",
                "tribunal": "Juzgado 3° de Primera Instancia Civil · AMC",
                "partes": "Carlos Mendoza vs. Inversiones Orinoco C.A.",
                "estado": "En Sustanciación",
                "severidad": "info",
                "vence": "18/12/2026",
                "resumen": "Reclamo de daños y perjuicios (Art. 1185 y 1196 CC). Escrito pendiente de corrección formal.",
                "borrador_inicial": (
                    "Ciudadano Juez Tercero de Primera Instancia en lo Civil.\n"
                    "Yo, Carlos Alberto Mendoza Rojas, titular de la cédula V-18.452.910, en el Exp. N° AP11-V-2026-004812, "
                    "expongo: Desde el 14 de marzo de 2026 este asunto ha estado muy atrasado y sin respuesta. "
                    "Además la otra parte no cumplio con lo acordado en el contrato del 02/02/2026 por un monto de Bs. 145.800,00 "
                    "y USD 3.250,00, por lo que pido el pago de plata por daños."
                ),
            },
            {
                "expediente": "AP11-M-2026-001927",
                "materia": "Mercantil",
                "tribunal": "Juzgado 5° de Primera Instancia Mercantil · AMC",
                "partes": "María Fernanda Paredes vs. Distribuidora Central C.A.",
                "estado": "Alerta Vigencia",
                "severidad": "danger",
                "vence": "11/12/2026",
                "resumen": "Escrito telemático de parte invoca Arts. 73 y 159 del Código Civil (Derogados). Requiere auditoría preventiva.",
                "borrador_inicial": (
                    "Quien suscribe, María Fernanda Paredes Silva, cédula V-21.309.442, en el Exp. N° AP11-M-2026-001927, "
                    "por Bs. 82.400,00, invoca el Art. 73 del Código Civil, Art. 159 del Código Civil, Art. 26 CRBV y Art. 340 CPC."
                ),
            },
            {
                "expediente": "AP21-L-2026-000914",
                "materia": "Laboral",
                "tribunal": "Tribunal 2° de Sustanciación, Mediación y Ejecución · Trabajo",
                "partes": "José Gregorio Valero vs. Logística Sur C.A.",
                "estado": "Audiencia Preliminar",
                "severidad": "warning",
                "vence": "15/12/2026",
                "resumen": "Reclamo de prestaciones sociales (Art. 51 LOTTT · prescripción 10 años y primacía de realidad Art. 89 CRBV).",
                "borrador_inicial": (
                    "Exp. N° AP21-L-2026-000914. Solicitud de recalificación y pago de prestaciones sociales conforme al Art. 51 LOTTT y Art. 89 CRBV."
                ),
            },
            {
                "expediente": "WP01-P-2026-003105",
                "materia": "Penal",
                "tribunal": "Tribunal 4° de Control · Circuito Judicial Penal AMC",
                "partes": "Ministerio Público vs. Defensa Privada (Art. 236 COPP)",
                "estado": "Para Decisión",
                "severidad": "success",
                "vence": "14/12/2026",
                "resumen": "Revisión de medida cautelar sustitutiva (Arts. 236 y 242 COPP) y legítima defensa (Art. 65 Código Penal).",
                "borrador_inicial": (
                    "Exp. N° WP01-P-2026-003105. Revisión de proporcionalidad de medida cautelar conforme al Art. 44.1 CRBV y Art. 242 COPP."
                ),
            },
            {
                "expediente": "AP42-G-2026-000418",
                "materia": "Contencioso-Administrativo",
                "tribunal": "Juzgado Nacional 1° Contencioso Administrativo",
                "partes": "Ana Lucía Salazar vs. Ente Público Municipal",
                "estado": "Admitida",
                "severidad": "success",
                "vence": "22/01/2027",
                "resumen": "Demanda de nulidad por silencio administrativo negativo (Art. 4 LOPA, Art. 259 CRBV y Art. 32 LOJCA).",
                "borrador_inicial": (
                    "Exp. N° AP42-G-2026-000418. Nulidad absoluta conforme al Art. 19 LOPA y derecho de petición Art. 51 CRBV."
                ),
            },
        ]

    def list_cases(self) -> list[dict[str, Any]]:
        return self.cases

    def add_case(self, data: dict[str, Any]) -> dict[str, Any]:
        new_case = {
            "expediente": (data.get("expediente") or f"AP11-V-2026-{len(self.cases)+5000:06d}").strip(),
            "materia": data.get("materia") or "Civil",
            "tribunal": data.get("tribunal") or "Tribunal de Primera Instancia · AMC",
            "partes": data.get("partes") or "Parte Actora vs. Parte Demandada",
            "estado": data.get("estado") or "En Sustanciación",
            "severidad": data.get("severidad") or "info",
            "vence": data.get("vence") or "30/12/2026",
            "resumen": data.get("resumen") or "Causa registrada localmente en la estación judicial.",
            "borrador_inicial": data.get("borrador_inicial") or "",
        }
        self.cases.insert(0, new_case)
        return new_case


class FeedbackSyncStore:
    """Local-first feedback loop & controlled hybrid online sync architecture."""

    def __init__(self) -> None:
        self.sync_mode = "AIR_GAPPED"  # "AIR_GAPPED" | "HYBRID_SYNC_READY"
        self.last_sync = "Corpus Local Sellado (Sin conexión externa)"
        self.feedback_items: list[dict[str, Any]] = [
            {
                "id": 1,
                "timestamp": "10:15:22",
                "role": "Juez",
                "query": "Art. 26 y 257 CRBV tutela judicial efectiva",
                "rating": "up",
                "comment": "Cita exacta de Gaceta Oficial y Sentencia N° 708/2001.",
            },
            {
                "id": 2,
                "timestamp": "10:42:08",
                "role": "Secretario",
                "query": "Verificar Art. 73 y 159 del Código Civil",
                "rating": "up",
                "comment": "Bloqueo inmediato de artículos derogados evitó reposición.",
            },
        ]
        self.pending_deltas: list[dict[str, Any]] = [
            {
                "id": "delta-tsj-2026-12",
                "paquete": "TSJ · Sala Constitucional — Compendio Diciembre 2026",
                "origen": "Portal Oficial TSJ / Gaceta Oficial Digital (Firmado)",
                "nuevos_registros": 14,
                "derogatorias_actualizadas": 2,
                "sha256": "8f4c91b2e07a5d41a3f28c9012e47b19c0a8d7f3e21b4a6c5d8e9f0a1b2c3d4e",
                "estado": "LISTO_PARA_VALIDAR",
            },
            {
                "id": "delta-go-2026-43012",
                "paquete": "Gaceta Oficial N° 43.012 · Reforma Procesal Telemática",
                "origen": "Imprenta Nacional / Repositorio Soberano",
                "nuevos_registros": 9,
                "derogatorias_actualizadas": 1,
                "sha256": "3b7e20f1c8d94a5e6b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a",
                "estado": "LISTO_PARA_VALIDAR",
            },
        ]

    def add_feedback(self, role: str, query: str, rating: str, comment: str = "") -> dict[str, Any]:
        item = {
            "id": len(self.feedback_items) + 1,
            "timestamp": datetime.now().strftime("%H:%M:%S"),
            "role": role,
            "query": query[:120],
            "rating": "up" if rating == "up" else "down",
            "comment": comment or ("Cita exacta verificada" if rating == "up" else "Requiere ajuste de contexto RAG"),
        }
        self.feedback_items.insert(0, item)
        self.feedback_items = self.feedback_items[:40]
        return item

    def apply_delta(self, delta_id: str) -> dict[str, Any]:
        for d in self.pending_deltas:
            if d["id"] == delta_id:
                d["estado"] = "SINCRONIZADO_Y_SELLADO"
                self.last_sync = f"Última actualización verificada: {d['paquete']}"
                return {"ok": True, "delta": d}
        return {"ok": False, "error": "Paquete delta no encontrado"}

    def get_state(self) -> dict[str, Any]:
        up_count = sum(1 for f in self.feedback_items if f["rating"] == "up")
        total = max(len(self.feedback_items), 1)
        return {
            "sync_mode": self.sync_mode,
            "last_sync": self.last_sync,
            "accuracy_pct": round((up_count / total) * 100, 1),
            "total_feedback": len(self.feedback_items),
            "feedback_items": self.feedback_items,
            "pending_deltas": self.pending_deltas,
        }


class ChatHistoryStore:
    """Persistent store for LEX AI consultation records and multi-turn conversations."""

    def __init__(self, history_path: str | Path | None = None) -> None:
        from pathlib import Path as _Path
        self.path = _Path(history_path) if history_path else _Path(__file__).resolve().parent / "historial_consultas.json"
        self.sessions: list[dict[str, Any]] = []
        self._load_or_seed()

    def _seed_defaults(self) -> list[dict[str, Any]]:
        return [
            {
                "id": "conv-20261209-01",
                "titulo": "Tutela judicial efectiva y celeridad procesal (Arts. 26 y 257 CRBV)",
                "materia": "Constitucional",
                "cuerpo": "CRBV (1999)",
                "fecha": "09/12/2026 20:42",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["CRBV (1999) · Art. 26", "CRBV (1999) · Art. 257", "Sala Constitucional · Sent. N° 708"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Qué garantías establece la Constitución venezolana sobre la tutela judicial efectiva y el retardo procesal?",
                        "timestamp": "20:41",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Conforme al **artículo 26 de la CRBV** (G.O. N° 5.453 Ext. del 24/03/2000), toda persona tiene derecho de acceso a los órganos de administración de justicia para hacer valer sus derechos e intereses, garantizando una justicia gratuita, accesible, imparcial, idónea, transparente, autónoma, independiente, responsable, equitativa y expedita, **sin dilaciones indebidas ni reposiciones inútiles**.\n\n"
                            "En concordancia, el **artículo 257 de la CRBV** dispone que el proceso constituye un instrumento fundamental para la realización de la justicia y prohíbe sacrificarla por la omisión de formalidades no esenciales."
                        ),
                        "timestamp": "20:42",
                    },
                ],
            },
            {
                "id": "conv-20261209-02",
                "titulo": "Divorcio por desafecto o incompatibilidad de caracteres (Sent. 1070 TSJ)",
                "materia": "Familia y Protección",
                "cuerpo": "Código Civil",
                "fecha": "09/12/2026 19:55",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["Código Civil · Art. 185 (Reformado)", "Sala Constitucional · Sentencia N° 1070 (09/12/2016)"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "Quiero divorciarme pero la otra parte no está de acuerdo, ¿qué procede según el derecho venezolano?",
                        "timestamp": "19:54",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Según el criterio vinculante de la **Sala Constitucional del TSJ en Sentencia N° 1070 del 09/12/2016**, el divorcio opera en Venezuela como un **divorcio-remedio** y no como sanción. Basta la manifestación unilateral de ruptura del vínculo afectivo (desafecto o incompatibilidad de caracteres) para declarar disuelto el matrimonio, sin exigir causales taxativas del artículo 185 del Código Civil ni lapsos previos de separación.\n\n"
                            "Si existen hijos menores de edad, el procedimiento debe tramitarse ante los **Tribunales de Protección de Niños, Niñas y Adolescentes (LOPNNA)**."
                        ),
                        "timestamp": "19:55",
                    },
                ],
            },
            {
                "id": "conv-20261209-03",
                "titulo": "Verificación de artículos 73 y 159 del Código Civil (Normas Derogadas)",
                "materia": "Civil",
                "cuerpo": "Código Civil",
                "fecha": "09/12/2026 18:30",
                "doc_filename": "escrito_telematico.docx",
                "alerta_vigencia": True,
                "fuentes": ["Código Civil · Art. 73 (DEROGADO)", "Código Civil · Art. 159 (DEROGADO)"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "Verifica si el escrito anexado contiene citas derogadas del Código Civil (Arts. 73 y 159).",
                        "timestamp": "18:29",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "⚠️ **CONTROL DE VIGENCIA:** Se detectaron disposiciones **DEROGADAS** en el escrito.\n\n"
                            "Los **artículos 73 y 159 del Código Civil** corresponden a normas históricas sustituidas y carecen de vigencia actual en el régimen civil venezolano. Deben suprimirse del fundamento jurídico antes de presentar el escrito ante el tribunal."
                        ),
                        "timestamp": "18:30",
                    },
                ],
            },
            {
                "id": "conv-20261209-04",
                "titulo": "Requisitos de legítima defensa en el proceso penal (Art. 65 CP)",
                "materia": "Penal",
                "cuerpo": "Código Penal",
                "fecha": "09/12/2026 17:18",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["Código Penal · Art. 65", "Sala de Casación Penal TSJ · Doctrina reiterada"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Cuáles son los tres requisitos concurrentes de la legítima defensa conforme al artículo 65 del Código Penal?",
                        "timestamp": "17:17",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Conforme al **numeral 3° del artículo 65 del Código Penal**, no es punible el que obra en defensa de su propia persona o derecho, siempre que concurran tres requisitos:\n"
                            "1. **Agresión ilegítima** por parte del que resulta ofendido.\n"
                            "2. **Necesidad del medio empleado** para impedirla o repelerla.\n"
                            "3. **Falta de provocación suficiente** de parte del que pretenda haber obrado en defensa propia."
                        ),
                        "timestamp": "17:18",
                    },
                ],
            },
            {
                "id": "conv-20261209-05",
                "titulo": "Cómputo del lapso de contestación de demanda civil (Art. 344 CPC)",
                "materia": "Civil",
                "cuerpo": "CPC / Infogobierno",
                "fecha": "09/12/2026 16:05",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["CPC · Art. 344", "CPC · Art. 346", "Calendario Judicial Local"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "Calcula el lapso de contestación de la demanda en juicio ordinario civil.",
                        "timestamp": "16:04",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "De acuerdo con el **artículo 344 del Código de Procedimiento Civil**, el emplazamiento para la contestación de la demanda en el juicio ordinario es de **veinte (20) días de despacho** siguientes a la constancia en autos de haberse practicado la citación del demandado (o del último de ellos si fueren varios). Dentro de ese mismo lapso pueden oponerse las cuestiones previas del artículo 346 CPC."
                        ),
                        "timestamp": "16:05",
                    },
                ],
            },
            {
                "id": "conv-20261209-06",
                "titulo": "Indemnización por daños materiales y morales en incumplimiento contractual",
                "materia": "Civil",
                "cuerpo": "Código Civil",
                "fecha": "09/12/2026 15:10",
                "doc_filename": "demanda_contrato.pdf",
                "alerta_vigencia": False,
                "fuentes": ["Código Civil · Art. 1.185", "Código Civil · Art. 1.196", "Código Civil · Art. 1.264"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "Fundamento normativo para reclamar daños materiales y daño moral por incumplimiento de contrato.",
                        "timestamp": "15:09",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "La responsabilidad civil contractual se sustenta en el **artículo 1.264 del Código Civil** (las obligaciones deben cumplirse exactamente como han sido contraídas), en concordancia con la reparación integral por hecho ilícito y daño moral prevista en los **artículos 1.185 y 1.196 del Código Civil** cuando el incumplimiento causa menoscabo patrimonial y extrapatrimonial acreditable."
                        ),
                        "timestamp": "15:10",
                    },
                ],
            },
            {
                "id": "conv-20261208-07",
                "titulo": "Audiencia preliminar y prescripción en reclamo laboral (LOPT / LOTTT)",
                "materia": "Laboral",
                "cuerpo": "Jurisprudencia TSJ",
                "fecha": "08/12/2026 17:40",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["LOPT · Art. 128", "LOTTT · Art. 51", "Sala de Casación Social TSJ"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Cuál es el lapso de prescripción de las prestaciones sociales y cuándo se celebra la audiencia preliminar?",
                        "timestamp": "17:39",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Conforme al **artículo 51 de la LOTTT**, las acciones provenientes de los reclamos por prestaciones sociales prescriben a los **diez (10) años** contados desde la fecha de terminación de la relación laboral.\n\n"
                            "En el proceso judicial, el **artículo 128 de la LOPT** fija la audiencia preliminar al **décimo (10°) día hábil** siguiente a la constancia en autos de la notificación del demandado."
                        ),
                        "timestamp": "17:40",
                    },
                ],
            },
            {
                "id": "conv-20261208-08",
                "titulo": "Silencio administrativo negativo y caducidad en nulidad (LOPA / LOJCA)",
                "materia": "Contencioso-Administrativo",
                "cuerpo": "Jurisprudencia TSJ",
                "fecha": "08/12/2026 14:22",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["CRBV · Art. 259", "LOPA · Art. 4", "LOJCA · Art. 32.1"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Qué efectos produce el silencio administrativo negativo y qué lapso de caducidad aplica?",
                        "timestamp": "14:21",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Según el **artículo 4 de la LOPA**, cuando un órgano administrativo no resuelve un recurso dentro del lapso legal, se entiende negado para habilitar al interesado el acceso a la vía jurisdiccional (artículo 259 CRBV). Para demandas de nulidad contra actos de efectos particulares rige un lapso de caducidad de **ciento ochenta (180) días continuos** (artículo 32.1 LOJCA)."
                        ),
                        "timestamp": "14:22",
                    },
                ],
            },
            {
                "id": "conv-20261208-09",
                "titulo": "Validez del documento electrónico y firma digital (Ley de Infogobierno)",
                "materia": "Constitucional",
                "cuerpo": "CPC / Infogobierno",
                "fecha": "08/12/2026 11:15",
                "doc_filename": "notificacion_electronica.pdf",
                "alerta_vigencia": False,
                "fuentes": ["Ley de Infogobierno · Art. 6", "Ley de Infogobierno · Art. 34", "CRBV · Art. 110"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Tiene plena validez probatoria un escrito o expediente digital tramitado en plataforma pública libre?",
                        "timestamp": "11:14",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Sí. La **Ley de Infogobierno** consagra el uso obligatorio de tecnologías libres y establece la equivalencia funcional y plena validez jurídica de los documentos y expedientes electrónicos generados con integridad verificable (checksum / firma electrónica), bajo reserva y protección de datos personales."
                        ),
                        "timestamp": "11:15",
                    },
                ],
            },
            {
                "id": "conv-20261207-10",
                "titulo": "Medidas cautelares sustitutivas y proporcionalidad (Arts. 236 y 242 COPP)",
                "materia": "Penal",
                "cuerpo": "Jurisprudencia TSJ",
                "fecha": "07/12/2026 16:48",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["CRBV · Art. 44.1", "COPP · Art. 236", "COPP · Art. 242"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿Cuándo proceden medidas cautelares sustitutivas a la privación judicial preventiva de libertad?",
                        "timestamp": "16:47",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "El **artículo 44.1 de la CRBV** consagra la libertad personal como regla y el juzgamiento en libertad como principio. Conforme al **artículo 242 del COPP**, siempre que los supuestos que motivan la privación preventiva (artículo 236 COPP) puedan ser razonablemente satisfechos mediante una medida menos gravosa, el Juez de Control deberá imponer medidas cautelares sustitutivas proporcionales."
                        ),
                        "timestamp": "16:48",
                    },
                ],
            },
            {
                "id": "conv-20261207-11",
                "titulo": "Requisitos formales del libelo de demanda mercantil (Art. 340 CPC)",
                "materia": "Mercantil",
                "cuerpo": "CPC / Infogobierno",
                "fecha": "07/12/2026 10:32",
                "doc_filename": "libelo_mercantil.txt",
                "alerta_vigencia": False,
                "fuentes": ["CPC · Art. 340", "Código de Comercio · Art. 1.097"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "Resume los requisitos esenciales que debe cumplir un libelo mercantil conforme al artículo 340 del CPC.",
                        "timestamp": "10:31",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "De acuerdo con el **artículo 340 del CPC**, todo libelo de demanda debe expresar: identificación del tribunal, datos completos de demandante y demandado, objeto de la pretensión determinado con precisión, relación de hechos y fundamentos de derecho, instrumentos fundamentales en que se apoye y dirección procesal para la citación."
                        ),
                        "timestamp": "10:32",
                    },
                ],
            },
            {
                "id": "conv-20261206-12",
                "titulo": "Lapso de promoción y evacuación de pruebas (Arts. 388, 396 y 400 CPC)",
                "materia": "Civil",
                "cuerpo": "CPC / Infogobierno",
                "fecha": "06/12/2026 09:50",
                "doc_filename": None,
                "alerta_vigencia": False,
                "fuentes": ["CPC · Art. 388", "CPC · Art. 396", "CPC · Art. 400"],
                "mensajes": [
                    {
                        "role": "user",
                        "content": "¿De cuántos días de despacho son los lapsos de promoción y evacuación de pruebas en juicio ordinario?",
                        "timestamp": "09:49",
                    },
                    {
                        "role": "assistant",
                        "content": (
                            "Concluido el lapso de emplazamiento conforme al **artículo 388 CPC**, se abre el lapso probatorio compuesto por **quince (15) días de despacho** para la promoción de pruebas (artículo 396 CPC) y, tras la admisión, **treinta (30) días de despacho** para su evacuación (artículo 400 CPC)."
                        ),
                        "timestamp": "09:50",
                    },
                ],
            },
        ]

    def _load_or_seed(self) -> None:
        import json as _json
        if self.path.exists():
            try:
                with self.path.open("r", encoding="utf-8") as fh:
                    data = _json.load(fh)
                if isinstance(data, list) and data:
                    self.sessions = data
                    return
            except Exception:
                pass
        self.sessions = self._seed_defaults()
        self._save()

    def _save(self) -> None:
        import json as _json
        with self.path.open("w", encoding="utf-8") as fh:
            _json.dump(self.sessions, fh, ensure_ascii=False, indent=2)

    def query(
        self,
        q: str = "",
        materia: str = "Todas",
        page: int = 1,
        page_size: int = 6,
    ) -> dict[str, Any]:
        ql = q.strip().lower()
        mat = materia.strip()
        filtered = []
        for s in self.sessions:
            if mat and mat != "Todas" and s.get("materia") != mat:
                continue
            if ql:
                blob = " ".join([
                    s.get("titulo", ""),
                    s.get("materia", ""),
                    s.get("cuerpo", ""),
                    " ".join(s.get("fuentes", [])),
                    " ".join(m.get("content", "") for m in s.get("mensajes", [])),
                ]).lower()
                if ql not in blob:
                    continue
            filtered.append(s)

        total = len(filtered)
        page_size = max(1, min(page_size, 50))
        total_pages = max(1, (total + page_size - 1) // page_size)
        page = max(1, min(page, total_pages))
        start = (page - 1) * page_size
        items = filtered[start : start + page_size]

        return {
            "items": items,
            "total": total,
            "all_total": len(self.sessions),
            "alert_count": sum(1 for s in self.sessions if s.get("alerta_vigencia")),
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
        }

    def upsert(self, payload: dict[str, Any]) -> dict[str, Any]:
        import uuid as _uuid
        sid = (payload.get("id") or "").strip() or f"conv-{_uuid.uuid4().hex[:10]}"
        mensajes = payload.get("mensajes") or []
        first_user = next((m.get("content", "") for m in mensajes if m.get("role") == "user"), "")
        titulo = (payload.get("titulo") or first_user[:88] or "Consulta jurídica con LEX AI").strip()
        if len(first_user) > 88 and not payload.get("titulo"):
            titulo += "..."

        rec = {
            "id": sid,
            "titulo": titulo,
            "materia": (payload.get("materia") or "General").strip() or "General",
            "cuerpo": (payload.get("cuerpo") or "Todos").strip() or "Todos",
            "fecha": datetime.now().strftime("%d/%m/%Y %H:%M"),
            "doc_filename": payload.get("doc_filename"),
            "alerta_vigencia": bool(payload.get("alerta_vigencia", False)),
            "fuentes": list(dict.fromkeys(payload.get("fuentes") or []))[:8],
            "mensajes": [
                {
                    "role": "user" if m.get("role") == "user" else "assistant",
                    "content": m.get("content", ""),
                    "timestamp": m.get("timestamp", datetime.now().strftime("%H:%M")),
                }
                for m in mensajes
                if m.get("content")
            ],
        }
        self.sessions = [s for s in self.sessions if s.get("id") != sid]
        self.sessions.insert(0, rec)
        self.sessions = self.sessions[:200]
        self._save()
        return rec

    def delete(self, sid: str) -> bool:
        before = len(self.sessions)
        self.sessions = [s for s in self.sessions if s.get("id") != sid]
        if len(self.sessions) < before:
            self._save()
            return True
        return False
