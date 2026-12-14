# LexVen · Asistente Jurídico Soberano (TSJ / DEM · IusHackatón 2026)

> **Axioma del sistema:** *«Toda afirmación jurídica se cita con fuente oficial, sentencia y fecha de gaceta, o no se emite.»*

**LexVen** es una plataforma de asistencia jurídica y celeridad procesal **100% local (*Air-Gapped*)**, diseñada para despachos y tribunales venezolanos conforme a los **Arts. 26 y 257 de la CRBV** y los **Arts. 1, 4 y 33 de la Ley de Infogobierno**. Funciona sin GPU dedicada ni salida obligatoria a internet, combinando recuperación híbrida verificable (`BM25` + integridad `SHA-256`) con inferencia local mediante **Ollama** (`LiquidAI LFM3-1.7B`, con conmutación determinista automática si el modelo no está activo).

![LexVen - Consulta Jurídica LEX AI y Apartado Normativo](docs/screenshots/01_consulta_chat_lex_ai.png)

---

## Problema que Resuelve

En la gestión judicial y práctica forense diaria existen dos barreras críticas para adoptar IA generativa convencional:
1. **Confidencialidad procesal:** Los expedientes, identidades y escritos no pueden enviarse a servidores externos en la nube.
2. **Confiabilidad normativa:** Los modelos genéricos inventan artículos (*alucinaciones*) o citan disposiciones ya derogadas.

**LexVen** ejecuta todo en el equipo del despacho: indexa localmente leyes y jurisprudencia del TSJ (`67` registros verificados con `SHA-256`), bloquea normas derogadas y protege datos críticos (`0 modificaciones` en nombres, cédulas, fechas, montos y expedientes).

---

## Galería Visual de Módulos

### 1. Consulta Jurídica (`LEX AI`) y Apartado Normativo
Interfaz conversacional de 3 columnas con dictado/lectura por voz (`es-VE`), adjunto documental (`PDF`, `DOCX`, `TXT`, `MD`), trazabilidad de fuentes citadas y panel derecho de **Fuentes y Vigencia** (`VIGENTE`, `REFORMADO`, `DEROGADO`) con opción **+ Añadir norma** en caliente.

![Consulta Jurídica LEX AI](docs/screenshots/01_consulta_chat_lex_ai.png)

### 2. Historial de Consultas Paginado
Registro local persistente de conversaciones con búsqueda por texto, filtros por materia jurídica, alerta de vigencia, paginación y botón **Continuar** para retomar cualquier análisis en el chat.

![Historial de Consultas](docs/screenshots/02_historial_consultas.png)

### 3. Resumen · Panel de Despacho Jurídico
Tablero operativo con métricas en tiempo real (`Normas y Fallos`, `Expedientes Activos`, `Motor IA Local`, `Registro Documental`), tabla de accesos rápidos y gráficos interactivos **ECharts** de reducción de tiempos por acto procesal y cobertura por materia.

| Tema Oscuro Judicial | Tema Claro Tribunal |
| :---: | :---: |
| ![Resumen Modo Oscuro](docs/screenshots/03_resumen_despacho.png) | ![Resumen Modo Claro](docs/screenshots/07_modo_claro_resumen.png) |

### 4. Corrector de Escritos, Vista Diff y Escudo de Datos Críticos
Depuración de estilo forense venezolano con comparación **Vista Diff** (rojo/verde), **Escudo de Entidades Protegidas** (`100%` integridad en cédulas, fechas, montos, nombres y expedientes), **Anonimización Automática** (`[Sujeto_A]`, `[CI_Protegida]`) y exportación directa a **PDF**, **Word (`.docx`)** y **TXT**.

![Corrector de Escritos y Vista Diff](docs/screenshots/04_corrector_escritos_diff.png)

### 5. Digitalización OCR Local
Extracción y transcripción local de texto desde fotografías, capturas y documentos PDF escaneados mediante OCR local + IA, con detección estructurada de expediente, comparecientes, cuantía, fechas y citas normativas.

![Digitalización OCR Local](docs/screenshots/05_digitalizacion_ocr.png)

### 6. Normativa y Corpus (`SHA-256`)
Bóveda criptográfica con verificación de integridad `SHA-256` por cuerpo normativo (`CRBV 1999`, `Código Civil`, `Código Penal`, `CPC / Infogobierno`, `Jurisprudencia TSJ`), inspección de registros y simulación de alteración/restauración.

![Bóveda Normativa SHA-256](docs/screenshots/06_boveda_normativa_sha256.png)

### 7. Diseño Multi-dispositivo y Modo Smartwatch
Simulador de dispositivos integrado en la barra superior (PC, Laptop, Tablet, Smartphone y **Smartwatch Circular AMOLED 280×280** dedicado exclusivamente al asistente de voz rápida `LEX AI · 100% Local`).

![Modo Smartwatch LEX AI](docs/screenshots/08_smartwatch_bot_rapido.png)

---

## Arquitectura General

| Capa | Ubicación | Tecnología | Responsabilidad |
| :--- | :--- | :--- | :--- |
| **Frontend Glass UI** | `frontend/` | Angular 21 + TypeScript + Phoenix UI + ECharts | Interfaz institucional (Oscuro/Claro con transición de mazo judicial), chat `LEX AI` con asistente 3D y voz (`es-VE`), diff forense, simulador de dispositivos y modo Smartwatch. |
| **Backend API & RAG** | `backend/` | Python 3.12 (`ThreadingHTTPServer`) + SSE Streaming + `pypdf` | API REST y streaming SSE, RAG híbrido `BM25` sobre `corpus_ve.json` y `jurisprudencia_ve.json`, corrector/anonimización, exportación PDF/DOCX, OCR local y servicio integrado del frontend compilado (`frontend/dist/`). |
| **Motor SLM Local** | Local (`127.0.0.1:11434`) | Ollama + `hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M` | Síntesis determinista (`temperature: 0.1`) estrictamente acotada a las fuentes locales recuperadas, con fallback automático a `BM25`. |

---

## Arranque Rápido

### Opción A · Modo Portable en Windows (1 clic, sin Node.js)
Ideal para ejecutar el proyecto directamente desde una carpeta o `.zip` en cualquier equipo con **Python 3.10+**:

1. Haz doble clic en **`INICIAR_LEXVEN.bat`** (o **`INICIAR_PRESENTACION.bat`**) para iniciar localmente:
   - Detecta Python real (ignorando el stub de Microsoft Store), instala/carga `pypdf` offline desde `portable_wheels/`, inicia Ollama si está presente y sirve la aplicación compilada directamente en `http://127.0.0.1:8000` (o siguiente puerto libre).
2. Haz doble clic en **`INICIAR_CON_TUNEL.bat`** para iniciar en local y exponer un túnel HTTPS público (`cloudflared`, con respaldo automático vía `ssh` a `serveo.net` / `localhost.run`).

### Opción B · Modo Desarrollo (Backend + Angular Dev Server)

#### Prerrequisitos
- **Python 3.10+** (recomendado 3.12+)
- **Node.js 20+ / npm**
- **Ollama** (opcional para inferencia SLM; cuenta con fallback `BM25` local)

```bash
# 1. Descargar el modelo local (opcional)
ollama pull hf.co/LiquidAI/LFM3-1.7B-GGUF:Q4_K_M

# 2. Instalar dependencias
pip install -r backend/requirements.txt
npm --prefix frontend install
```

```powershell
# 3. Levantar Ollama + Backend (:8000) + Angular Dev (:4200)
.\start.ps1

# 4. Exponer mediante túnel público
.\start-tunnel.ps1
```

---

## Estructura del Repositorio

```text
LexVen-IusHackaton2026/
├── backend/                 # Servidor Python (REST + SSE + SPA estática), RAG BM25, OCR y corpus SHA-256
├── frontend/                # Aplicación Angular 21 + build compilado en frontend/dist/
├── bot/                     # Recursos gráficos y estados del asistente 3D LEX AI
├── docs/
│   ├── screenshots/         # Capturas reales de cada módulo para README y portafolio
│   └── LexVen_Dossier_Presentacion.html
├── portable_wheels/         # Wheels offline (pypdf) para arranque sin conexión
├── INICIAR_LEXVEN.bat       # Lanzador portable local en Windows (1 clic)
├── INICIAR_CON_TUNEL.bat    # Lanzador portable local + túnel HTTPS público
├── INICIAR_PRESENTACION.bat # Acceso directo portable para presentación
├── INICIAR_PORTABLE.ps1     # Orquestador PowerShell portable (offline + detección de puertos)
├── start.ps1                # Arranque en modo desarrollo (:8000 + :4200)
└── start-tunnel.ps1         # Túnel público inteligente (Cloudflare / Serveo / localhost.run)
```

---

## Documentación Relacionada
- [CONTRIBUTING.md](CONTRIBUTING.md) — Guía técnica de colaboración, estructura de archivos y reglas de código.
- [GUION_PRESENTACION.md](GUION_PRESENTACION.md) — Guion ejecutivo para presentaciones ante magistrados y jurado.
- [DEMO_WALKTHROUGH.md](DEMO_WALKTHROUGH.md) — Recorrido detallado y respuestas técnicas de arquitectura.
- [docs/LexVen_Dossier_Presentacion.html](docs/LexVen_Dossier_Presentacion.html) — Dossier institucional imprimible / exportable a PDF.
