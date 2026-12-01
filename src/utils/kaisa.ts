import type { AppState, Insight, KaisaMood } from '../types';
import { getCategory } from './categories';
import {
  addMonths,
  allCardUsage,
  cardBills,
  goalSaved,
  hormigaStats,
  householdIncome,
  isFuture,
  monthSummary,
} from './finance';
import { formatMoney, formatPercent, MONTHS } from './format';

export interface Diagnosis {
  mood: KaisaMood;
  score: number; // 0..100
  insights: Insight[];
  headline: string;
}

const UTILIZATION_ALERT = 0.6;

/** Kaisa reads the household numbers and decides what's "de más" and what's "de menos". */
export function diagnose(state: AppState, today = new Date()): Diagnosis {
  const s = monthSummary(state, 'pareja', today);
  const income = householdIncome(state, today);
  const hormiga = hormigaStats(state, 'pareja', today);
  const cards = allCardUsage(state, today);
  const insights: Insight[] = [];
  let score = 100;

  // ---- De más ----
  for (const u of cards) {
    if (u.pct > UTILIZATION_ALERT) {
      score -= u.pct > 0.85 ? 22 : 14;
      insights.push({
        id: `card-${u.card.id}`,
        kind: 'demas',
        title: `${u.card.name} al ${formatPercent(u.pct)}`,
        detail: `Tienen ${formatMoney(u.used)} ocupados de ${formatMoney(u.card.limit)}. Pasar del 60% me eriza los bigotes: frenen compras nuevas en esta tarjeta hasta que bajen algunas cuotas.`,
      });
    }
  }

  // Alert when ant expenses project to more than ~3% of the yearly household income.
  if (income > 0 && hormiga.yearProjection > income * 12 * 0.03) {
    score -= 12;
    const top = hormiga.topCategory ? getCategory(hormiga.topCategory).label.toLowerCase() : 'gustitos';
    insights.push({
      id: 'hormiga',
      kind: 'demas',
      title: 'Gastos hormiga en subida',
      detail: `Al ritmo actual suman ${formatMoney(hormiga.yearProjection)} al año, sobre todo en ${top}. Recortar un tercio les ahorra ${formatMoney(hormiga.yearProjection / 3)} anuales.`,
    });
  }

  const topCat = s.byCategory.find((c) => !['hogar', 'servicios', 'seguros', 'salud'].includes(c.category));
  if (topCat && s.totalOut > 0 && topCat.amount / s.totalOut > 0.18) {
    score -= 6;
    insights.push({
      id: 'topcat',
      kind: 'demas',
      title: `${getCategory(topCat.category).label}: ${formatMoney(topCat.amount)} este mes`,
      detail: `Es el ${formatPercent(topCat.amount / s.totalOut)} de todo lo que sale. Bajarlo un 20% libera ${formatMoney(topCat.amount * 0.2)} por mes.`,
    });
  }

  if (s.income > 0 && s.projectedSpend + s.fixed + s.annualReserve > s.income * 0.95) {
    score -= 15;
    insights.push({
      id: 'pace',
      kind: 'demas',
      title: 'El ritmo del mes viene ajustado',
      detail: `Si siguen así, cierran el mes gastando ${formatMoney(s.projectedSpend + s.fixed)} contra ${formatMoney(s.income)} de ingresos.`,
    });
  }

  // Spending more than what comes in is the most serious signal: weigh it heavily.
  if (s.free < 0) {
    score -= 25;
    insights.push({
      id: 'deficit',
      kind: 'demas',
      title: `Gastan ${formatMoney(Math.abs(s.free))} más de lo que entra`,
      detail: 'Este mes las salidas superan los ingresos. Frenen gastos no esenciales y eviten cuotas nuevas hasta volver a positivo.',
    });
  }

  // ---- De menos ----
  if (s.income > 0 && s.savingsRate < 0.15) {
    score -= 12;
    insights.push({
      id: 'savings',
      kind: 'demenos',
      title: 'Poco margen de ahorro',
      detail: `Les queda ${formatPercent(Math.max(0, s.savingsRate))} libre del ingreso. Lo sano es apuntar al 15–20%: unos ${formatMoney(s.income * 0.15)} por mes.`,
    });
  }

  const emergency = state.goals.find((g) => g.isEmergencyFund);
  const monthlyNeeds = s.fixed + s.variable;
  const emergencyTarget = monthlyNeeds * 3;
  const emergencySaved = emergency ? goalSaved(emergency) : 0;
  if (emergencySaved < emergencyTarget) {
    score -= emergencySaved < emergencyTarget / 2 ? 10 : 5;
    insights.push({
      id: 'emergency',
      kind: 'demenos',
      title: 'Fondo de emergencia corto',
      detail: `Tienen ${formatMoney(emergencySaved)}. Para cubrir 3 meses de gastos necesitan ${formatMoney(emergencyTarget)}: faltan ${formatMoney(emergencyTarget - emergencySaved)}.`,
    });
  }

  const upcomingAnnual = state.expenses.filter((e) => e.horizon === 'anual' && isFuture(e, today));
  const upcomingTotal = upcomingAnnual.reduce((sum, e) => sum + e.amount, 0);
  if (upcomingTotal > 0 && upcomingTotal > Math.max(0, s.free) * 2) {
    score -= 8;
    insights.push({
      id: 'annual',
      kind: 'demenos',
      title: 'Falta colchón para gastos anuales',
      detail: `Se vienen ${formatMoney(upcomingTotal)} en vencimientos anuales. Separen ${formatMoney(s.annualReserve)} por mes para que no los agarre de sorpresa.`,
    });
  }

  // Next month's card statements, paid from next month's income.
  const nextMonth = addMonths(today, 1);
  const nextBill = cardBills(state, nextMonth).total;
  const nextIncome = householdIncome(state, nextMonth);
  if (nextIncome > 0 && nextBill > nextIncome * 0.4) {
    insights.push({
      id: 'heavy-statement',
      kind: 'demas',
      title: `Resumen pesado en ${MONTHS[nextMonth.getMonth()]}`,
      detail: `Entre todas las tarjetas se vienen ${formatMoney(nextBill)}, el ${formatPercent(nextBill / nextIncome)} del ingreso de ese mes. Frenen un poco con la tarjeta hasta el cierre.`,
    });
    score -= 10;
  }

  // ---- Bien ----
  if (s.savingsRate >= 0.2) {
    insights.push({
      id: 'good-savings',
      kind: 'bien',
      title: 'Buen ritmo de ahorro',
      detail: `Les queda libre el ${formatPercent(s.savingsRate)} del ingreso. Ronroneo aprobado.`,
    });
  }
  if (cards.length > 0 && cards.every((u) => u.pct < 0.3)) {
    insights.push({
      id: 'good-cards',
      kind: 'bien',
      title: 'Tarjetas tranquilas',
      detail: 'Todas por debajo del 30% de uso. Así me gusta.',
    });
  }

  score = Math.max(0, Math.min(100, score));
  const pending = insights.filter((i) => i.kind !== 'bien').length;
  const mood: KaisaMood =
    score >= 85 && s.savingsRate >= 0.25
      ? 'saving'
      : score >= 80
        ? 'happy'
        : score >= 65
          ? 'neutral'
          : score >= 45
            ? 'thoughtful'
            : score >= 25
              ? 'alert'
              : 'panic';
  const HEADLINES: Record<KaisaMood, string> = {
    saving: '¡Están ahorrando como campeones! Guardo cada moneda, miau.',
    happy: 'Miau, vienen bien. Las cuentas están ronroneando.',
    neutral: `Todo bastante en orden. Hay ${pending} detalle${pending === 1 ? '' : 's'} para mirar.`,
    thoughtful: `Mmm… hay ${pending} cosas para mirar con atención.`,
    alert: '¡Pelos de punta! Hay números que piden freno ya.',
    panic: '¡Miauuu! Esto se está desbordando: frenemos ya mismo.',
  };
  const headline = HEADLINES[mood];

  return { mood, score, insights, headline };
}

// ---------- Chat ----------

export const KAISA_PROMPTS = [
  '¿Cómo venimos este mes?',
  '¿Qué gastos están de más?',
  '¿Podemos tarjetear algo más?',
  '¿Qué nos falta?',
  'Gastos hormiga',
];

function answerMonth(state: AppState): string {
  const s = monthSummary(state, 'pareja');
  const d = diagnose(state);
  const lines = [
    `Este mes entran ${formatMoney(s.income)} entre los dos.`,
    `Ya salieron ${formatMoney(s.variable)} en gastos variables, ${formatMoney(s.fixed)} en fijos y cuotas, y reservo ${formatMoney(s.annualReserve)} para los anuales.`,
    s.free >= 0
      ? `Les quedan libres ${formatMoney(s.free)} (${formatPercent(s.savingsRate)} del ingreso).`
      : `Están ${formatMoney(Math.abs(s.free))} abajo. Eso no me gusta nada, miau.`,
    `Al ritmo de hoy, el gasto variable cerraría en ${formatMoney(s.projectedSpend)}.`,
  ];
  const VERDICTS: Record<KaisaMood, string> = {
    saving: 'Veredicto felino: ahorro de primera. Sigan así. 😼',
    happy: 'Veredicto felino: van bien. Me echo una siesta tranquila. 😼',
    neutral: 'Veredicto felino: en orden, sin sobresaltos.',
    thoughtful: 'Veredicto felino: bien, pero con un ojo abierto.',
    alert: 'Veredicto felino: hay que ajustar ya. Les dejo la lista en "¿Qué gastos están de más?".',
    panic: 'Veredicto felino: ¡alerta roja! Frenen gastos no esenciales hoy mismo.',
  };
  lines.push(VERDICTS[d.mood]);
  return lines.join('\n\n');
}

function answerExcess(state: AppState): string {
  const d = diagnose(state);
  const demas = d.insights.filter((i) => i.kind === 'demas');
  const s = monthSummary(state, 'pareja');
  const parts: string[] = [];
  if (demas.length === 0) {
    parts.push('Olfateé todo y no encontré nada fuera de lugar. Miau de aprobación.');
  } else {
    parts.push('Esto es lo que está de más:');
    demas.forEach((i) => parts.push(`• ${i.title}. ${i.detail}`));
  }
  const top3 = s.byCategory.slice(0, 3);
  if (top3.length) {
    parts.push(
      `Sus categorías más pesadas del mes: ${top3
        .map((c) => `${getCategory(c.category).label} (${formatMoney(c.amount)})`)
        .join(', ')}.`,
    );
  }
  return parts.join('\n\n');
}

function answerCards(state: AppState): string {
  const usages = allCardUsage(state);
  const s = monthSummary(state, 'pareja');
  if (usages.length === 0) return 'No tienen tarjetas cargadas. Agréguenlas en la pestaña Tarjetas y les digo cuánto aire tienen.';
  const parts = usages.map((u) => {
    const safe = Math.max(0, u.card.limit * UTILIZATION_ALERT - u.used);
    const state =
      u.pct > UTILIZATION_ALERT
        ? 'mejor no tocarla por ahora'
        : safe > 0
          ? `pueden sumar hasta ${formatMoney(safe)} sin pasar el 60%`
          : 'está justo en el límite sano';
    return `• ${u.card.name}: ${formatPercent(u.pct)} usado, ${formatMoney(u.available)} disponible — ${state}.`;
  });
  const next = addMonths(new Date(), 1);
  const bills = cardBills(state, next);
  parts.push(
    bills.total > 0
      ? `En ${MONTHS[next.getMonth()]} tienen que pagar ${formatMoney(bills.total)} de tarjetas: ${bills.bills.map((b) => `${b.card.name} ${formatMoney(b.amount)} (vence el ${b.dueDate.getDate()})`).join(', ')}.`
      : `En ${MONTHS[next.getMonth()]} no tienen nada para pagar de tarjetas, por ahora.`,
  );
  const monthlyRoom = Math.max(0, s.free * 0.3);
  // A purchase must fit both the budget (cuota) and the healthiest card's safe room.
  const bestCardRoom = Math.max(0, ...usages.map((u) => u.card.limit * UTILIZATION_ALERT - u.used));
  const maxPurchase = Math.min(monthlyRoom * 6, bestCardRoom);
  parts.push(
    maxPurchase > 0
      ? `Mirando el bolsillo: una cuota nueva de hasta ${formatMoney(monthlyRoom)} por mes no les desarma el presupuesto. Con las tarjetas como están, el tope sano hoy es una compra de ${formatMoney(maxPurchase)} (por ejemplo, 6 cuotas de ${formatMoney(maxPurchase / 6)}).`
      : 'Mirando el bolsillo: hoy no hay margen sano para cuotas nuevas. Esperemos a que cierre alguna.',
  );
  return ['Repasé las tarjetas con mis bigotes:', ...parts].join('\n\n');
}

function answerLacking(state: AppState): string {
  const d = diagnose(state);
  const demenos = d.insights.filter((i) => i.kind === 'demenos');
  if (demenos.length === 0) return 'Ahorro, fondo de emergencia y anuales: todo cubierto. Me siento orgullosa, miau.';
  return ['Esto es lo que les está faltando:', ...demenos.map((i) => `• ${i.title}. ${i.detail}`)].join('\n\n');
}

function answerHormiga(state: AppState): string {
  const h = hormigaStats(state, 'pareja');
  if (h.count === 0) return 'Este mes no registraron gastos hormiga. O son muy disciplinados o se olvidaron de anotarlos… 👀';
  const top = h.topCategory ? getCategory(h.topCategory).label.toLowerCase() : 'varios';
  return [
    `Hoy van ${formatMoney(h.today)} en gastos hormiga; en el mes, ${formatMoney(h.month)} en ${h.count} compritas.`,
    `Proyectado a un año son ${formatMoney(h.yearProjection)}. La hormiga más hambrienta es ${top}.`,
    `Desafío Kaisa: si los bajan a la mitad, en un año juntan ${formatMoney(h.yearProjection / 2)}. Eso es un buen fin de semana largo.`,
  ].join('\n\n');
}

export function kaisaAnswer(state: AppState, question: string): string {
  const q = question.toLowerCase();
  if (/(hormiga|caf|kiosco|snack|propina)/.test(q)) return answerHormiga(state);
  if (/(tarjet|cuota|l[ií]mite|cr[eé]dito|visa|master)/.test(q)) return answerCards(state);
  if (/(de m[aá]s|recort|exce|sobra|gastamos mucho)/.test(q)) return answerExcess(state);
  if (/(falta|de menos|ahorr|emergencia|anual)/.test(q)) return answerLacking(state);
  if (/(mes|venimos|c[oó]mo vamos|resumen|balance)/.test(q)) return answerMonth(state);
  if (/(hola|buenas|kaisa|gat)/.test(q)) return '¡Miau! Acá estoy, vigilando sus números desde el sillón. Preguntame por el mes, las tarjetas, los gastos hormiga o lo que les falta.';
  return 'Mmm, eso no lo entendí del todo (soy gata, no adivina 🐾). Probá preguntarme por el mes, las tarjetas, los gastos de más o los hormiga.';
}

export function kaisaGreeting(state: AppState, names: string): string {
  const d = diagnose(state);
  return `¡Miau, ${names}! ${d.headline}\n\nTóquenme cualquiera de las preguntas de abajo o escríbanme.`;
}
