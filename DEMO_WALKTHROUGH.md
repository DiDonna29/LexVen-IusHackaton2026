# LexVen — Guía de Recorrido de la Demo y Guion Definitivo (IusHackatón 2026)

**Proyecto:** LexVen (Sistema Local de Asistencia Jurídica y Celeridad Procesal Soberana)  
**Institución:** Tribunal Supremo de Justicia (TSJ) / Dirección Ejecutiva de la Magistratura (DEM) — Línea Temática I: Actos Procesales Telemáticos Escritos  
**Stack Activo:** Python 3.12 (`project/backend/app.py`) + Ollama Local (`LiquidAI LFM3` / `LFM2.5`) + Angular 21 + Plantilla Phoenix UI (`project/frontend`)

---

## 1. Mapa Exacto de Interfaz (UI Real Implementada)

### Barra Superior de Soberanía, Telemetría y RBAC
- **Indicador de estado:** `AIR-GAPPED · LOCAL` (punto verde animado).
- **Selector SLM:** `LFM3 · Q4_K_M (1.1 GB)` / `LFM3 · Q8_0 (1.85 GB)`.
- **Selector de Rol Judicial (RBAC):** `Rol: Juez` | `Rol: Secretario` | `Rol: Escribiente`.
- **Botones de barra superior:**
  - `Gobernanza` → Abre el modal con las 4 capas desacopladas, tabla de hashes `SHA-256`, plan de despliegue Fase I–III (hasta **Canaima GNU/Linux**), límites responsables y licencia `LFM Open License v1.0`.
  - `Bitácora` (con contador en vivo) → Abre el drawer lateral **Bitácora Zero Trust** con cadena de hashes `SHA-256`.
  - Botón Robot (`Avatar Judicial 3D`) → Despliega el panel lateral **Avatar Judicial 3D** con botón `Leer Axioma`.
  - Botón Sol/Luna → Alterna modo oscuro ejecutivo (por defecto) y modo claro.
- **Axioma visible:** *«Toda afirmación jurídica se cita con fuente oficial, sentencia y gaceta, o no se emite.»*

### Menú Lateral (Sidebar Minimalista)
1. `Bibliotecario`
2. `Corrector`
3. `Bóveda SHA-256`
4. `Escáner OCR`

### Controles Exactos por Módulo
1. **Modo Bibliotecario:**
   - Filtros: `Todos` | `CRBV (1999)` | `Código Civil` | `Código Penal` | `CPC / Infogobierno` | `Jurisprudencia TSJ`
   - Botón `Voz` (dictado multimodal) y `Consultar`
   - **4 Botones de Casos Demo Rápidos:**
     - `Art. 26 y 257 CRBV — Tutela judicial efectiva`
     - `Art. 65 Código Penal — Legítima defensa`
     - `Verificar Art. 73 y 159 Código Civil (Derogados)` → dispara la alerta roja `ALERTA DE CONTROL DE VIGENCIA · NORMA DEROGADA DETECTADA`
     - `Criterio vinculante TSJ sobre debido proceso y retardo procesal`
   - Consola `TRAZABILIDAD DEL MOTOR (LFM3-1.7B Tool Calling + RAG Híbrido)`
   - Tarjetas Forenses con `Ratio Decidendi`, `Decisum`, `Ponente`, Gaceta Oficial, badge de vigencia, hash `SHA-256` y botón `Copiar cita forense`.
2. **Modo Corrector, Plantillas Forenses y Auditoría Preventiva:**
   - Pestañas: `Corrector Forense` | `Plantillas Forenses` | `Auditoría Preventiva`
   - Botones: `Cargar borrador judicial #1`, `Cargar escrito con citas derogadas`, `Corregir y Blindar Datos`
   - Switches: `Vista Diff (Rojo/Verde)` y `Anonimización Automática` (`[Sujeto_A]`, `[CI_Protegida]`)
   - Panel inferior verde: `ESCUDO DE ENTIDADES PROTEGIDAS` (`0 Modificaciones`)
   - En `Plantillas Forenses`: prueba del control RBAC seleccionando `Proyecto de Sentencia en Deliberación` con rol `Secretario`/`Escribiente` (bloqueo) vs. `Juez` (permitido).
3. **Bóveda Normativa:**
   - Tarjetas de los 5 cuerpos indexados (`CRBV (1999)`, `Código Civil`, `Código Penal`, `CPC / Infogobierno`, `Jurisprudencia TSJ`) con botón `Ver registros` y botón `Simular alteración` / `Restaurar integridad`.
4. **Escáner OCR Local (`LFM3-VL-2B`):**
   - Botón `Cargar Escrito Escaneado de Prueba`
   - Botones de traspaso directo: `Auditar Citas en Modo Corrector` y `Enviar al Corrector Forense`.

---

## 2. Guion Definitivo para el Video Demo y Exposición (0:00 – 2:30 min)

| Tiempo | Qué mostrar en pantalla | Qué decir (Voz en off / Exposición) |
| :--- | :--- | :--- |
| **0:00 – 0:25** | Pantalla inicial en **Modo Bibliotecario** (tema oscuro Phoenix). Señalar el badge verde `AIR-GAPPED · 100% LOCAL · SOBERANO` y el **Axioma LexVen**. | *"En los tribunales venezolanos, el retardo procesal no se debe a falta de criterio jurídico, sino a horas invertidas revisando gacetas, buscando sentencias y redactando autos mecánicos. Pero un tribunal no puede enviar expedientes a IAs en la nube: lo prohíbe la confidencialidad procesal, los artículos 1, 4 y 33 de la Ley de Infogobierno y el riesgo inaceptable de las alucinaciones legales."* |
| **0:25 – 0:48** | Recorrer la barra de telemetría (`Temp: 0.1`, `Solo CPU`, `< 2.5 GB RAM`) y cambiar el selector **Rol** de `Escribiente` a `Juez`. | *"Presentamos LexVen, una biblioteca legal de bolsillo 100% local y soberana, alineada con los artículos 26 y 257 de la Constitución. Corre sin internet y sin GPU en las PCs actuales de la DEM. Su regla es tajante: el modelo no responde de memoria; toda afirmación jurídica se cita con fuente oficial, número de sentencia y fecha de gaceta, o no se emite."* |
| **0:48 – 1:22** | Clic en **`Art. 65 Código Penal — Legítima defensa`**. Mostrar la consola `TRAZABILIDAD DEL MOTOR` y las tarjetas con `SHA-256`. Luego clic en **`Verificar Art. 73 y 159 Código Civil (Derogados)`** mostrando la alerta roja. | *"En el Modo Bibliotecario combinamos búsqueda exacta y semántica en menos de 800 milisegundos. Vean la consola de trazabilidad: el modelo ejecuta herramientas locales verificadas con firma SHA-256. Y si alguien consulta normas derogadas, como los artículos 73 o 159 del Código Civil, el control de vigencia las bloquea al instante."* |
| **1:22 – 1:52** | Ir a **`Corrector & Auditoría`**. Clic en `Cargar borrador judicial #1` → `Corregir y Blindar Datos`. Señalar el Diff rojo/verde, el **Escudo de Entidades Protegidas** y activar `Anonimización Automática`. | *"En el Modo Corrector, LexVen depura el estilo forense venezolano reduciendo hasta en un 70% el tiempo de redacción de autos. Pero lo crítico es nuestro Escudo de Datos Críticos: garantiza cero modificaciones en fechas, nombres, cédulas, montos y expedientes. Además, con un clic anonimizamos identidades para proteger a las partes."* |
| **1:52 – 2:15** | Ir a **`Escáner OCR Local`** → `Cargar Escrito Escaneado de Prueba` → `Auditar Citas en Modo Corrector`. Abrir el panel **`Bitácora`** a la derecha. | *"Con LFM3-VL-2B extraemos texto y tablas de escritos escaneados para auditar si las partes invocan artículos derogados antes de sustanciar. Y bajo un esquema Zero Trust, cada acción queda sellada en esta Bitácora Forense con cadena SHA-256 asociada al rol del funcionario."* |
| **2:15 – 2:30** | Clic en **`Corpus y Gobernanza`** mostrando las 4 capas y la Fase III en **Canaima GNU/Linux**. | *"LexVen no requiere inversiones en divisas ni servidores extranjeros. Está listo para desplegarse hoy en los equipos de la DEM y escalar a nivel nacional sobre Canaima GNU/Linux. Tecnología libre, segura y soberana al servicio de la justicia venezolana."* |

---

## 3. Respuestas Clave para Preguntas del Jurado (Q&A)
- **¿Por qué un modelo de 1.7B y no uno gigante de 70B?**  
  Porque la justicia venezolana necesita adopción real en las estaciones de trabajo que ya existen en los circuitos judiciales (CPU estándar sin GPU). Al separar la base jurídica del modelo, `LFM3-1.7B` solo orquesta herramientas y sintetiza el texto recuperado con `temperature: 0.1`.
- **¿Qué ocurre si mañana reforman o derogan una ley?**  
  No se reentrena la IA. Basta actualizar el registro del artículo y su metadato `vigencia` en el corpus local y regenerar su hash `SHA-256`.
- **¿Cómo ejecuto el proyecto completo?**  
  Ejecuta `.\start.ps1` dentro de la carpeta `project/` (levanta Backend Python en `:8000` y Frontend Angular+Phoenix en `:4200` conectados vía proxy `/api`).
