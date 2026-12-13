# Guía de Cumplimiento Pre-Envío: Apple App Store & Google Play Console

Este documento resume la alineación de **ArgonFit** (`com.raven.argonfit`, v1.0.0) con las guías de `Raven4None/app-store-compliance`, `nextlevelbuilder/ui-ux-pro-max-skill` y las políticas oficiales de Google Health Connect (`https://developers.google.com/health/policies/health-api-developer-user-data-policy` y `https://developers.google.com/health/promote`).

---

## 1. Requisitos Externos Antes de Subir el Binario
Antes de enviar a revisión en **App Store Connect** o **Google Play Console**, asegúrate de completar estos 3 pasos fuera del repositorio:
1. **Publicar `PRIVACY_POLICY.md` en una URL HTTPS pública** (por ejemplo usando GitHub Pages de `Raven4None/argon-fit` o un enlace directo estable) y pegar esa URL en App Store Connect y Google Play Console.
2. **Capturas de pantalla reales del build actual** mostrando la app en uso en teléfono (nunca solo el splash screen ni marcos con hardware de otra plataforma).
3. **Configurar IDs reales de AdMob** en `src/components/NativeAdCard.tsx` si compilas con `react-native-google-mobile-ads` en producción (actualmente usa `TestIds.BANNER` de forma segura y fallback compatible con Expo Go).

---

## 2. Google Play Console — Formularios Clave
### A. Data Safety (Seguridad de los Datos)
- **¿Recopila o comparte datos tu app?**
  - **Health and fitness** (solo si el usuario activa Health Connect o registra métricas): almacenado localmente en el dispositivo; **no se comparte con terceros** ni se usa para publicidad.
  - **Fotos o texto de comidas (Opcional):** solo se envían a **Google Gemini API** si el usuario introduce su propia API Key y acepta explícitamente el modal `AIConsentModal`.
  - **Publicidad (AdMob en APK nativo):** identificadores estándar del SDK publicitario si se incluye `react-native-google-mobile-ads`, nunca vinculados a datos de salud.
- **Eliminación de datos y cuenta:** Las cuentas locales (email + contraseña hasheada con SHA-256 en el dispositivo) y todos los datos asociados se eliminan por completo desde la app (`Resumen → Eliminar Todos Mis Datos Locales`). No se crean cuentas en servidores propios.

### B. Health Apps & Health Connect Declaration
- **Categoría:** Fitness / Bienestar y Nutrición (**No es dispositivo médico**).
- **Permisos declarados en `app.json`:**
  - `android.permission.health.READ_STEPS`: Mostrar pasos diarios y calcular NEAT.
  - `android.permission.health.READ_ACTIVE_CALORIES_BURNED` y `READ_TOTAL_CALORIES_BURNED`: Balance energético diario.
  - `android.permission.health.READ_HEART_RATE` y `READ_RESTING_HEART_RATE`: Mostrar FC de reposo/media, evaluar recuperación/estrés y ajustar estimación calórica deportiva.
  - `android.permission.health.READ_SLEEP`: Leer horas de sueño para sugerir sesiones de respiración y descompresión nerviosa.
  - `android.permission.health.READ_EXERCISE`: Importar sesiones deportivas sin duplicación.
- **Control del usuario:** Desconexión en 2 toques desde `Resumen → Desconectar Health Connect / Smartwatch`, con opción explícita de conservar o borrar sesiones importadas.
- **Nota sobre `targetSdkVersion`:** Al compilar con EAS (`eas build`), verificar que `targetSdkVersion` sea `>= 35` (y `>= 36` según el calendario 2026 de Google Play).

---

## 3. Apple App Store Connect — Formularios Clave
### A. App Privacy Nutrition Labels
- **Tracking:** `False` (`NSPrivacyTracking: false` en `app.json`).
- **Health & Fitness / Fotos:** Procesamiento local en dispositivo (y envío opcional a Gemini solo bajo consentimiento modal `Apple 5.1.2`).
- **Privacy Manifest (`ios.privacyManifests` en `app.json`):** Declarados `NSPrivacyAccessedAPICategoryUserDefaults` (`CA92.1`) y `NSPrivacyAccessedAPICategoryFileTimestamp` (`C617.1`).
- **Export Compliance:** Configurado `ITSAppUsesNonExemptEncryption: false`.

---

## 4. Plantilla Lista para Review Notes (Copiar y Pegar)
```text
1. SCREEN RECORDING
Demo video URL: <pegar enlace de grabación en dispositivo físico mostrando Dashboard, Nutrición con escáner/texto, Ayuno Intermitente, Entrenamiento con Rest Timer y Privacidad/Borrado de datos>

2. APP PURPOSE
Problem it solves: ArgonFit helps users track daily caloric intake, estimate total daily energy expenditure (TDEE), follow time-adapted workouts with real exercise technique photos, and monitor intermittent fasting windows.
Value it provides: All-in-one offline-first fitness, nutrition, fasting, mindfulness, and real Health Connect / BLE heart-rate companion with local-first accounts and zero cloud lock-in.

3. ACCESS INSTRUCTIONS AND TEST CREDENTIALS
On first launch, create a local account directly on AuthScreen (any email + 6+ char password; stored locally on-device, no email verification needed; optional Google/Facebook OAuth is also supported if configured) and complete the brief onboarding calorie questionnaire. All accounts start cleanly from 0 (no mockup data). Once inside, all 6 tabs are accessible:
- Balance: View daily energy balance ring, macros, water tracker, Mindfulness quick card, and real Android Health Connect / live BLE (0x180D) heart-rate sync panel.
- Nutrición: Test natural text food analysis (works offline; optional Gemini key triggers explicit consent modal first), barcode scanner (OpenFoodFacts), 1-tap quick foods, and optional Mindful Eating check-in.
- Ayuno: Select protocol (14:10, 16:8, 18:6, 20:4, Custom), start/end fasting session with milestone notification toggle, and launch 4-4-4-4 craving-control breathing.
- Entrenar: Generate routine by time/equipment/muscle group, log sets/reps to trigger Rest Timer Pro with 4-6 guided breathing & local notification alerts, or log classic sports.
- Mindfulness: Access guided visual + haptic breathing protocols (4-6, 4-4-4-4, 4-7-8, 3-2-3, 4-2-6), recovery & stress readiness insights, mindful eating stats, and notification/haptic settings.
- Resumen: View 7/30-day analytics, stress & mindful eating summary, Privacy Policy / Medical Disclaimer modal, Health Connect disconnect, and full local data deletion.

4. EXTERNAL SERVICES
- OpenFoodFacts API (world.openfoodfacts.org) / Public food barcode & nutrition lookup.
- Google Gemini API (generativelanguage.googleapis.com) / Optional user-provided API key for meal text/photo estimation, gated by an explicit user consent modal (users can opt to stay 100% offline).
- Android Health Connect (Android builds only) / Optional read-only activity & heart rate sync adhering to Limited Use rules.

5. REGIONAL DIFFERENCES
This app works the same in every region.

6. REGULATED INDUSTRY DOCUMENTATION
Not applicable — ArgonFit is a general wellness and fitness app, not a medical device. Clear non-medical disclaimers are displayed inside the app and in the Privacy & Health modal.
```
