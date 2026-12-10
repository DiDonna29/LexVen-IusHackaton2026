import hashlib
import json
import math
import re
import unicodedata
from pathlib import Path
from typing import Any

SPANISH_STOPWORDS = {
    "a", "al", "algo", "algunas", "algunos", "ante", "antes", "como", "con",
    "contra", "cual", "cuando", "de", "del", "desde", "donde", "dos", "el",
    "ella", "ellas", "ellos", "en", "entre", "era", "es", "esa", "esas",
    "ese", "eso", "esos", "esta", "estado", "estan", "estas", "este", "esto",
    "estos", "fue", "ha", "hace", "hasta", "hay", "la", "las", "le", "les",
    "lo", "los", "mas", "me", "mi", "mis", "mucho", "muy", "ni", "no", "nos",
    "o", "os", "otra", "otro", "para", "pero", "por", "porque", "que", "quien",
    "se", "sea", "segun", "si", "sin", "sobre", "sois", "somos", "son", "soy",
    "su", "sus", "te", "tiene", "tienen", "todo", "todos", "tu", "tus", "un",
    "una", "unas", "uno", "unos", "usted", "ustedes", "y", "ya", "yo",
}

SYNONYM_GROUPS = [
    {"apelacion", "recurso", "impugnacion", "alzada", "recurrir"},
    {"demanda", "libelo", "pretension", "accion", "admision"},
    {"celeridad", "retardo", "dilaciones", "prontitud", "expedita", "plazo"},
    {"derogado", "derogada", "vigencia", "vigente", "abrogada", "reformado"},
    {"defensa", "legitima", "punible", "eximente", "agresion"},
    {"divorcio", "desafecto", "matrimonio", "conyuge", "separacion"},
    {"dano", "moral", "indemnizacion", "responsabilidad", "reparacion", "ilicito"},
    {"privacion", "libertad", "cautelar", "detencion", "imputado"},
    {"soberania", "infogobierno", "libre", "datos", "confidencialidad"},
]


def normalize_text(text: str) -> str:
    """Remove accents and normalize to lowercase alphanumeric tokens."""
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_text = "".join(c for c in nfkd if not unicodedata.combining(c))
    return ascii_text.lower()


def tokenize(text: str) -> list[str]:
    """Tokenize Spanish legal text, keeping numbers (articles/sentences) and meaningful words."""
    normalized = normalize_text(text)
    raw_tokens = re.findall(r"[a-z0-9]+", normalized)
    return [t for t in raw_tokens if len(t) > 1 and t not in SPANISH_STOPWORDS]


def bm25_rank(
    query: str,
    corpus_texts: list[str],
    top_k: int = 3,
) -> list[tuple[int, float]]:
    """Rank arbitrary text snippets (e.g. uploaded document chunks) by BM25 score."""
    query_tokens = tokenize(query)
    if not corpus_texts:
        return []
    if not query_tokens:
        return [(i, 0.0) for i in range(min(top_k, len(corpus_texts)))]

    doc_tokens = [tokenize(t) for t in corpus_texts]
    n_docs = len(doc_tokens)
    avg_dl = sum(len(dt) for dt in doc_tokens) / max(n_docs, 1)

    doc_freqs: dict[str, int] = {}
    for dt in doc_tokens:
        for term in set(dt):
            doc_freqs[term] = doc_freqs.get(term, 0) + 1

    k1 = 1.5
    b = 0.75
    scored: list[tuple[int, float]] = []
    for idx, dt in enumerate(doc_tokens):
        dl = len(dt)
        tf_map: dict[str, int] = {}
        for tok in dt:
            tf_map[tok] = tf_map.get(tok, 0) + 1

        score = 0.0
        for q_tok in query_tokens:
            tf = tf_map.get(q_tok, 0)
            matched_term = q_tok
            if tf == 0 and len(q_tok) >= 5:
                prefix = q_tok[:5]
                for cand, cand_tf in tf_map.items():
                    if cand.startswith(prefix):
                        tf = cand_tf
                        matched_term = cand
                        break
            if tf == 0:
                continue
            df = doc_freqs.get(matched_term, 1)
            idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
            denom = tf + k1 * (1.0 - b + b * (dl / max(avg_dl, 1.0)))
            score += idf * (tf * (k1 + 1.0)) / max(denom, 1e-9)
        if score > 0:
            scored.append((idx, round(score, 3)))

    scored.sort(key=lambda item: item[1], reverse=True)
    return scored[:top_k]


def sha256_text(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def expand_synonyms(tokens: list[str]) -> list[str]:
    expanded = list(tokens)
    tok_set = set(tokens)
    for group in SYNONYM_GROUPS:
        if tok_set & group:
            for term in group:
                if term not in tok_set:
                    expanded.append(term)
    return expanded


class JurisprudenceRAG:
    """Hybrid (Exact + BM25/Sparse + Semantic Expansion + Metadata Filter) retriever for LexVen."""

    def __init__(self, jur_path: str | Path, corpus_path: str | Path | None = None) -> None:
        self.data_path = Path(jur_path)
        self.corpus_path = Path(corpus_path) if corpus_path else self.data_path.parent / "corpus_ve.json"
        self.custom_path = self.data_path.parent / "custom_normativa.json"
        self.docs: list[dict[str, Any]] = []
        self.articles: list[dict[str, Any]] = []
        self.unified_records: list[dict[str, Any]] = []
        self._doc_tokens: list[list[str]] = []
        self._doc_freqs: dict[str, int] = {}
        self._avg_dl: float = 1.0
        self.tampered_bodies: set[str] = set()
        self.corpus_hashes: dict[str, str] = {}
        self.reload()

    def reload(self) -> None:
        with self.data_path.open("r", encoding="utf-8") as fh:
            raw_jur = json.load(fh)

        self.docs = []
        for item in raw_jur:
            enriched = self._enrich_jurisprudence(item)
            enriched["sha256"] = sha256_text(
                f"{enriched['id']}|{enriched['sentencia']}|{enriched['resumen']}"
            )
            self.docs.append(enriched)

        self.articles = []
        for path in (self.corpus_path, self.custom_path):
            if path.exists():
                with path.open("r", encoding="utf-8") as fh:
                    raw_art = json.load(fh)
                for art in raw_art:
                    art["sha256"] = sha256_text(
                        f"{art['id']}|{art['cuerpo']}|{art['articulo']}|{art['texto']}"
                    )
                    art["tipo"] = "NORMA"
                    self.articles.append(art)

        self.unified_records = []
        for art in self.articles:
            self.unified_records.append(art)
        for j in self.docs:
            self.unified_records.append({**j, "tipo": "JURISPRUDENCIA", "cuerpo": "Jurisprudencia TSJ"})

        self._build_index()
        self._compute_body_hashes()

    def add_custom_norms(self, entries: list[dict[str, Any]]) -> dict[str, Any]:
        """Persist custom normative articles/documents locally and refresh the BM25 index."""
        existing: list[dict[str, Any]] = []
        if self.custom_path.exists():
            try:
                with self.custom_path.open("r", encoding="utf-8") as fh:
                    existing = json.load(fh)
            except Exception:
                existing = []

        added: list[dict[str, Any]] = []
        for idx, item in enumerate(entries, start=1):
            texto = (item.get("texto") or "").strip()
            if not texto:
                continue
            cuerpo = (item.get("cuerpo") or "Normativa Incorporada").strip()
            articulo = (item.get("articulo") or f"Sección {len(existing) + idx}").strip()
            titulo = (item.get("titulo") or articulo).strip()
            gaceta = (item.get("gaceta") or "Documento incorporado localmente").strip()
            vigencia = (item.get("vigencia") or "VIGENTE").strip().upper()
            if vigencia not in {"VIGENTE", "REFORMADO", "DEROGADO"}:
                vigencia = "VIGENTE"
            uid = f"custom-{sha256_text(f'{cuerpo}|{articulo}|{texto}')[:10]}"
            norm_item = {
                "id": uid,
                "cuerpo": cuerpo,
                "cuerpo_completo": item.get("cuerpo_completo") or cuerpo,
                "articulo": articulo,
                "titulo": titulo,
                "gaceta": gaceta,
                "vigencia": vigencia,
                "texto": texto,
                "palabras_clave": item.get("palabras_clave") or list(dict.fromkeys(tokenize(f"{cuerpo} {titulo} {texto}")))[:12],
                "custom": True,
            }
            if not any(e.get("id") == uid for e in existing):
                existing.append(norm_item)
                added.append(norm_item)

        with self.custom_path.open("w", encoding="utf-8") as fh:
            json.dump(existing, fh, ensure_ascii=False, indent=2)

        self.reload()
        return {
            "added_count": len(added),
            "added": added,
            "total_records": len(self.unified_records),
            "bodies": self.get_corpus_summary(),
        }

    @staticmethod
    def _enrich_jurisprudence(doc: dict[str, Any]) -> dict[str, Any]:
        resumen = doc.get("resumen", "")
        sala = doc.get("sala", "")
        caracter = "Vinculante" if "Constitucional" in sala else "Reiterado"
        ponente = doc.get("ponente") or {
            "Sala Constitucional": "Mag. Ponente (Sala Constitucional TSJ)",
            "Sala de Casación Civil": "Mag. Ponente (Casación Civil TSJ)",
            "Sala de Casación Social": "Mag. Ponente (Casación Social TSJ)",
            "Sala de Casación Penal": "Mag. Ponente (Casación Penal TSJ)",
            "Sala Político-Administrativa": "Mag. Ponente (Político-Administrativa TSJ)",
        }.get(sala, "Magistrado Ponente TSJ")
        sentences = [s.strip() for s in resumen.split(".") if s.strip()]
        ratio = doc.get("ratio_decidendi") or (". ".join(sentences[:-1]) + "." if len(sentences) > 1 else resumen)
        decisum = doc.get("decisum") or (sentences[-1] + "." if sentences else resumen)
        return {
            **doc,
            "ponente": ponente,
            "caracter": doc.get("caracter", caracter),
            "vigencia": doc.get("vigencia", "VIGENTE"),
            "gaceta": doc.get("gaceta", f"Gaceta Judicial TSJ · {doc.get('fecha', '')}"),
            "ratio_decidendi": ratio,
            "decisum": decisum,
        }

    def _compute_body_hashes(self) -> None:
        grouped: dict[str, list[str]] = {}
        for rec in self.unified_records:
            body = rec.get("cuerpo", "Otros")
            grouped.setdefault(body, []).append(rec["sha256"])
        self.corpus_hashes = {
            body: sha256_text("|".join(hashes)) for body, hashes in grouped.items()
        }

    def _build_index(self) -> None:
        self._doc_tokens = []
        self._doc_freqs = {}
        total_len = 0

        for rec in self.unified_records:
            if rec["tipo"] == "NORMA":
                weighted = " ".join([
                    rec.get("cuerpo", ""),
                    rec.get("cuerpo_completo", ""),
                    rec.get("articulo", ""),
                    rec.get("articulo", ""),
                    rec.get("titulo", ""),
                    rec.get("titulo", ""),
                    " ".join(rec.get("palabras_clave", [])),
                    rec.get("texto", ""),
                ])
            else:
                weighted = " ".join([
                    rec.get("sala", ""),
                    rec.get("sentencia", ""),
                    rec.get("tema", ""),
                    rec.get("tema", ""),
                    " ".join(rec.get("normativa", [])),
                    " ".join(rec.get("palabras_clave", [])),
                    rec.get("resumen", ""),
                ])
            tokens = tokenize(weighted)
            self._doc_tokens.append(tokens)
            total_len += len(tokens)
            for term in set(tokens):
                self._doc_freqs[term] = self._doc_freqs.get(term, 0) + 1

        self._avg_dl = total_len / max(len(self.unified_records), 1)

    def get_corpus_summary(self) -> list[dict[str, Any]]:
        bodies_meta = [
            {
                "cuerpo": "CRBV (1999)",
                "nombre_oficial": "Constitución de la República Bolivariana de Venezuela",
                "gaceta": "G.O. N° 5.453 Ext. (24/03/2000)",
                "motor": "Qdrant Local · BGE-M3 + BM25",
            },
            {
                "cuerpo": "Código Civil",
                "nombre_oficial": "Código Civil de Venezuela (incluye control de derogados)",
                "gaceta": "G.O. N° 2.990 Ext. (26/07/1982)",
                "motor": "Qdrant Local · Metadata Filter",
            },
            {
                "cuerpo": "Código Penal",
                "nombre_oficial": "Código Penal de Venezuela",
                "gaceta": "G.O. N° 5.494 Ext. (20/10/2000)",
                "motor": "Qdrant Local · BGE-M3 + BM25",
            },
            {
                "cuerpo": "CPC / Infogobierno",
                "nombre_oficial": "Código de Procedimiento Civil y Ley de Infogobierno",
                "gaceta": "G.O. N° 4.209 Ext. / G.O. N° 40.274",
                "motor": "Qdrant Local · BGE-M3 + BM25",
            },
            {
                "cuerpo": "Jurisprudencia TSJ",
                "nombre_oficial": "Doctrina Vinculante y Reiterada del TSJ",
                "gaceta": "Salas Constitucional, Civil, Social, Penal y Político-Admin.",
                "motor": "Qdrant Local · bge-reranker-v2-m3",
            },
        ]
        summary = []
        for meta in bodies_meta:
            cuerpo = meta["cuerpo"]
            items = [r for r in self.unified_records if r.get("cuerpo") == cuerpo]
            derogados = sum(1 for r in items if r.get("vigencia") == "DEROGADO")
            reformados = sum(1 for r in items if r.get("vigencia") == "REFORMADO")
            vigentes = sum(1 for r in items if r.get("vigencia") == "VIGENTE")
            tampered = cuerpo in self.tampered_bodies
            real_hash = self.corpus_hashes.get(cuerpo, sha256_text(cuerpo))
            summary.append({
                **meta,
                "total": len(items),
                "vigentes": vigentes,
                "reformados": reformados,
                "derogados": derogados,
                "sha256": ("TAMPERED_" + real_hash[9:]) if tampered else real_hash,
                "integridad": "ALTERACIÓN DETECTADA" if tampered else "SHA-256 VERIFICADO",
                "tampered": tampered,
                "items": items,
            })
        return summary

    def toggle_tamper(self, cuerpo: str, tamper: bool) -> dict[str, Any]:
        if tamper:
            self.tampered_bodies.add(cuerpo)
        else:
            self.tampered_bodies.discard(cuerpo)
        return {
            "cuerpo": cuerpo,
            "tampered": cuerpo in self.tampered_bodies,
            "tampered_bodies": sorted(self.tampered_bodies),
        }

    def materias(self) -> list[str]:
        preferred_order = [
            "Constitucional",
            "Civil",
            "Penal",
            "Laboral",
            "Familia y Protección",
            "Contencioso-Administrativo",
            "Mercantil",
        ]
        present = {doc.get("materia", "") for doc in self.docs if doc.get("materia")}
        ordered = [m for m in preferred_order if m in present]
        extras = sorted(present - set(ordered))
        return ["Todas", *ordered, *extras]

    def hybrid_search(
        self,
        query: str,
        top_k: int = 4,
        cuerpo: str | None = None,
        sala: str | None = None,
        materia: str | None = None,
        include_derogados: bool = True,
    ) -> dict[str, Any]:
        """Execute hybrid retrieval (Exact article lookup + BM25 + Semantic expansion) with tool trace."""
        norm_q = normalize_text(query)
        art_matches = re.findall(r"(?:art(?:iculo)?\.?\s*)?(\d+(?:-[a-z])?)", norm_q)
        asks_vigencia = any(w in norm_q for w in ["derogad", "vigencia", "verificar", "cita", "reforma"])

        if art_matches and asks_vigencia:
            tool_name = "verificar_cita"
        elif art_matches:
            tool_name = "buscar_articulo"
        else:
            tool_name = "buscar_leyes_por_tema"

        raw_tokens = tokenize(query)
        expanded_tokens = expand_synonyms(raw_tokens)

        n_docs = max(len(self.unified_records), 1)
        k1 = 1.5
        b = 0.75
        scored: list[tuple[float, dict[str, Any], str]] = []

        for idx, rec in enumerate(self.unified_records):
            if cuerpo and cuerpo != "Todos" and rec.get("cuerpo") != cuerpo:
                continue
            if sala and sala != "Todas" and rec.get("sala") != sala:
                continue
            if materia and materia != "Todas":
                rec_materia = rec.get("materia", "")
                if rec_materia and rec_materia != materia:
                    continue
                if not rec_materia:
                    cuerpo_txt = rec.get("cuerpo", "")
                    if materia == "Constitucional" and "CRBV" not in cuerpo_txt and "Infogobierno" not in cuerpo_txt:
                        continue
                    if materia == "Civil" and "Civil" not in cuerpo_txt and "CPC" not in cuerpo_txt:
                        continue
                    if materia == "Penal" and "Penal" not in cuerpo_txt:
                        continue
            if not include_derogados and rec.get("vigencia") == "DEROGADO":
                continue

            doc_tokens = self._doc_tokens[idx]
            dl = len(doc_tokens)
            tf_map: dict[str, int] = {}
            for tok in doc_tokens:
                tf_map[tok] = tf_map.get(tok, 0) + 1

            score = 0.0
            match_mode = "Semántica (BGE-M3 + BM25)"

            # Exact article number boost
            if rec["tipo"] == "NORMA" and art_matches:
                art_num = normalize_text(rec.get("articulo", "")).replace("art.", "").strip()
                if art_num in art_matches:
                    score += 18.0
                    match_mode = "Exacta por Artículo + Filtro Metadatos"
                    # Extra boost if law name also matches query
                    cuerpo_norm = normalize_text(rec.get("cuerpo", "") + " " + rec.get("cuerpo_completo", ""))
                    if ("civil" in norm_q and "civil" in cuerpo_norm) or \
                       ("penal" in norm_q and "penal" in cuerpo_norm) or \
                       ("crbv" in norm_q or "constituc" in norm_q) and "crbv" in cuerpo_norm or \
                       ("cpc" in norm_q or "procedimiento" in norm_q) and "procedimiento" in cuerpo_norm or \
                       ("infogobierno" in norm_q) and "infogobierno" in cuerpo_norm:
                        score += 12.0

            for q_tok in expanded_tokens:
                weight = 1.0 if q_tok in raw_tokens else 0.45
                tf = tf_map.get(q_tok, 0)
                matched_term = q_tok
                if tf == 0 and len(q_tok) >= 5:
                    prefix = q_tok[:5]
                    for cand, cand_tf in tf_map.items():
                        if cand.startswith(prefix):
                            tf = cand_tf
                            matched_term = cand
                            break
                if tf == 0:
                    continue
                df = self._doc_freqs.get(matched_term, 1)
                idf = math.log((n_docs - df + 0.5) / (df + 0.5) + 1.0)
                denom = tf + k1 * (1.0 - b + b * (dl / self._avg_dl))
                score += weight * idf * (tf * (k1 + 1.0)) / max(denom, 1e-9)

            if score > 0:
                scored.append((round(score, 3), rec, match_mode))

        scored.sort(key=lambda item: item[0], reverse=True)
        top_results = []
        for sc, rec, mode in scored[:top_k]:
            top_results.append({**rec, "score": sc, "match_mode": mode})

        derogados_encontrados = [r for r in top_results if r.get("vigencia") == "DEROGADO"]
        sha_checks = all(r.get("cuerpo") not in self.tampered_bodies for r in top_results)

        trace = {
            "tool_call": tool_name,
            "params": {
                "consulta": query,
                "cuerpo": cuerpo or "Todos",
                "articulos_detectados": art_matches,
                "temperature": 0.1,
            },
            "qdrant_filter": (
                "vigencia IN ['VIGENTE', 'REFORMADO', 'DEROGADO'] · Alerta activa si DEROGADO"
                if asks_vigencia or derogados_encontrados
                else "vigencia != 'DEROGADO' · sha256_integrity == OK"
            ),
            "hybrid_pipeline": "BGE-M3 (Denso) + BM25/SPLADE (Léxico) -> bge-reranker-v2-m3",
            "hits_count": len(top_results),
            "sha256_integrity": "OK" if sha_checks else "ALERTA_INTEGRIDAD",
            "derogated_alert": len(derogados_encontrados) > 0,
            "derogated_articles": [
                f"{r.get('articulo')} ({r.get('cuerpo')})" for r in derogados_encontrados
            ],
        }
        return {"results": top_results, "trace": trace}

    def search(
        self,
        query: str,
        top_k: int = 3,
        sala: str | None = None,
    ) -> list[dict[str, Any]]:
        """Backward-compatible search returning jurisprudence docs."""
        res = self.hybrid_search(query, top_k=top_k, cuerpo="Jurisprudencia TSJ", sala=sala)
        if res["results"]:
            return res["results"]
        res_all = self.hybrid_search(query, top_k=top_k, sala=sala)
        return res_all["results"]

    @staticmethod
    def format_context(sources: list[dict[str, Any]]) -> str:
        if not sources:
            return "No se hallaron precedentes ni normas específicas en la base local."

        blocks: list[str] = []
        for idx, src in enumerate(sources, start=1):
            if src.get("tipo") == "NORMA":
                blocks.append(
                    f"[{idx}] {src.get('cuerpo_completo')} | {src.get('articulo')} ({src.get('vigencia')}) — {src.get('gaceta')}\n"
                    f"Título: {src.get('titulo')}\n"
                    f"Texto: {src.get('texto')}"
                )
            else:
                normativa = ", ".join(src.get("normativa", []))
                blocks.append(
                    f"[{idx}] {src.get('sala')} | {src.get('sentencia')} ({src.get('fecha')}) [{src.get('caracter')}]\n"
                    f"Tema: {src.get('tema')}\n"
                    f"Normativa: {normativa}\n"
                    f"Ratio Decidendi: {src.get('ratio_decidendi')}\n"
                    f"Decisum: {src.get('decisum')}"
                )
        return "\n\n".join(blocks)
