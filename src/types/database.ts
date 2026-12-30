import type { IngredientUnit } from "@/lib/units";

export type StaffRole = "admin" | "waiter" | "kitchen";

export type OrderStatus = "pending" | "open" | "billed" | "paid" | "cancelled";

export type KotStatus =
  | "held"
  | "new"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled";

export type DeviceStatus = "pending" | "confirmed" | "rejected";

export type PaymentMethod = "cash" | "upi";

export type TableStatus = "Available" | "Occupied";

export interface StaffProfile {
  user_id: string;
  name: string;
  role: StaffRole;
  active: boolean;
  created_at: string;
}

export interface DiningTable {
  id: string;
  number: number;
  qr_token: string;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  sort_order: number;
  created_at: string;
}

export interface MenuItem {
  id: string;
  category_id: string;
  name: string;
  description: string;
  image_url: string | null;
  price_paise: number;
  available: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  table_id: string;
  status: OrderStatus;
  invoice_no: string | null;
  subtotal_paise: number | null;
  cgst_paise: number | null;
  sgst_paise: number | null;
  total_paise: number | null;
  payment_method: PaymentMethod | null;
  created_at: string;
  billed_at: string | null;
  paid_at: string | null;
  /** The table's QR token at the time of payment, kept for the receipt only */
  closed_qr_token: string | null;
}

export interface OrderDevice {
  id: string;
  order_id: string;
  token_hash: string;
  status: DeviceStatus;
  created_at: string;
}

export interface Kot {
  id: string;
  order_id: string;
  device_id: string;
  kot_no: number;
  status: KotStatus;
  request_id: string;
  created_at: string;
  accepted_at: string | null;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  kot_id: string;
  menu_item_id: string;
  name: string;
  price_paise: number;
  quantity: number;
  note: string;
}

export interface Ingredient {
  id: string;
  name: string;
  quantity: number;
  unit: IngredientUnit;
  low_limit: number;
  updated_at: string;
}

export interface RecipeItem {
  menu_item_id: string;
  ingredient_id: string;
  quantity_used: number;
}

export interface StockMovement {
  id: string;
  ingredient_id: string;
  kot_id: string | null;
  change: number;
  created_at: string;
  is_sample: boolean;
}
