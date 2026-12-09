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
