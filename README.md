<p align="center">
  <img src="store-assets/feature-graphic-1024x500.png" alt="Lila Finanzas — App móvil de finanzas personales" width="100%" />
</p>

<h1 align="center">Lila Finanzas Móvil</h1>

<p align="center">
  Aplicación móvil Android <strong>100 % offline, privada y sin datos de prueba</strong> para administrar tus finanzas personales en pesos colombianos (COP).
</p>

---

## Descargar APK para Android (`v1.1.0`)

<p align="center">
  <a href="https://github.com/Santapec27/lila-finanzas/releases/latest/download/LilaFinanzas-v1.1.0.apk">
    <img src="https://img.shields.io/badge/Descargar%20APK-v1.1.0%20(Android)-7C5CFA?style=for-the-badge&logo=android&logoColor=white" alt="Descargar APK Lila Finanzas v1.1.0" />
  </a>
  &nbsp;
  <a href="https://github.com/Santapec27/lila-finanzas/releases/latest">
    <img src="https://img.shields.io/badge/Ver%20Releases%20y%20Video-Demo%20MP4-E97DA4?style=for-the-badge" alt="Ver Releases y video demo" />
  </a>
</p>

- **Descarga directa:** [LilaFinanzas-v1.1.0.apk](https://github.com/Santapec27/lila-finanzas/releases/latest/download/LilaFinanzas-v1.1.0.apk) (`com.lilafinanzas.app` · Android 6.0+ / API 23–35)
- **Video demostrativo y notas de versión:** [GitHub Releases](https://github.com/Santapec27/lila-finanzas/releases/latest)

### Cómo instalarla en tu celular Android
1. Descarga **`LilaFinanzas-v1.1.0.apk`** desde el botón de arriba y ábrelo en tu celular.
2. Si Android o Google Play Protect lo solicita, habilita **Instalar apps desconocidas** para tu navegador o app de Archivos (y desactívalo después).
3. Abre **Lila Finanzas**, ingresa tu nombre, el día de inicio de tu ciclo financiero (`1–28`), un PIN opcional y tus propias cuentas desde cero.

---

## Características principales

- **100 % offline y privada:** **sin permiso `INTERNET`** en `AndroidManifest.xml`. Toda la información se almacena únicamente en tu teléfono (`IndexedDB` + `@capacitor/preferences`).
- **Cero datos de prueba:** al abrirla por primera vez inicia vacía (`0` cuentas, `0` movimientos, `0` deudas, `0` metas). Solo se precargan las **18 categorías iniciales editables**.
- **Modo claro y modo oscuro adaptable al sistema:** paleta lavanda suave (claro) y ciruela nocturno (*Velvet Plum*, oscuro) con ajuste automático (`Sistema / Claro / Oscuro`) desde Bienvenida, menú lateral y Configuración.
- **Contabilidad exacta en centavos enteros:**
  - **Inicio (Dashboard):** 8 indicadores clave, 5 gráficos interactivos y alertas del ciclo.
  - **Mis cuentas:** saldo disponible, ahorro vinculado y total bancario real por cuenta + historial propio.
  - **Movimientos:** gastos (18+ categorías editables), ingresos (7 tipos + recurrentes por confirmar) y transferencias con **4x1000** automático sin doble conteo.
  - **Presupuestos mensuales:** alertas visuales al **70 %**, **90 %** y **100 %** + copiar del mes anterior.
  - **Mis deudas:** con y sin intereses, barra de progreso y abonos diferenciados del gasto de consumo.
  - **Mis ahorros:** metas con aportes/retiros neutros en el patrimonio, barra de progreso y faltante.
  - **Pagos fijos:** calendario mensual, frecuencias (`semanal`, `quincenal`, `mensual`, `anual`, `personalizada`) y alertas de vencimiento.
  - **Balance y cierre de mes:** conciliación bancaria en vivo (`saldo calculado` vs. `saldo real`) sin borrar historial.
  - **Informes y exportación local:** 8 vistas estadísticas, comparación entre meses y exportación a **Excel (`.xlsx`)**, **PDF (`.pdf`)** y copia de seguridad **JSON**.
  - **Calculadora financiera:** porcentajes, 4x1000, cuotas con amortización, intereses (simple/compuesto), ahorro mensual y distribución de ingresos.
- **Bloqueo local opcional:** PIN/contraseña protegida con hash SHA-256 y sal aleatoria (`Web Crypto API`).

---

## Compilar desde código fuente

Requisitos: Node.js `>= 20`, JDK 21 y Android SDK 35.

```bash
npm install
npm run typecheck
npm test
npm run build
npx cap sync android
```

Para firmar tus propios binarios de release, copia `android/keystore.properties.example` a `android/keystore.properties` (ignorado por Git) y apunta a tu propio archivo `.jks`.

Consulta la guía completa en [docs/GUIA_PLAY_STORE_Y_APK.md](docs/GUIA_PLAY_STORE_Y_APK.md).

---

## Estructura del proyecto

- `src/types/finance.ts` — Tipos públicos y de almacenamiento local.
- `src/utils/format.ts` — Formato COP, fechas `DD/MM/AAAA`, ciclos (`1–28`) y cálculo `4x1000`.
- `src/engine/accounting.ts` — Motor contable puro offline.
- `src/storage/persistence.ts` — Persistencia dual (`IndexedDB` + mirror local).
- `src/utils/mobileExports.ts` — Exportación `.json`, `.xlsx` y `.pdf` en el dispositivo.
- `src/context/MobileAppContext.tsx` — Estado global y sincronización de tema (`Sistema / Claro / Oscuro`).
- `src/components/ui.tsx` — Componentes táctiles móviles con soporte claro/oscuro.
- `tests/offline-accounting.test.mjs` — Suite de pruebas unitarias (`node --test`, 15/15 passing).
- `android/` — Proyecto Android Capacitor 7 con soporte `DayNight` y `edge-to-edge`.
