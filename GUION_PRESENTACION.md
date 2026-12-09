# LexVen · Contexto Sencillo, Presentación Flow y Guion de Video (Actualizado)

> **Axioma del sistema:** *«Toda afirmación jurídica se cita con fuente oficial, número de sentencia y fecha de gaceta, o no se emite.»*

---

## 1. Contexto Sencillo (Explicado en 30 Segundos)

**¿Qué problema resuelve LexVen?**  
En los tribunales y escritorios jurídicos de Venezuela se pierden horas buscando artículos dispersos entre códigos, verificando si una norma fue derogada o puliendo autos y escritos repetitivos. Sin embargo, los documentos judiciales son confidenciales y la Ley de Infogobierno impide subir expedientes a inteligencias artificiales en la nube, además del peligro de que una IA comercial "invente" artículos o altere fechas, montos o números de expediente.

**¿Qué es LexVen?**  
Es una **estación de trabajo jurídica 100% local (*Air-Gapped*)** que corre en una computadora convencional sin internet ni tarjeta gráfica costosa. Combina:
1. Una interfaz institucional moderna (*glassmorphism*) con **Asistente 3D interactivo**, voz en español (`es-VE`) y soporte desde PC hasta **Smartwatch**.
2. Un motor de búsqueda híbrido local en Python sobre **67 fuentes oficiales indexadas con firma criptográfica `SHA-256`** (CRBV, Código Civil, Código Penal, CPC, Ley de Infogobierno y sentencias del TSJ).
3. El modelo de lenguaje ligero **LiquidAI `LFM3-1.7B`** ejecutado localmente vía **Ollama** (`temperature: 0.1`), que no responde de memoria sino estrictamente desde las citas verificadas.

---

## 2. Mapa de Capturas Reales para Presentación en Flow (`docs/screenshots/`)

Usa estas **6 capturas reales** (en orden) para montar tu presentación visual en **Flow** (o cualquier editor de diapositivas):

| Slide | Archivo de Captura | Título de Lámina | Puntos Clave en Lámina |
| :--- | :--- | :--- | :--- |
| **1** | [`docs/screenshots/01_centro_mando_oscuro.png`](docs/screenshots/01_centro_mando_oscuro.png) | **Centro de Mando Judicial (100% Local)** | • Indicador `AIR-GAPPED · LOCAL` y control de rol RBAC (`Juez`, `Secretario`, `Escribiente`).<br>• 67 fuentes verificadas, -70% tiempo en sustanciación y métricas en vivo.<br>• Asistente 3D con lectura del axioma jurídico. |
| **2** | [`docs/screenshots/02_chat_bibliotecario_3d_voz.png`](docs/screenshots/02_chat_bibliotecario_3d_voz.png) | **Chat Bibliotecario 3D + Dictado y Voz** | • Consultas tipo WhatsApp con **traza RAG + Tool Calling** (`180 ms`, `SHA-256 ✓`).<br>• Filtro por 7 materias jurídicas y cuerpos normativos.<br>• Dictado por micrófono (`es-VE`), botón **Escuchar** y adjunto de PDF/DOCX/TXT. |
| **3** | [`docs/screenshots/03_corrector_auditoria_blindaje.png`](docs/screenshots/03_corrector_auditoria_blindaje.png) | **Corrector Forense y Escudo de Datos Críticos** | • **Vista Diff** (mejora de estilo forense sin reescribir hechos).<br>• **Escudo de Entidades Protegidas (`0 Modificaciones`)** en cédulas, fechas, montos y expedientes.<br>• **Anonimización automática** y Auditoría Preventiva contra normas derogadas. |
| **4** | [`docs/screenshots/04_boveda_sha256.png`](docs/screenshots/04_boveda_sha256.png) | **Bóveda Normativa Criptográfica (`SHA-256`)** | • Integridad verificada por cuerpo legal (CRBV, CC, CP, CPC/Infogobierno, TSJ).<br>• Detección automática de **5 normas derogadas** del Código Civil.<br>• Simulación de alteración con bloqueo Zero Trust + Bitácora Forense. |
| **5** | [`docs/screenshots/05_centro_mando_claro.png`](docs/screenshots/05_centro_mando_claro.png) | **Ergonomía Visual: Modo Claro Tribunal** | • Transición animada de **Mazo Jurídico hacia las 4 esquinas**.<br>• Paleta Papel Oficial / Azul Tinta adaptable a turnos diurnos o nocturnos.<br>• Gráficos ECharts reactivos al instante. |
| **6** | [`docs/screenshots/06_smartwatch_bot_rapido.png`](docs/screenshots/06_smartwatch_bot_rapido.png) | **Multi-Dispositivo hasta Smartwatch** | • Diseño porcentual fluido para **PC, Laptop, Tablet, Android/iOS y Smartwatch**.<br>• En relojes (`<= 320px`), muestra únicamente el **Bot 3D de consulta rápida por voz/toque**. |

### Prompt Listo para Copiar en Flow (Generación Automática de Slides)
```text
Crea una presentación ejecutiva e institucional de 7 diapositivas para "LexVen · Asistente Jurídico Soberano (IusHackatón 2026 - TSJ/DEM)".
Usa una estética sobria de Azul Medianoche (#0B111D), Dorado Toga (#C9A24B) y Papel Oficial (#F2EEE4).
Estructura exacta:
1. Portada + Problema: Confidencialidad judicial (Ley de Infogobierno), retardo procesal y riesgo de alucinaciones en nubes públicas.
2. Centro de Mando (Captura 01): Arquitectura 100% Air-Gapped con LFM3-1.7B vía Ollama (< 2 GB RAM, sin GPU), RBAC y KPIs (-70% tiempo).
3. Chat Bibliotecario 3D (Captura 02): Búsqueda híbrida por 7 materias, citas con Gaceta y SHA-256, trazabilidad Tool Calling, análisis de PDF/DOCX y dictado/lectura por voz.
4. Corrector y Blindaje Forense (Captura 03): Vista Diff forense, Escudo de Entidades Protegidas (0 modificaciones en cédulas, fechas, montos y expedientes) y anonimización.
5. Bóveda SHA-256 y Zero Trust (Captura 04): Verificación criptográfica de 67 fuentes venezolanas, alerta de normas derogadas y Bitácora Forense inmutable.
6. Experiencia Tribunal & Multi-Dispositivo (Capturas 05 y 06): Modo claro/oscuro con Mazo Jurídico y adaptación responsive hasta Smartwatch (solo Bot 3D rápido).
7. Cierre e Impacto: Despliegue soberano con .\start.ps1 en PCs convencionales, listo para Canaima GNU/Linux y abierto a colaboradores en GitHub.
```

---

## 3. Guion Definitivo de Video Demo (2:15 min · Adaptado a la App Real)

### 0:00 – 0:20 · Gancho y Problema
* **En pantalla:** Abrir el **Centro de Mando** (`01_centro_mando_oscuro.png`). Señalar con el cursor el badge verde `AIR-GAPPED · LOCAL` y el Axioma LexVen arriba.
* **Voz en off:**  
  *«¿Cuánto tiempo se pierde en un tribunal revisando códigos dispersos, verificando si un artículo fue derogado o puliendo escritos bajo presión? Y usar inteligencia artificial comercial en la nube implica violar la confidencialidad procesal y arriesgarse a citas inventadas. Te presento LexVen: tu asistente jurídico venezolano, verificable y 100% local.»*

### 0:20 – 0:50 · Arquitectura Soberana y Mazo Jurídico
* **En pantalla:** Recorrer las tarjetas KPI (`67 fuentes`, `-70% tiempo`) y el selector de rol (`Juez` / `Secretario` / `Escribiente`). Pulsar el botón de tema Sol/Luna para mostrar la **animación del Mazo Jurídico** cambiando a modo claro (`05_centro_mando_claro.png`), y volver a modo oscuro.
* **Voz en off:**  
  *«LexVen combina una interfaz moderna en Angular con un motor híbrido en Python y el modelo LFM3-1.7B ejecutándose localmente mediante Ollama, sin internet y sin GPU dedicada. Su principio es estricto: el modelo no responde de memoria; toda afirmación jurídica se cita con fuente oficial, sentencia y fecha de gaceta, o no se emite.»*

### 0:50 – 1:25 · Demo Estrella: Chat Bibliotecario 3D, Voz y Documentos
* **En pantalla:** Entrar a **Chat Bibliotecario** (`02_chat_bibliotecario_3d_voz.png`). Mostrar los selectores de **Materia** y **Cuerpo Normativo**, pulsar el chip rápido *«Art. 26 y 257 CRBV — Tutela judicial efectiva»* (o dictar con el botón de micrófono), abrir brevemente **Traza RAG** y pulsar **Escuchar**. Señalar también el botón **Anexar** para PDF/DOCX/TXT.
* **Voz en off:**  
  *«En el Chat Bibliotecario puedes preguntar por texto, dictar por voz o anexar un PDF o Word. LexVen consulta el corpus indexado por materia, muestra la traza exacta de herramientas con firma SHA-256 en milisegundos, alerta automáticamente si alguien cita normas derogadas del Código Civil y te permite leer o escuchar cada respuesta verificada.»*

### 1:25 – 1:55 · Corrector Blindado y Bóveda SHA-256
* **En pantalla:** Pasar a **Corrector & Auditoría** (`03_corrector_auditoria_blindaje.png`), pulsar `Cargar borrador #1` → `Corregir`. Enfocarse en el **Escudo de Datos Críticos (`0 Modificaciones`)**. Luego mostrar brevemente **Bóveda SHA-256** (`04_boveda_sha256.png`) y abrir la pestaña lateral **Bitácora**.
* **Voz en off:**  
  *«En el Modo Corrector, depuramos la redacción forense reduciendo hasta un 70% el tiempo de elaboración de autos, pero con nuestro Escudo de Datos Críticos certificamos cero alteraciones en nombres, cédulas, fechas, montos o expedientes. Todo respaldado por nuestra Bóveda SHA-256 y la Bitácora Zero Trust.»*

### 1:55 – 2:15 · Multi-Dispositivo, Arranque Local y Cierre
* **En pantalla:** Mostrar la vista responsive móvil y la vista **Smartwatch** con el Bot 3D rápido (`06_smartwatch_bot_rapido.png`), más el comando `.\start.ps1` en la carpeta `project/`.
* **Voz en off:**  
  *«Todo corre de forma privada en laptops y equipos convencionales con un solo comando `.\start.ps1`, adaptado desde escritorio hasta smartwatch para consultas rápidas por voz. LexVen: tecnología soberana y gratuita al servicio de la justicia venezolana.»*

---

## 4. Consejos Rápidos de Grabación
* **Ritmo:** Lee a ~135–145 palabras por minuto; deja 2 segundos de pausa mientras aparece la respuesta en streaming y al golpear el **Mazo Jurídico** del cambio de tema.
* **Zoom:** Graba la pantalla al `100%` o `110%` en `1920x1080` para que las tarjetas `SHA-256`, la vista Diff y el Escudo de Entidades Protegidas se lean nítidamente.
