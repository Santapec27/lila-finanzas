# Guía de Instalación APK y Publicación en Google Play Store — Lila Finanzas Móvil

> **Versión:** `1.0.0` (`versionCode: 1`) · **Paquete:** `com.lilafinanzas.app` · **Target SDK:** `35` (Android 15) · **Min SDK:** `23` (Android 6.0)
> **Privacidad:** Aplicación **100% offline-first**. No solicita permiso de Internet (`android.permission.INTERNET`), no tiene servidores externos y ningún dato financiero sale del dispositivo.

---

## 1. Artefactos entregados

| Archivo | Ubicación | Uso |
| :--- | :--- | :--- |
| APK firmado (personal) | `releases/LilaFinanzas-personal.apk` | Instalación directa en cualquier teléfono Android. |
| App Bundle firmado (Play Store) | `releases/LilaFinanzas-playstore.aab` | Archivo obligatorio para subir a Google Play Console. |
| APK debug | `releases/LilaFinanzas-debug.apk` | Solo pruebas internas de desarrollo. |
| Ícono de tienda (512×512) | `store-assets/icon-512.png` | Ícono de la aplicación en Google Play Store. |
| Gráfico de funciones (1024×500) | `store-assets/feature-graphic-1024x500.png` | Banner principal (Feature Graphic) en Play Store. |
| Ejemplo de configuración de firma | `android/keystore.properties.example` | Plantilla segura (sin contraseñas reales). |

---

## 2. Cómo instalar `LilaFinanzas-personal.apk` en tu Android

### Opción A: Instalación directa desde el teléfono
1. Transfiere `releases/LilaFinanzas-personal.apk` a tu celular (por cable USB, Bluetooth, Nearby Share/Quick Share, Google Drive o correo).
2. En tu teléfono, abre la app **Archivos** (o **Mis archivos** / **Descargas**) y toca `LilaFinanzas-personal.apk`.
3. Si Android muestra un aviso de seguridad (*"Por motivos de seguridad, tu teléfono no puede instalar apps desconocidas de esta fuente"*):
   - Toca **Configuración** (Ajustes).
   - Activa **Confiar en esta fuente / Permitir desde esta fuente**.
   - Regresa y pulsa **Instalar**.
4. Si **Google Play Protect** muestra el aviso *"App desconocida"* o *"No reconocida"* (normal porque aún no está publicada en Play Store):
   - Toca **Más detalles** → **Instalar de todos modos**.
5. Abre **Lila Finanzas**, configura tu nombre, día de inicio de tu ciclo financiero (`1–28`) y, opcionalmente, un PIN local de bloqueo.
6. *(Recomendado)* Luego puedes volver a desactivar **Instalar apps desconocidas** para tu app de Archivos.

### Opción B: Instalación por USB con `adb` (opcional)
```bash
adb install -r releases/LilaFinanzas-personal.apk
```

---

## 3. Respaldo CRÍTICO del Keystore de firma

> [!CAUTION]
> **¡Guarda una copia segura del keystore hoy mismo!**
> Si pierdes `android/keystore/lila-release.jks` o sus contraseñas en `android/keystore.properties`, **no podrás publicar actualizaciones** de tu app sobre la misma instalación o ficha de Google Play (a menos que uses *Play App Signing* y solicites un restablecimiento de clave de carga).

Archivos sensibles (**ya incluidos en `.gitignore` y `android/.gitignore`** — **NUNCA** los subas a GitHub ni a repositorios públicos):
- `android/keystore/lila-release.jks` (formato `PKCS12`, RSA 2048 bits, validez 10.000 días, alias `lila-finanzas`)
- `android/keystore.properties` (contiene `storePassword` y `keyPassword` generados aleatoriamente)
- `android/local.properties` (ruta local al SDK)

### Qué hacer para respaldarlos con seguridad
1. Copia `lila-release.jks` y `keystore.properties` en **dos lugares privados y cifrados** (por ejemplo: gestor de contraseñas como Bitwarden/1Password como archivo adjunto + una memoria USB guardada en casa o bóveda cifrada).
2. Al crear la app en Google Play Console, **activa Play App Signing** (firma de aplicaciones de Google Play): así Google resguarda la clave definitiva de distribución y tu `.jks` funciona como *clave de carga (upload key)*, que sí se puede recuperar con soporte de Google en caso de extravío.
3. Si cambias de computador, copia los archivos a las mismas rutas (`android/keystore/lila-release.jks` y `android/keystore.properties`). Puedes consultar el formato en `android/keystore.properties.example`.

---

## 4. Checklist completo para publicar `LilaFinanzas-playstore.aab` en Google Play Console

### Paso 1: Cuenta de desarrollador
- [ ] Crear cuenta en [Google Play Console](https://play.google.com/console) (pago único de USD $25).
- [ ] Completar verificación de identidad de Google.
- [ ] *(Si es cuenta personal nueva)* Ten en cuenta que Google suele exigir una **prueba cerrada con al menos 12 testers durante 14 días continuos** antes de habilitar el paso a Producción. Las cuentas de organización no tienen este requisito.

### Paso 2: Crear la aplicación
- [ ] **Nombre de la app:** `Lila Finanzas`
- [ ] **Idioma predeterminado:** Español (Latinoamérica / `es-419` o `es-CO`)
- [ ] **App o juego:** Aplicación
- [ ] **Gratis o de pago:** Gratis *(nota: una app gratis no puede volverse de pago después)*
- [ ] Aceptar declaraciones de Políticas del programa para desarrolladores y leyes de exportación.

### Paso 3: Ficha de Play Store principal
- [ ] **Nombre:** `Lila Finanzas` (máx. 30 caracteres)
- [ ] **Descripción breve (máx. 80 caracteres):**
  `Controla cuentas, gastos, presupuestos, metas y deudas 100% offline y privado.`
- [ ] **Descripción completa:** Destacar que es una app de finanzas personales en COP, 100% offline, sin registro en la nube, con soporte de cuentas, impuesto 4x1000 automático en transferencias, presupuestos por ciclo personalizado (`1–28`), deudas, metas de ahorro, pagos fijos, conciliación mensual, calculadoras y exportación local (JSON, Excel, PDF).
- [ ] **Ícono de la aplicación:** Subir `store-assets/icon-512.png` (512×512 PNG sin esquinas transparentes).
- [ ] **Gráfico de funciones:** Subir `store-assets/feature-graphic-1024x500.png` (1024×500 PNG).
- [ ] **Capturas de pantalla de teléfono:** Subir entre **2 y 8 capturas verticales** (mínimo 320 px, relación 16:9 o 9:16; ideal `1080×1920`). Puedes usar el emulador/teléfono real mostrando onboarding, panel principal, presupuestos, deudas/metas y reportes (siempre sin datos personales reales).
- [ ] **Categoría:** Finanzas.
- [ ] **Correo de contacto:** Tu correo de soporte público.

### Paso 4: Contenido de la aplicación (obligatorio antes de enviar a revisión)
- [ ] **Política de privacidad:** Alojar el texto de la **Sección 5** de esta guía en una URL pública `https://...` (por ejemplo GitHub Pages, Notion público o tu web) y pegarla en Play Console.
- [ ] **Acceso a la app:** Seleccionar *"Todas las funciones están disponibles sin restricciones especiales"* (el PIN local es opcional y lo crea el propio usuario).
- [ ] **Anuncios:** Seleccionar *"No, mi app no contiene anuncios"*.
- [ ] **Clasificación de contenido (IARC):** Completar cuestionario (finanzas personales, sin violencia, sin interacción entre usuarios, sin contenido sensible) → clasificación estimada *Para todos / PEGI 3*.
- [ ] **Público objetivo:** Seleccionar `18+` (o `13+`, evitando dirigirse a menores de 13 años para simplificar políticas de privacidad infantil).
- [ ] **Seguridad de los datos (Data Safety):**
  - *¿Tu app recopila o comparte alguno de los tipos de datos de usuario obligatorios?* → **No**.
  - Justificación: la app no tiene permiso `INTERNET`, no envía analítica, no usa SDKs de terceros de rastreo ni nube; los datos se almacenan exclusivamente en el dispositivo del usuario.
- [ ] **Funciones financieras (Declaración de apps financieras):** Declarar que es una **herramienta de gestión/presupuesto personal** (*personal finance / budgeting tool*). NO ofrece préstamos, crédito, banca, criptomonedas ni asesoría financiera regulada.
- [ ] **ID de publicidad:** Seleccionar *"No"*.

### Paso 5: Subir el App Bundle y lanzar
- [ ] Ir a **Pruebas → Pruebas internas** (recomendado primero para probar desde Play Store en tu teléfono) o **Pruebas cerradas** / **Producción**.
- [ ] Aceptar **Play App Signing** (recomendado).
- [ ] Subir `releases/LilaFinanzas-playstore.aab`.
- [ ] Añadir **Notas de la versión** (ej.: `Versión inicial 1.0.0: control de cuentas, movimientos, 4x1000, presupuestos por ciclo, deudas, metas de ahorro, pagos fijos, conciliación mensual, reportes y respaldo local cifrable/JSON.`).
- [ ] Verificar que **no existan errores** (revisar advertencias; la app cumple `targetSdkVersion 35`).
- [ ] Enviar a revisión de Google Play.

---

## 5. Plantilla de Política de Privacidad (100% Offline-First)

Copia, completa los campos entre corchetes `[...]` y publica este texto en una URL pública (por ejemplo `https://tuusuario.github.io/lila-finanzas-privacidad/`):

```markdown
# Política de Privacidad — Lila Finanzas

**Última actualización:** [DD/MM/AAAA]
**Responsable:** [Tu nombre o razón social]
**Correo de contacto:** [tu-correo@ejemplo.com]

## 1. Principio de privacidad total (100% offline)
Lila Finanzas es una aplicación de finanzas personales diseñada para funcionar
completamente sin conexión a Internet (offline-first). Todos los registros que
ingreses (cuentas, saldos, movimientos, presupuestos, metas de ahorro, deudas,
pagos fijos y preferencias) se almacenan exclusivamente en la memoria privada
de tu dispositivo Android.

## 2. Datos que recopilamos
**Ninguno.** Lila Finanzas:
- NO solicita permiso de acceso a Internet (`INTERNET`).
- NO requiere registro de cuenta, correo electrónico ni número telefónico.
- NO envía datos financieros ni personales a servidores propios ni de terceros.
- NO incluye publicidad, rastreadores, cookies ni SDKs de analítica.
- NO accede a tu cámara, micrófono, ubicación, contactos ni SMS.

## 3. Seguridad y PIN local
Opcionalmente puedes configurar un PIN o contraseña local para bloquear el
acceso a la aplicación en tu teléfono. Dicho PIN se protege localmente mediante
un hash criptográfico SHA-256 con sal aleatoria (no se almacena en texto plano)
y nunca abandona tu dispositivo.

## 4. Respaldos y exportaciones
La aplicación permite exportar manualmente copias de seguridad (JSON) y reportes
(Excel/PDF) mediante el menú nativo de archivos o compartir de Android. Estos
archivos se generan localmente y tú decides dónde y con quién compartirlos.
Lila Finanzas desactiva el respaldo automático en la nube del sistema
(`allowBackup="false"`) para evitar copias no controladas de tus datos.

## 5. Eliminación de datos
Puedes eliminar toda tu información en cualquier momento desde los Ajustes de
la aplicación o desinstalando Lila Finanzas (o borrando los datos de la app en
la configuración de Android). Como no guardamos copias en servidores externos,
la eliminación es inmediata y definitiva.

## 6. Cambios en esta política
Si en el futuro alguna actualización modificara el manejo local de datos, esta
política se actualizará previamente indicando la nueva fecha de revisión.

## 7. Contacto
Para preguntas sobre esta política de privacidad, escríbenos a:
[tu-correo@ejemplo.com]
```

---

## 6. Cómo compilar futuras actualizaciones

Cada vez que publiques una nueva versión en Google Play:
1. Aumenta `versionCode` (por ejemplo de `1` a `2`) y `versionName` (por ejemplo `"1.0.1"`) en `android/app/build.gradle`.
2. Ejecuta:
   ```bash
   export JAVA_HOME="$HOME/path/to/jdk-21"
   export ANDROID_HOME="$HOME/Android/Sdk"
   export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

   npm run build
   npx cap sync android
   cd android && ./gradlew assembleRelease bundleRelease
   ```
3. Los nuevos archivos quedarán en:
   - `android/app/build/outputs/apk/release/app-release.apk`
   - `android/app/build/outputs/bundle/release/app-release.aab`
