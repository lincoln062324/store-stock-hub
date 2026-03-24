// src/integrations/supabase/types.ts
// Auto-typed to match: 20260323073838_4d0493e7-c6a8-49e4-8a95-46ee573616c9.sql

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

// ─── Enums ────────────────────────────────────────────────────
export type StockAdjustmentType = "add" | "remove" | "damaged" | "correction";
export type AlertType           = "low_stock" | "out_of_stock" | "reorder";
export type POStatus            = "draft" | "sent" | "partially_received" | "received" | "cancelled";
export type SaleStatus          = "completed" | "refunded" | "partial_refund";

// ─── Table Row Types ──────────────────────────────────────────

export interface Category {
  id:          string;
  name:        string;
  description: string | null;
  created_at:  string;
}

export interface Product {
  id:            string;
  name:          string;
  sku:           string;
  category_id:   string | null;
  description:   string | null;
  cost_price:    number;
  selling_price: number;
  reorder_level: number;
  image_url:     string | null;
  is_active:     boolean;
  created_at:    string;
  updated_at:    string;
}

export interface ProductVariant {
  id:               string;
  product_id:       string;
  variant_name:     string;
  variant_value:    string;
  sku_suffix:       string | null;
  additional_price: number | null;
  created_at:       string;
}

export interface Stock {
  id:         string;
  product_id: string;
  variant_id: string | null;
  available:  number;
  reserved:   number;
  damaged:    number;
  updated_at: string;
}

export interface StockAdjustment {
  id:              string;
  product_id:      string;
  variant_id:      string | null;
  adjustment_type: StockAdjustmentType;
  quantity:        number;
  reason:          string | null;
  created_at:      string;
}

export interface Supplier {
  id:             string;
  name:           string;
  contact_person: string | null;
  email:          string | null;
  phone:          string | null;
  address:        string | null;
  payment_terms:  string | null;
  rating:         number | null;
  is_active:      boolean;
  created_at:     string;
  updated_at:     string;
}

export interface PurchaseOrder {
  id:            string;
  po_number:     string;
  supplier_id:   string;
  status:        POStatus;
  total_amount:  number;
  notes:         string | null;
  expected_date: string | null;
  received_date: string | null;
  created_at:    string;
  updated_at:    string;
}

export interface PurchaseOrderItem {
  id:                string;
  po_id:             string;
  product_id:        string;
  variant_id:        string | null;
  quantity:          number;
  unit_price:        number;
  received_quantity: number;
  created_at:        string;
}

export interface SalesTransaction {
  id:                 string;
  transaction_number: string;
  subtotal:           number;
  tax_amount:         number;
  discount_amount:    number;
  total:              number;
  amount_paid:        number;
  change_given:       number;
  payment_method:     string;
  status:             SaleStatus;
  created_at:         string;
}

export interface SaleItem {
  id:             string;
  transaction_id: string;
  product_id:     string;
  variant_id:     string | null;
  product_name:   string;
  quantity:       number;
  unit_price:     number;
  total:          number;
  created_at:     string;
}

export interface StockAlert {
  id:         string;
  product_id: string;
  variant_id: string | null;
  alert_type: AlertType;
  message:    string;
  is_read:    boolean;
  created_at: string;
}

export interface Return {
  id:             string;
  transaction_id: string;
  product_id:     string;
  variant_id:     string | null;
  quantity:       number;
  reason:         string | null;
  created_at:     string;
}

// ─── Insert Types (omit auto-generated fields) ────────────────

export type CategoryInsert = Omit<Category, "id" | "created_at">;
export type CategoryUpdate = Partial<CategoryInsert>;

export type ProductInsert = Omit<Product, "id" | "created_at" | "updated_at">;
export type ProductUpdate = Partial<ProductInsert>;

export type ProductVariantInsert = Omit<ProductVariant, "id" | "created_at">;

export type StockInsert = Omit<Stock, "id" | "updated_at">;
export type StockUpdate = Partial<Pick<Stock, "available" | "reserved" | "damaged">>;

export type StockAdjustmentInsert = Omit<StockAdjustment, "id" | "created_at">;

export type SupplierInsert = Omit<Supplier, "id" | "created_at" | "updated_at">;
export type SupplierUpdate = Partial<SupplierInsert>;

export type PurchaseOrderInsert = Omit<PurchaseOrder, "id" | "created_at" | "updated_at">;
export type PurchaseOrderUpdate = Partial<PurchaseOrderInsert>;

export type PurchaseOrderItemInsert = Omit<PurchaseOrderItem, "id" | "created_at">;

export type SalesTransactionInsert = Omit<SalesTransaction, "id" | "created_at">;

export type SaleItemInsert = Omit<SaleItem, "id" | "created_at">;

export type StockAlertInsert = Omit<StockAlert, "id" | "created_at">;
export type StockAlertUpdate = Partial<Pick<StockAlert, "is_read">>;

export type ReturnInsert = Omit<Return, "id" | "created_at">;

// ─── Full Supabase Database type ──────────────────────────────
// This is what createClient<Database> uses for auto-completion.

export interface Database {
  public: {
    Tables: {
      categories: {
        Row:    Category;
        Insert: CategoryInsert;
        Update: CategoryUpdate;
        Relationships: [];
      };
      products: {
        Row:    Product;
        Insert: ProductInsert;
        Update: ProductUpdate;
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns:        ["category_id"];
            referencedRelation: "categories";
            referencedColumns:  ["id"];
          }
        ];
      };
      product_variants: {
        Row:    ProductVariant;
        Insert: ProductVariantInsert;
        Update: Partial<ProductVariantInsert>;
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
      stock: {
        Row:    Stock;
        Insert: StockInsert;
        Update: StockUpdate;
        Relationships: [
          {
            foreignKeyName: "stock_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "stock_variant_id_fkey";
            columns:        ["variant_id"];
            referencedRelation: "product_variants";
            referencedColumns:  ["id"];
          }
        ];
      };
      stock_adjustments: {
        Row:    StockAdjustment;
        Insert: StockAdjustmentInsert;
        Update: Partial<StockAdjustmentInsert>;
        Relationships: [
          {
            foreignKeyName: "stock_adjustments_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
      suppliers: {
        Row:    Supplier;
        Insert: SupplierInsert;
        Update: SupplierUpdate;
        Relationships: [];
      };
      purchase_orders: {
        Row:    PurchaseOrder;
        Insert: PurchaseOrderInsert;
        Update: PurchaseOrderUpdate;
        Relationships: [
          {
            foreignKeyName: "purchase_orders_supplier_id_fkey";
            columns:        ["supplier_id"];
            referencedRelation: "suppliers";
            referencedColumns:  ["id"];
          }
        ];
      };
      purchase_order_items: {
        Row:    PurchaseOrderItem;
        Insert: PurchaseOrderItemInsert;
        Update: Partial<PurchaseOrderItemInsert>;
        Relationships: [
          {
            foreignKeyName: "purchase_order_items_po_id_fkey";
            columns:        ["po_id"];
            referencedRelation: "purchase_orders";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "purchase_order_items_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
      sales_transactions: {
        Row:    SalesTransaction;
        Insert: SalesTransactionInsert;
        Update: Partial<SalesTransactionInsert>;
        Relationships: [];
      };
      sale_items: {
        Row:    SaleItem;
        Insert: SaleItemInsert;
        Update: Partial<SaleItemInsert>;
        Relationships: [
          {
            foreignKeyName: "sale_items_transaction_id_fkey";
            columns:        ["transaction_id"];
            referencedRelation: "sales_transactions";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "sale_items_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
      stock_alerts: {
        Row:    StockAlert;
        Insert: StockAlertInsert;
        Update: StockAlertUpdate;
        Relationships: [
          {
            foreignKeyName: "stock_alerts_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
      returns: {
        Row:    Return;
        Insert: ReturnInsert;
        Update: Partial<ReturnInsert>;
        Relationships: [
          {
            foreignKeyName: "returns_transaction_id_fkey";
            columns:        ["transaction_id"];
            referencedRelation: "sales_transactions";
            referencedColumns:  ["id"];
          },
          {
            foreignKeyName: "returns_product_id_fkey";
            columns:        ["product_id"];
            referencedRelation: "products";
            referencedColumns:  ["id"];
          }
        ];
      };
    };
    Views:     Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      stock_adjustment_type: StockAdjustmentType;
      alert_type:            AlertType;
      po_status:             POStatus;
      sale_status:           SaleStatus;
    };
  };
}