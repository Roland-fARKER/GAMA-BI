export interface BiNumberFormat {
  thousands_sep: string;
  decimal_point: string;
}

export interface BiBranding {
  company_name: string;
  app_title: string;
  app_subtitle: string;
  logo_data_uri: string;
  primary_color: string;
  secondary_color: string;
  currency_symbol: string;
  currency_name: string;
  number_format: BiNumberFormat;
}

export interface BiCompany {
  id: number;
  name: string;
  currency_symbol: string;
  currency_name: string;
}

export interface BiUserProfile {
  id: number;
  name: string;
  login: string;
  role: 'manager' | 'supervisor' | 'tv';
  can_see_margin: boolean;
  company: BiCompany;
  number_format: BiNumberFormat;
}

export interface LoginResponse {
  token: string;
  user: BiUserProfile;
}

export interface FilterOption {
  id: number | string;
  name: string;
  code?: string;
}

export interface BiFilterCatalogs {
  brands: FilterOption[];
  routes: FilterOption[];
  zones: FilterOption[];
  vendors: FilterOption[];
  modalities: FilterOption[];
  payment_conditions: FilterOption[];
}

export type DatePreset = 'today' | 'week' | 'month' | 'last_30' | 'year' | 'custom';

export interface BiFilterState {
  preset: DatePreset;
  date_from: string;
  date_to: string;
  brand_ids: number[];
  route_ids: number[];
  zone_ids: number[];
  vendor_ids: number[];
  vendor_type: '' | 'presale' | 'van_sale';
  payment_condition: '' | 'cash' | 'credit';
}

export interface KpiDelta {
  value: number;
  prev: number;
  delta_pct: number;
  margin_pct?: number;
  count?: number;
}

export interface ReceivableKpi {
  value: number;
  overdue: number;
  overdue_count: number;
}

export interface TrendPoint {
  period: string;
  sales: number;
  units: number;
  orders: number;
}

export interface BiAlert {
  severity: 'info' | 'warning' | 'danger';
  code: string;
  title: string;
  detail: string;
}

export interface DashboardSummaryResponse {
  period: {
    date_from: string;
    date_to: string;
    prev_from: string;
    prev_to: string;
  };
  kpis: {
    sales_total: KpiDelta;
    sales_untaxed: KpiDelta;
    orders_count: KpiDelta;
    units_sold: KpiDelta;
    avg_ticket: KpiDelta;
    gross_margin: KpiDelta;
    collections_total: KpiDelta;
    receivable_total: ReceivableKpi;
  };
  trend: TrendPoint[];
  alerts: BiAlert[];
  generated_at: string;
}

export type BreakdownDimension =
  | 'brand'
  | 'vendor'
  | 'route'
  | 'zone'
  | 'client'
  | 'product'
  | 'modality'
  | 'payment_condition';

export interface BreakdownRow {
  id: number | string | null;
  name: string;
  sales: number;
  sales_untaxed: number;
  units: number;
  orders: number;
  margin: number;
  margin_pct: number;
  share_pct: number;
  prev_sales?: number;
  delta_pct?: number;
  abc_class?: 'A' | 'B' | 'C';
}

export interface BreakdownResponse {
  dimension: BreakdownDimension;
  total_sales: number;
  rows: BreakdownRow[];
}

export interface CommercialMapPoint {
  id: number;
  name: string;
  city: string;
  phone: string;
  lat: number;
  lng: number;
  route: string;
  zone: string;
  sales: number;
  orders: number;
  balance: number;
  overdue: number;
  status: 'active' | 'overdue' | 'idle';
}

export interface CommercialMapResponse {
  points: CommercialMapPoint[];
  total: number;
}

export interface PulseEvent {
  type: 'order' | 'receipt';
  id: number;
  ref: string;
  partner: string;
  actor: string;
  amount: number;
  meta: string;
  is_reconciled?: boolean;
  timestamp: string;
}

export interface LivePulseResponse {
  events: PulseEvent[];
  server_time: string;
}

export type WidgetId = 'trend' | 'brands' | 'vendors' | 'routes' | 'pulse';
export type WidgetChartMode = 'line' | 'bar' | 'pie';

export interface BiWidgetConfig {
  id: WidgetId;
  title: string;
  visible: boolean;
  chartType: WidgetChartMode;
  span: 6 | 12;
}

export interface BiSavedView {
  id: number;
  name: string;
  is_shared: boolean;
  is_default: boolean;
  is_owner: boolean;
  config: {
    kind?: 'executive' | 'studio';
    widgets?: BiWidgetConfig[];
    studioWidgets?: StudioWidget[];
    preset?: DatePreset;
  };
}

export type StudioWidgetKind = 'kpi' | 'chart' | 'table' | 'trend';
export type StudioChartViz = 'bar_h' | 'bar_v' | 'line' | 'pie' | 'treemap';
export type StudioMetric = 'sales' | 'units' | 'orders' | 'margin' | 'margin_pct';
export type StudioKpiKey =
  | 'sales_total'
  | 'collections_total'
  | 'gross_margin'
  | 'orders_count'
  | 'avg_ticket'
  | 'units_sold'
  | 'receivable_total';

export interface StudioWidget {
  uid: string;
  kind: StudioWidgetKind;
  title: string;
  span: 3 | 4 | 6 | 8 | 12;
  kpiKey?: StudioKpiKey;
  dimension?: BreakdownDimension;
  metric?: StudioMetric;
  viz?: StudioChartViz;
  limit?: number;
  color?: string;
}

export type PivotDimension = BreakdownDimension | 'month';
export type PivotMetric = 'sales' | 'units' | 'orders' | 'margin';

export interface PivotRow {
  label: string;
  values: Record<string, number>;
  total: number;
}

export interface PivotResponse {
  row_dim: PivotDimension;
  col_dim: PivotDimension | 'none';
  metric: PivotMetric;
  columns: string[];
  rows: PivotRow[];
  col_totals: Record<string, number>;
  grand_total: number;
}

export type ExplorerEntity = 'orders' | 'invoices' | 'receipts' | 'products';

export interface ExplorerResponse {
  entity: ExplorerEntity;
  can_edit: boolean;
  rows: Record<string, unknown>[];
}

export interface DrilldownLine {
  id: number;
  order_id: number;
  order_name: string;
  date: string;
  partner: string;
  vendor: string;
  sku: string;
  product: string;
  brand: string;
  qty: number;
  price_unit: number;
  discount: number;
  total: number;
  odoo_url: string;
}

export interface DrilldownResponse {
  count: number;
  total_amount: number;
  total_qty: number;
  rows: DrilldownLine[];
}

export type InventoryStatus = 'urgent' | 'reorder' | 'healthy' | 'dead_stock';

export interface InventorySkuRow {
  id: number;
  sku: string;
  name: string;
  brand: string;
  qty_on_hand: number;
  qty_available: number;
  cost_value: number;
  sold_60d: number;
  sold_amt_60d: number;
  daily_velocity: number;
  days_cover: number;
  suggested_buy: number;
  status: InventoryStatus;
  recommendation: string;
  abc_class: 'A' | 'B' | 'C';
}

export interface InventoryOverviewResponse {
  kpis: {
    cost_value: number;
    sale_value: number;
    total_units: number;
    urgent_count: number;
    reorder_count: number;
    dead_count: number;
    dead_value: number;
    in_qty: number;
    out_qty: number;
  };
  flow: { period: string; in_qty: number; out_qty: number }[];
  by_brand: { name: string; cost_value: number; sale_value: number; units: number; skus: number }[];
  by_operation: { name: string; qty: number; moves: number }[];
  recommendations: InventorySkuRow[];
}

export interface AgingBuckets {
  current: number;
  d1_30: number;
  d31_60: number;
  d61_90: number;
  d90_plus: number;
  total: number;
}

export interface AgingClientRow extends AgingBuckets {
  id: number;
  name: string;
  route: string;
  vendor: string;
  invoices: number;
}

export interface AgingRouteRow extends AgingBuckets {
  name: string;
}

export interface AgingResponse {
  buckets: AgingBuckets;
  by_route: AgingRouteRow[];
  clients: AgingClientRow[];
}
