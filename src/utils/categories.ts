import {
  Bike,
  Bus,
  Candy,
  Coffee,
  Coins,
  Gift,
  House,
  Laptop,
  Lightbulb,
  PawPrint,
  Pill,
  Plane,
  Shield,
  Shirt,
  ShoppingCart,
  Sparkles,
  Tv,
  UtensilsCrossed,
} from 'lucide-react-native';
import type { ComponentType } from 'react';
import type { CategoryId, Horizon, PaymentMethod, SplitMode } from '../types';

export interface CategoryMeta {
  id: CategoryId;
  label: string;
  color: string;
  Icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  /** Small everyday purchases that usually count as "gastos hormiga". */
  hormiga: boolean;
}

export const CATEGORIES: CategoryMeta[] = [
  { id: 'super', label: 'Súper', color: '#34D399', Icon: ShoppingCart, hormiga: false },
  { id: 'cafe', label: 'Café', color: '#D6A77A', Icon: Coffee, hormiga: true },
  { id: 'kiosco', label: 'Kiosco', color: '#F472B6', Icon: Candy, hormiga: true },
  { id: 'delivery', label: 'Delivery', color: '#FB923C', Icon: Bike, hormiga: true },
  { id: 'salidas', label: 'Salidas', color: '#F87171', Icon: UtensilsCrossed, hormiga: false },
  { id: 'transporte', label: 'Transporte', color: '#60A5FA', Icon: Bus, hormiga: false },
  { id: 'hogar', label: 'Hogar', color: '#A78BFA', Icon: House, hormiga: false },
  { id: 'servicios', label: 'Servicios', color: '#FACC15', Icon: Lightbulb, hormiga: false },
  { id: 'suscripciones', label: 'Suscripciones', color: '#E879F9', Icon: Tv, hormiga: false },
  { id: 'salud', label: 'Salud', color: '#2DD4BF', Icon: Pill, hormiga: false },
  { id: 'ropa', label: 'Ropa', color: '#818CF8', Icon: Shirt, hormiga: false },
  { id: 'tecnologia', label: 'Tecnología', color: '#38BDF8', Icon: Laptop, hormiga: false },
  { id: 'viajes', label: 'Viajes', color: '#4ADE80', Icon: Plane, hormiga: false },
  { id: 'mascotas', label: 'Mascotas', color: '#FDBA74', Icon: PawPrint, hormiga: false },
  { id: 'regalos', label: 'Regalos', color: '#FB7185', Icon: Gift, hormiga: false },
  { id: 'propinas', label: 'Propinas', color: '#FCD34D', Icon: Coins, hormiga: true },
  { id: 'seguros', label: 'Seguros', color: '#94A3B8', Icon: Shield, hormiga: false },
  { id: 'otros', label: 'Otros', color: '#A1A1AA', Icon: Sparkles, hormiga: false },
];

const BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<CategoryId, CategoryMeta>;

export function getCategory(id: CategoryId): CategoryMeta {
  return BY_ID[id] ?? BY_ID.otros;
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  credito: 'Crédito',
  debito: 'Débito',
  efectivo: 'Efectivo',
};

export const PAYMENT_LONG: Record<PaymentMethod, string> = {
  credito: 'Tarjeta de crédito',
  debito: 'Débito',
  efectivo: 'Efectivo',
};

export const HORIZON_LABELS: Record<Horizon, string> = {
  diario: 'Diario',
  mensual: 'Mensual',
  anual: 'Anual',
};

export const SPLIT_LABELS: Record<SplitMode, string> = {
  mitad: '50/50',
  proporcional: 'Proporcional',
  individual: 'Individual',
};

export const INSTALLMENT_OPTIONS = [1, 3, 6, 12];

export const PARTNER_AVATARS = ['🐻', '🦊', '🐼', '🐨', '🦁', '🐯', '🐸', '🐵', '🐰', '🐶', '🐧', '🦉'];

export const PARTNER_COLORS = ['#60A5FA', '#F472B6', '#34D399', '#FBBF24', '#A78BFA', '#FB923C'];

export const CARD_COLORS = ['#1E3A8A', '#7C2D12', '#14532D', '#4C1D95', '#27272A', '#831843'];
