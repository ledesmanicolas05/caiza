# Caiza 🐈‍⬛ — finanzas en pareja

App móvil (Expo + React Native + TypeScript) para manejar la plata en pareja: sueldos, gastos diarios/mensuales/anuales, gastos hormiga, tarjetas con cuotas en tiempo real, metas compartidas y **Kaisa**, una gata negra que lee sus números y les dice qué está de más y qué les falta.

## Setup desde cero

Este repo ya está creado e instalado. Si querés reproducirlo desde cero:

```bash
npx create-expo-app@latest caiza --template blank-typescript
cd caiza
npx expo install react-native-svg @react-native-async-storage/async-storage react-native-safe-area-context expo-haptics expo-router react-native-screens expo-linking expo-constants
npm install lucide-react-native
npx expo install jest-expo jest @types/jest @testing-library/react-native -- --save-dev
```

Después copiá `app.json`, `package.json` (`main: expo-router/entry` y la config de Jest) y la carpeta `src/` de este proyecto.

## Correrla en el teléfono (Expo Go)

```bash
npm install
npx expo start
```

Escaneá el QR con **Expo Go** (Android) o con la cámara (iOS). Todas las librerías usadas vienen incluidas en Expo Go, así que no hace falta un development build.

## Estructura

```
src/
  app/                       # Rutas (Expo Router)
    _layout.tsx              # Providers, tema oscuro, sheets globales, splash de Kaisa
    (tabs)/_layout.tsx       # Tabs headless + dock flotante
    (tabs)/index.tsx         # Inicio
    (tabs)/movimientos.tsx   # Lista y calendario (acepta ?mode=&horizon=&hormiga=1)
    (tabs)/tarjetas.tsx
    (tabs)/pareja.tsx
  navigation.ts              # Hrefs de las tabs y params de Movimientos
  types/index.ts             # Modelo de datos
  theme.ts                   # Paleta, radios, tipografía
  data/sampleData.ts         # Datos de ejemplo (fechas relativas a hoy)
  data/storage.ts            # Carga segura: migraciones, reparación y backups
  context/
    FinanceContext.tsx       # Estado global + persistencia en AsyncStorage
    SheetsContext.tsx        # Abrir sheets (registrar, Kaisa, tarjeta) desde cualquier pantalla
    ScreenFocus.tsx          # Pausa animaciones en pantallas que no se ven
  utils/
    finance.ts               # Ingresos, impacto mensual, cuotas, límite ocupado, hormiga, balance
    kaisa.ts                 # Diagnóstico (de más / de menos) y respuestas del chat
    format.ts                # Formato ARS ($1.234.567), fechas en español
    categories.ts            # Categorías, íconos y etiquetas
    haptics.ts
  components/
    FloatingDock.tsx         # Dock flotante de squircles (TabTriggers de Expo Router + botón +)
    SheetsHost.tsx           # Provider que monta los bottom sheets globales
    KaisaAvatar.tsx          # Kaisa en pixel art: 6 humores animados, cuerpo entero o badge
    KaisaWidget.tsx          # Tarjeta de Kaisa en Inicio
    KaisaSheet.tsx           # Chat con prompts rápidos
    QuickAddSheet.tsx        # Registrar/editar gasto en 5 segundos
    CardDetailSheet.tsx      # Qué ocupa el límite: por compra y por categoría
    CardFormSheet.tsx        # Alta/edición de tarjetas
    CreditCardVisual.tsx     # Plástico + barra de límite ocupado/disponible
    Goals.tsx                # Metas en pareja, aportes y edición
    ExpenseRow.tsx           # Fila deslizable (swipe → Eliminar, tap → editar)
    BottomSheet.tsx, ui.tsx, ViewToggle.tsx, CategoryIcon.tsx
  __tests__/                 # Jest (lógica, storage, provider y navegación)
  screens/
    HomeScreen.tsx           # Disponible del mes, Kaisa, hormiga, tarjetas, horizontes, metas, últimos movimientos
    SearchScreen.tsx         # Movimientos: búsqueda, filtros y calendario
    CardsScreen.tsx          # Tarjetas y medios de pago del mes
    ProfileScreen.tsx        # Perfiles, sueldos, restaurar datos de ejemplo
```

## Cómo calcula

- **Proporcional al sueldo**: cada uno paga según su parte del ingreso total del hogar.
- **Impacto mensual**: las compras en cuotas pesan `monto / cuotas` cada mes; los gastos fijos se repiten todos los meses; los anuales se reservan como `monto / 12`.
- **Límite ocupado**: suma de las cuotas que todavía no vencieron (según día de cierre y vencimiento de cada tarjeta), más los débitos automáticos del ciclo.
- **Kaisa** se alarma si una tarjeta supera el 60 %, si los gastos hormiga proyectan más del 3 % del ingreso anual, si el ahorro queda por debajo del 15 % o si el fondo de emergencia no cubre 3 meses.

## Scripts útiles

```bash
npm test           # tests (Jest)
npm run typecheck  # tsc --noEmit
npm run lint       # expo lint
```
