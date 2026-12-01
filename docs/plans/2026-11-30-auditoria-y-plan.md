# Caiza — Auditoría (Fase 1) y plan de mejoras (Fase 2)

Fecha: 2026-11-30 · Stack: Expo SDK 58, React Native 0.88, React 19.3, TypeScript 6 (strict) · ~5.200 líneas en `App.tsx` + `src/`

## Fase 1 — Diagnóstico

### Estado general
- `npx tsc --noEmit` ✅ sin errores · `npx expo lint` ✅ sin warnings · `npx expo-doctor` ✅ 20/20 · bundle Android ✅ compila.
- Sin red, sin backend, sin claves ni secretos en el código. Todo vive en el teléfono (AsyncStorage).
- Git: hay repo local (`master`) pero **sin ningún commit** y **sin remoto**. `src/`, `README.md` y `eslint.config.js` ni siquiera están agregados.
- **Sin tests** (no hay Jest ni ningún archivo de test).

### Arquitectura actual
- `App.tsx` maneja la navegación con un `useState` de pestaña y monta **las 4 pantallas a la vez** (las ocultas con `display: 'none'`).
- `FinanceContext` (useReducer + AsyncStorage) guarda **todo el estado en una sola clave JSON**, que se reescribe entera en cada cambio.
- `SheetsContext` abre los bottom sheets globales (registrar, Kaisa, tarjeta).
- La lógica de negocio está en funciones puras (`utils/finance.ts`, `utils/kaisa.ts`): muy testeable.

### Contraste con docs oficiales de Expo SDK 58
| Tema | Recomendación oficial | Caiza hoy |
|---|---|---|
| Navegación | Expo Router es "the default and recommended routing solution"; soporta tabs custom (`expo-router/ui`, experimental) | Navegación casera con estado (AGENTS.md también exige Expo Router) |
| Safe areas | `react-native-safe-area-context` | ✅ ya se usa |
| Almacenamiento | AsyncStorage válido para datos chicos, **sin cifrar**. SecureStore solo para secretos chicos | AsyncStorage con todo el historial financiero sin cifrar |
| Testing | `jest-expo` (Jest 30) + `@testing-library/react-native`; `react-test-renderer` deprecado | No hay tests |
| Backup Android | Auto Backup activo por defecto | Sin configurar: los datos financieros entran al backup de Google |

### Hallazgos de code review y seguridad

**🔴 Crítico / bugs**
1. **Riesgo de pérdida de datos al cambiar el esquema.** Si `version` o la forma del JSON guardado no coinciden (`isValidState`), la app carga los datos de ejemplo y el siguiente guardado **pisa los datos reales sin aviso**. Pasa lo mismo si el JSON está corrupto. Falta un sistema de migraciones y un backup previo.
2. **Animación de Kaisa corriendo en pantallas ocultas.** Las 4 pantallas están montadas y las Kaisa de Pareja o Movimientos siguen recibiendo ticks cada 180 ms aunque no se vean: re-renders y batería desperdiciados.
3. **Re-render global.** Cualquier cambio de estado re-renderiza las 4 pantallas, porque todas consumen el mismo contexto y siguen montadas. Hoy no se nota, pero escala mal con cientos de gastos.
4. **Los gastos fijos no se pueden terminar.** Un fijo mensual se repite para siempre desde su fecha (no hay "fecha de fin"). Para cortar una suscripción hay que borrarla, y con eso se pierde su historial.
5. **Los ingresos no tienen mes.** Bonos y extras cuentan todos los meses: un bono trimestral infla cada mes.

**🟠 Seguridad / privacidad**
6. Los datos financieros se guardan **sin cifrar** en AsyncStorage y entran al **Auto Backup de Android**. No hay bloqueo de la app (biometría o PIN).
7. `npm audit`: 3 vulnerabilidades moderadas en dependencias de desarrollo (`minimatch`, cadena de herramientas). No llegan al bundle de la app, pero conviene revisarlas.

**🟡 Calidad / UX**
8. **Accesibilidad:** solo 8 `accessibilityLabel` en toda la app. Chips, filas y tarjetas no anuncian su función. `textMute` (40% de opacidad) queda bajo contraste WCAG para texto chico. No se probó con tamaño de fuente del sistema agrandado.
9. **Fecha del gasto:** solo "Hoy" o "Ayer", sin selector de fecha.
10. **Borrado sin deshacer:** se confirma con `Alert`, pero no hay "Deshacer" (snackbar).
11. **Sin estados de carga reales** (solo el splash de Kaisa) **ni skeletons.**
12. **Presionables anidados:** los chips de Kaisa van dentro de una tarjeta presionable, lo que puede generar toques ambiguos.
13. **Proyección hormiga ruidosa** a principio de mes: promedio diario × 365 con 1 o 2 días de datos.
14. Kaisa responde con reglas fijas (no IA). Está bien como diseño, pero conviene dejarlo claro en la UI.

**🔵 Producto (la decisión más grande)**
15. **Cada celular tiene sus propios datos.** La app es "para la pareja", pero los dos no pueden compartir el mismo hogar desde dos teléfonos. Haría falta un backend con cuentas, un "hogar" compartido y sincronización.

## Fase 2 — Plan priorizado

### A. Crítico / bugs
- A1. **Commit base** del estado actual en `master` y rama `refactor/app-improvements`. *(No destructivo.)*
- A2. **Migraciones de datos.** `version` + funciones `migrate(vN→vN+1)`. Si algo no valida, se guarda un backup (`caiza:state:backup:<fecha>`) y se avisa, en vez de pisar los datos. Con tests.
- A3. **Pausar animaciones fuera de pantalla.** Desmontar las pantallas no visibles, o pasar `animated={isFocused}`. Esto queda resuelto con la migración a Expo Router (C1).
- A4. **Fin de gastos fijos:** campo `endDate?` y acción "Dar de baja este mes".
- A5. **Ingresos por mes:** recurrentes vs. puntuales con fecha (bono del mes X).

### B. UI/UX
- B1. **Tokens de diseño** en 3 capas (primitivos → semánticos → componentes): escala tipográfica, espaciado de 4 pt, radios y elevaciones. Contraste AA en todos los textos.
- B2. **Accesibilidad:** labels y roles en todo lo presionable, áreas táctiles de 44 pt o más, soporte de fuente grande y `reduceMotion` (pausar Kaisa y los springs).
- B3. **Skeletons** al hidratar, **empty states** con Kaisa en todas las listas, **snackbar "Deshacer"** al borrar.
- B4. **Selector de fecha** en Registrar (calendario compacto en el sheet).
- B5. Separar los chips de la tarjeta de Kaisa (sin presionables anidados) y pulir la jerarquía de Inicio.
- B6. Proyección hormiga suavizada (mínimo de 7 días de datos, o promedio de los últimos 30 días).

### C. Arquitectura / backend
- C1. **Migrar a Expo Router** (`src/app/(tabs)/…`) con un tab bar custom que mantenga el dock flotante (`expo-router/ui`). Esto resuelve A3 y el re-render global, y además cumple AGENTS.md.
- C2. **Separar contextos:** datos vs. preferencias de vista. Selectores memoizados por pantalla.
- C3. **Privacidad:** bloqueo opcional con `expo-local-authentication` y backup de Android configurado. Requiere un development build para probar biometría si Expo Go no la soporta.
- C4. *(Opcional, requiere tu decisión)* **Sincronización en pareja con Supabase**: auth, tabla `households`, membresías, gastos/tarjetas/metas con **RLS por hogar** y modo offline-first con AsyncStorage como caché. Es el cambio más grande y tiene costo de proyecto Supabase.

### D. Testing (TDD)
- D1. Setup `jest-expo` + `@testing-library/react-native`.
- D2. Tests unitarios primero sobre lo puro y crítico: `monthImpact`, `installmentStatus`, `cardUsage`, `hormigaStats`, `monthCalendar`, `diagnose`, formato ARS y migraciones (A2).
- D3. Tests de componentes clave: QuickAddSheet (validación, auto-hormiga, cuotas), ExpenseRow (borrar o deshacer), ViewToggle.
- D4. Script `npm test` y, si hay remoto en GitHub, CI con typecheck + lint + tests.

### Orden propuesto
A1 → D1/D2 (red de seguridad) → A2 → C1 (incluye A3) → A4/A5 → B1–B6 → C2/C3 → C4 solo si lo confirmás.
