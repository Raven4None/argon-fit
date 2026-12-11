# Política de Privacidad — ArgonFit

**Última actualización:** 2026-12-09  
**Responsable / Desarrollador:** Raven4None (`agustin.g.doval@hotmail.com`)  
**Identificador de la aplicación:** `com.raven.argonfit`

---

## 1. Almacenamiento Local y Privacidad por Diseño
ArgonFit funciona bajo una arquitectura **Local-First**. Todos tus datos de perfil fisiológico (peso, altura, edad, sexo), registros de comidas, entrenamientos, sesiones de ayuno intermitente, pasos e hidratación se almacenan **exclusivamente de forma local** en tu dispositivo mediante `AsyncStorage`.  
Si decides ingresar una clave personal de Google Gemini API, se resguarda cifrada en el almacén seguro nativo del sistema operativo (`expo-secure-store`).

---

## 2. Permisos y Servicios de Terceros
1. **Cámara y Galería de Fotos (`CAMERA` / `NSPhotoLibraryUsageDescription`):**
   - Se utilizan únicamente cuando el usuario inicia de forma explícita el escáner de códigos de barras o selecciona una fotografía de su comida. No se captura ni sube contenido en segundo plano.
2. **OpenFoodFacts (`world.openfoodfacts.org`):**
   - Al escanear un código de barras o buscar un alimento, la app envía el código EAN/UPC o término de búsqueda a la API pública de OpenFoodFacts para obtener información nutricional. No se envía ningún identificador personal.
3. **Google Gemini API (Opcional, con consentimiento previo explícito):**
   - Si el usuario configura su propia clave de Google Gemini API (`generativelanguage.googleapis.com`), ArgonFit muestra un **modal de consentimiento explícito** antes de enviar datos por primera vez.
   - Únicamente se envía la descripción de texto o la fotografía de la comida que el usuario eligió analizar. **Jamás** se envían datos de salud, pasos, frecuencia cardíaca ni métricas de Health Connect a servicios de IA. El usuario puede elegir en todo momento usar el motor NLP local offline o revocar el consentimiento desde *Resumen → Privacidad, Salud y Control de Datos*.
4. **Publicidad No Invasiva (Google AdMob):**
   - Cuando se integra AdMob en compilaciones de distribución, los bloques de anuncios son **estrictamente nativos/banners no invasivos** y están completamente aislados de los datos de salud, nutrición y actividad física.

---

## 3. Declaración de Uso Limitado — Android Health Connect / Google Health
Cuando el usuario conecta Android Health Connect en dispositivos Android compatibles, ArgonFit solicita permisos de solo lectura (`READ_STEPS`, `READ_ACTIVE_CALORIES_BURNED`, `READ_TOTAL_CALORIES_BURNED`, `READ_HEART_RATE`, `READ_RESTING_HEART_RATE`, `READ_SLEEP`, `READ_EXERCISE`) exclusivamente para mostrar su gasto energético diario, recuperación del sueño/pulso y actividad deportiva dentro de la propia aplicación.

> **Cláusula de Uso Limitado (Limited Use):**  
> El uso de la información recibida desde Android Health Connect / Google Health API se adhiere estrictamente a la [Política de Datos de Usuario y Desarrollador de Google Health](https://developers.google.com/health/policies/health-api-developer-user-data-policy), incluidos los requisitos de Uso Limitado:
> - Los datos de salud y actividad física **nunca** se venden ni se transfieren a intermediarios de datos (data brokers), plataformas publicitarias ni terceros.
> - Los datos de salud **nunca** se utilizan para publicidad personalizada, segmentación, retargeting ni fines crediticios.
> - El usuario puede desconectar la integración en 1-2 toques desde *Resumen → Privacidad, Salud y Control de Datos* y decidir si conservar o eliminar los entrenamientos sincronizados.

---

## 4. Aviso Médico
ArgonFit es una aplicación informativa de acondicionamiento físico y bienestar general. **No es un dispositivo médico** y no diagnostica, trata, cura ni previene ninguna enfermedad. Consulta a un profesional de la salud antes de comenzar planes de déficit calórico o ayuno intermitente.

---

## 5. Eliminación de Datos y Contacto
Dado que ArgonFit no requiere creación de cuentas en servidores remotos, puedes eliminar de forma permanente e inmediata todos tus datos locales (incluyendo registros de salud, comidas, ayunos y clave cifrada) desde dentro de la app en **Resumen → Eliminar Todos Mis Datos Locales**, o desinstalando la aplicación.

Para dudas sobre privacidad o solicitudes de soporte, escribe a: **agustin.g.doval@hotmail.com**.
