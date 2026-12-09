# Guía para Colaboradores — LexVen

¡Gracias por colaborar en **LexVen**! Este repositorio busca ofrecer a los tribunales y profesionales del derecho en Venezuela una herramienta **privada, rápida, auditable y sin alucinaciones**.

## Estructura del Proyecto (`project/`)

```text
├── backend/
│   ├── app.py                 # Servidor Flask (APIs REST + SSE streaming)
│   ├── rag.py                 # Motor híbrido BM25 + filtros por materia/cuerpo/vigencia
│   ├── lfm3_client.py         # Cliente Ollama / OpenAI-compatible (temperature: 0.1)
│   ├── forensic_tools.py      # Corrector, blindaje de entidades, anonimización, auditoría y SHA-256
│   ├── documents.py           # Extracción de PDF (pypdf), DOCX y TXT adjuntos
│   ├── legal_workspace.py     # Expedientes, calculadora de lapsos y feedback/sync
│   ├── corpus_ve.json         # Artículos indexados (CRBV, Código Civil, Penal, CPC, Infogobierno)
│   └── jurisprudencia_ve.json # Sentencias estructuradas TSJ (Ratio Decidendi / Decisum)
├── frontend/
│   ├── public/assets/         # Plantilla Phoenix base + sprites 3D del asistente (`img/avatar/`)
│   └── src/app/
│       ├── app.ts             # Shell flotante glass, transición de tema y detección Smartwatch/Móvil
│       ├── core/services/     # `lexven-api.service.ts` (Signals + SSE + View Transitions)
│       └── features/          # Módulos standalone (`bibliotecario`, `corrector`, `dashboard`, etc.)
├── docs/screenshots/          # Capturas reales para documentación y presentaciones Flow
├── start.ps1                  # Arranque unificado (Ollama + Backend :8000 + Frontend :4200)
└── start-tunnel.ps1           # Túnel rápido Cloudflare hacia el puerto 4200
```

## Convenciones Clave de Desarrollo

1. **Principio Cero Alucinaciones:** Toda respuesta del modelo en `backend/` debe apoyarse exclusivamente en fragmentos recuperados de `corpus_ve.json`, `jurisprudencia_ve.json` o documentos cargados en sesión. No elimines los metadatos `vigencia`, `gaceta` ni la validación `sha256`.
2. **Estética 60-30-10 Glass Institucional:** Mantén los tokens CSS definidos en `frontend/src/styles.css` (`--lv-bg`, `--lv-surface`, `--lv-accent`) para que tanto el modo oscuro judicial como el modo claro tribunal (y los gráficos ECharts) conserven coherencia visual.
3. **Responsive Porcentual y Smartwatch:** Cualquier componente nuevo debe respetar `overflow-x: hidden` en `< 992px` y `< 768px`. El modo Smartwatch (`<= 320px`) debe mantener únicamente el chat rápido del bot.
4. **Verificación antes de hacer PR:**
   - Frontend: `npm --prefix frontend run build` sin errores.
   - Backend: `python -m py_compile backend/*.py`.

## Flujo Recomendado de Contribución
1. Crea una rama descriptiva (`feat/nuevo-codigo-procesal`, `fix/lapsos-lopnna`, `ui/mejora-voz`).
2. Documenta cualquier nuevo cuerpo normativo agregado a `corpus_ve.json` indicando Gaceta Oficial y estado de vigencia.
3. Abre tu Pull Request en `https://github.com/DiDonna29` describiendo los cambios probados.
