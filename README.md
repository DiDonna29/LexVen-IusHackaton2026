# LexVen · Asistente Jurídico Soberano (TSJ / DEM · IusHackatón 2026)

> **Axioma del sistema:** *«Toda afirmación jurídica se cita con fuente oficial, número de sentencia y fecha de gaceta, o no se emite.»*

**LexVen** es una plataforma de asistencia jurídica y celeridad procesal **100% local (*Air-Gapped*)**, diseñada para los tribunales venezolanos conforme a los **Arts. 26 y 257 de la CRBV** y los **Arts. 1, 4 y 33 de la Ley de Infogobierno**. Funciona sin GPU dedicada ni salida obligatoria a internet, combinando recuperación híbrida verificable (`SHA-256`) con el modelo ligero **LiquidAI LFM3-1.7B** ejecutado localmente vía **Ollama**.

---

## Arquitectura General

| Capa | Ubicación | Tecnología | Responsabilidad |
| :--- | :--- | :--- | :--- |
| **Frontend Glass UI** | `frontend/` | Angular 21 + TypeScript + Phoenix UI + ECharts | Interfaz institucional *glassmorphism* 60-30-10 (Oscuro/Claro), Chat estilo WhatsApp con Asistente 3D, dictado/lectura por voz (`es-VE`), vista móvil y modo **Smartwatch** exclusivo de consulta rápida. |
| **Backend API & RAG** | `backend/` | Python 3.12 + Flask + SSE Streaming + `pypdf` | Orquestación de consultas (`Tool Calling`), RAG híbrido BM25 sobre corpus jurídico venezolano (`corpus_ve.json`, `jurisprudencia_ve.json`), herramientas forenses, cómputo de lapsos y bitácora Zero Trust. |
| **Motor SLM Local** | Local (`:11434`) | Ollama + `hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M` | Síntesis determinista (`temperature: 0.1`, `think: false`) basada estrictamente en las fuentes recuperadas del corpus local. |

---

## Módulos Implementados

1. **Centro de Mando Judicial (`dashboard`):** KPIs en tiempo real, reducción de tiempos por acto procesal y distribución de materias (ECharts reactivos a modo oscuro/claro), causas activas y accesos directos.
2. **Chat Bibliotecario 3D (`bibliotecario`):**
   - Burbujas estilo WhatsApp (consultas a la derecha, respuestas fundamentadas a la izquierda).
   - **Asistente 3D reactivo** con dictado por voz (`SpeechRecognition` `es-VE`) y botones **Auto-voz / Escuchar** (`speechSynthesis`).
   - Consola de trazabilidad **Tool Calling + RAG**, detección automática de normas derogadas y adjunto de documentos (`PDF`, `DOCX`, `TXT`, `MD`).
3. **Corrector Forense, Plantillas y Auditoría (`corrector`):**
   - Mejora de estilo forense venezolano con **Vista Diff** (rojo/verde).
   - **Escudo de Entidades Protegidas** (`0 modificaciones` en fechas, nombres, cédulas, montos y expedientes) + **Anonimización Automática** (`[Sujeto_A]`, `[CI_Protegida]`).
   - **Auditoría Preventiva** contra citas derogadas y control de permisos **RBAC** (`Juez`, `Secretario`, `Escribiente`).
4. **Expedientes (`expedientes`) y Lapsos Procesales (`lapsos`):** Gestión de causas y calculadora legal venezolana (CPC / COPP / LOPTRA / LOPNNA).
5. **Bóveda Normativa (`boveda`), Escáner OCR (`ocr`) y Sync & Feedback (`sync`):** Verificación criptográfica `SHA-256`, extracción OCR documental local y modo híbrido de retroalimentación futura.
6. **Multi-dispositivo 100% Porcentual:** Adaptado a **PC, Laptop, Tablet** (drawer *off-canvas*), **Android/iOS** (dock inferior) y **Smartwatch** (muestra únicamente el bot 3D para consulta rápida).

---

## Instalación y Arranque Rápido

### Prerrequisitos
- **Python 3.12+**
- **Node.js 20+ / npm**
- **Ollama** (recomendado para inferencia local con LFM3-1.7B)

### 1. Descargar el modelo local (opcional, cuenta con fallback BM25 local)
```bash
ollama pull hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M
```

### 2. Instalar dependencias
```powershell
pip install -r backend/requirements.txt
npm --prefix frontend install
```

### 3. Levantar Backend + Frontend + Ollama
Desde la raíz del proyecto:
```powershell
.\start.ps1
```
- **Frontend:** `http://localhost:4200`
- **Backend API:** `http://localhost:8000`
- **Túnel público (demo remota):** `.\start-tunnel.ps1`

---

## Documentación Relacionada para Colaboradores y Presentación
- [CONTRIBUTING.md](CONTRIBUTING.md) — Guía técnica de colaboración, estructura de archivos y reglas de código.
- [GUION_PRESENTACION.md](GUION_PRESENTACION.md) — Contexto sencillo, flujo visual para **Flow** (con capturas reales en `docs/screenshots/`) y guion actualizado para video/exposición.
- [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md) — Mapa exacto de rutas, controles e interacciones de la interfaz.
