import json
import os
import urllib.error
import urllib.request
from typing import Any, Generator

DEFAULT_OLLAMA_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
DEFAULT_LFM3_MODEL = os.getenv("LFM3_MODEL", "lfm2.5-thinking")
OPENAI_BASE_URL = os.getenv("LFM3_BASE_URL", "").rstrip("/")
OPENAI_API_KEY = os.getenv("LFM3_API_KEY", "")


_LOCAL_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def _http_get_json(url: str, headers: dict[str, str] | None = None, timeout: float = 1.5) -> tuple[int, Any]:
    req = urllib.request.Request(url, headers=headers or {}, method="GET")
    with _LOCAL_OPENER.open(req, timeout=timeout) as resp:
        return resp.status, json.loads(resp.read().decode("utf-8"))


def _detect_ollama_model(timeout: float = 1.5) -> tuple[bool, str, list[str], str]:
    """Check if Ollama is reachable and resolve the best available LFM/local model tag."""
    try:
        status, data = _http_get_json(f"{DEFAULT_OLLAMA_URL}/api/tags", timeout=timeout)
        if status != 200:
            return False, DEFAULT_LFM3_MODEL, [], f"Ollama HTTP {status}"
        models = [m.get("name", "") for m in data.get("models", [])]
        for pref in ("lfm3", "lfm2.5", "lfm2", "liquid", "llama3", "qwen", "mistral"):
            for candidate in models:
                if pref in candidate.lower():
                    return True, candidate, models, f"Ollama activo con {candidate}"
        if models:
            return True, models[0], models, f"Ollama activo con {models[0]}"
        return (
            False,
            DEFAULT_LFM3_MODEL,
            [],
            "Ollama activo, sin modelos descargados aún (ejecuta: ollama pull hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M)",
        )
    except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError):
        return False, DEFAULT_LFM3_MODEL, [], "Ollama en espera en localhost:11434 (modo RAG determinista activo)"


def check_status() -> dict[str, Any]:
    """Return current LFM3 / Ollama inference backend availability without blocking."""
    if OPENAI_BASE_URL:
        try:
            headers = {"Authorization": f"Bearer {OPENAI_API_KEY}"} if OPENAI_API_KEY else {}
            status, _ = _http_get_json(f"{OPENAI_BASE_URL}/models", headers=headers, timeout=1.5)
            if status < 500:
                return {
                    "available": True,
                    "provider": "llama-server",
                    "model": os.getenv("LFM3_MODEL", "LiquidAI/LFM3-1.7B"),
                    "installed_models": [os.getenv("LFM3_MODEL", "LiquidAI/LFM3-1.7B")],
                    "detail": f"llama-server / OpenAI-compatible activo ({OPENAI_BASE_URL})",
                }
        except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError):
            pass

    ok, model_name, installed, detail = _detect_ollama_model()
    return {
        "available": ok,
        "provider": "ollama" if ok else "local-rag-tool-engine",
        "model": model_name,
        "installed_models": installed,
        "detail": detail,
        "setup_command": "ollama run hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M",
    }


def stream_lfm3_chat(
    messages: list[dict[str, str]],
) -> tuple[dict[str, Any], Generator[str, None, None]]:
    """Stream text tokens from LFM3 (OpenAI-compatible or Ollama) with temperature=0.1."""
    if OPENAI_BASE_URL:
        model = os.getenv("LFM3_MODEL", "LiquidAI/LFM3-1.7B")
        status = {
            "available": True,
            "provider": "llama-server",
            "model": model,
        }
        return status, _stream_openai(messages, model)

    ok, model_name, _, _ = _detect_ollama_model()
    if ok:
        status = {"available": True, "provider": "ollama", "model": model_name}
        return status, _stream_ollama(messages, model_name)

    raise RuntimeError("LFM3 runtime not available")


def complete_lfm3_chat(
    messages: list[dict[str, str]],
    max_tokens: int = 750,
    timeout: float = 45.0,
) -> tuple[bool, str, str]:
    """Run a non-streaming completion against local LFM3 (Ollama or OpenAI-compatible)."""
    if OPENAI_BASE_URL:
        try:
            headers = {"Content-Type": "application/json"}
            if OPENAI_API_KEY:
                headers["Authorization"] = f"Bearer {OPENAI_API_KEY}"
            model = os.getenv("LFM3_MODEL", "LiquidAI/LFM3-1.7B")
            payload = json.dumps({
                "model": model,
                "messages": messages,
                "stream": False,
                "temperature": 0.1,
                "max_tokens": max_tokens,
            }).encode("utf-8")
            req = urllib.request.Request(
                f"{OPENAI_BASE_URL}/chat/completions",
                data=payload,
                headers=headers,
                method="POST",
            )
            with _LOCAL_OPENER.open(req, timeout=timeout) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                content = (data.get("choices", [{}])[0].get("message", {}).get("content", "") or "").strip()
                if content:
                    return True, model, content
        except Exception:
            pass

    ok, model_name, _, _ = _detect_ollama_model()
    if not ok:
        return False, DEFAULT_LFM3_MODEL, ""

    try:
        payload = json.dumps({
            "model": model_name,
            "messages": messages,
            "stream": False,
            "think": False,
            "keep_alive": "30m",
            "options": {
                "temperature": 0.1,
                "top_k": 40,
                "repeat_penalty": 1.08,
                "num_ctx": 3072,
                "num_predict": max_tokens,
            },
        }).encode("utf-8")
        req = urllib.request.Request(
            f"{DEFAULT_OLLAMA_URL}/api/chat",
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with _LOCAL_OPENER.open(req, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            content = (data.get("message", {}).get("content", "") or "").strip()
            return bool(content), model_name, content
    except Exception:
        return False, model_name, ""


def _stream_ollama(messages: list[dict[str, str]], model: str) -> Generator[str, None, None]:
    payload = json.dumps({
        "model": model,
        "messages": messages,
        "stream": True,
        "think": False,
        "keep_alive": "30m",
        "options": {
            "temperature": 0.1,
            "top_k": 50,
            "repeat_penalty": 1.1,
            "num_ctx": 2048,
            "num_predict": 420,
        },
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{DEFAULT_OLLAMA_URL}/api/chat",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with _LOCAL_OPENER.open(req, timeout=120) as resp:
        for raw_line in resp:
            line = raw_line.decode("utf-8").strip()
            if not line:
                continue
            chunk = json.loads(line)
            content = chunk.get("message", {}).get("content", "")
            if content:
                yield content
            if chunk.get("done"):
                break


def _stream_openai(messages: list[dict[str, str]], model: str) -> Generator[str, None, None]:
    headers = {"Content-Type": "application/json"}
    if OPENAI_API_KEY:
        headers["Authorization"] = f"Bearer {OPENAI_API_KEY}"

    payload = json.dumps({
        "model": model,
        "messages": messages,
        "stream": True,
        "temperature": 0.1,
        "max_tokens": 650,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{OPENAI_BASE_URL}/chat/completions",
        data=payload,
        headers=headers,
        method="POST",
    )
    with _LOCAL_OPENER.open(req, timeout=120) as resp:
        for raw_line in resp:
            line = raw_line.decode("utf-8").strip()
            if not line or not line.startswith("data:"):
                continue
            data_str = line[5:].strip()
            if data_str == "[DONE]":
                break
            chunk = json.loads(data_str)
            delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
            if delta:
                yield delta


def build_fallback_answer(question: str, sources: list[dict[str, Any]]) -> str:
    """Deterministic tool-grounded Venezuelan legal synthesis obeying the zero-hallucination axiom."""
    if not sources:
        return (
            "No se emitieron afirmaciones jurídicas porque no se hallaron fuentes oficiales verificadas "
            "en el corpus local indexado para esa consulta.\n\n"
            "*Axioma LexVen:* Toda afirmación jurídica se cita con fuente oficial, número de sentencia y fecha de gaceta, o no se emite."
        )

    derogados = [s for s in sources if s.get("vigencia") == "DEROGADO"]
    lines: list[str] = []
    if derogados:
        art_list = ", ".join(f"{d['articulo']} ({d['cuerpo']})" for d in derogados)
        lines.append(
            f"⚠️ **ALERTA DE CONTROL DE VIGENCIA:** Se detectaron disposiciones **DEROGADAS** ({art_list}). "
            "No deben invocarse como fundamento vigente en autos ni escritos procesales.\n"
        )

    lines.append(f"Síntesis jurídica fundamentada para **\"{question}\"**:\n")
    for src in sources:
        if src.get("tipo") == "NORMA":
            lines.append(
                f"- **{src['cuerpo_completo']} — {src['articulo']} ({src['vigencia']})** "
                f"[*{src['gaceta']}*]: {src['texto']}"
            )
            if src.get("nota_vigencia"):
                lines.append(f"  *Nota de vigencia:* {src['nota_vigencia']}")
        else:
            normativa = ", ".join(src.get("normativa", []))
            lines.append(
                f"- **{src['sala']} — {src['sentencia']} ({src['fecha']})** "
                f"[{src.get('caracter', 'Jurisprudencia')}]: {src.get('ratio_decidendi', src.get('resumen'))}\n"
                f"  *Decisum:* {src.get('decisum', '')} | *Base normativa:* {normativa}."
            )

    lines.append(
        "\n---\n*Respuesta generada exclusivamente mediante herramientas locales sobre el corpus verificado con firma SHA-256.*"
    )
    return "\n".join(lines)
