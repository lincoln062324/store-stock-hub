import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { Search, Plus, Minus, ShoppingCart, RotateCcw, DollarSign } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CartItem {
  product_id: string;
  name: string;
  sku: string;
  price: number;
  quantity: number;
  available: number;
}

const TAX_RATE = 0.12;

export default function POSPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState(0);
  const [amountPaid, setAmountPaid] = useState("");
  const [showPayment, setShowPayment] = useState(false);
  const [showReturn, setShowReturn] = useState(false);
  const [returnTxn, setReturnTxn] = useState("");
  const [processing, setProcessing] = useState(false);

  const { data: products } = useQuery({
    queryKey: ["pos-products", search],
    queryFn: async () => {
      let q = supabase.from("products").select("*, stock(available)").eq("is_active", true);
      if (search) q = q.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
      const { data } = await q.order("name").limit(20);
      return data ?? [];
    },
  });

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const taxAmount = subtotal * TAX_RATE;
  const total = subtotal + taxAmount - discount;
  const change = parseFloat(amountPaid || "0") - total;

  const addToCart = (product: any) => {
    const available = product.stock?.[0]?.available ?? 0;
    const existing = cart.find((i) => i.product_id === product.id);
    if (existing) {
      if (existing.quantity >= available) { toast.error("Insufficient stock"); return; }
      setCart(cart.map((i) => i.product_id === product.id ? { ...i, quantity: i.quantity + 1 } : i));
    } else {
      if (available <= 0) { toast.error("Out of stock"); return; }
      setCart([...cart, {
        product_id: product.id,
        name: product.name,
        sku: product.sku,
        price: product.selling_price,
        quantity: 1,
        available,
      }]);
    }
  };

  const updateQty = (productId: string, delta: number) => {
    setCart(cart.map((i) => {
      if (i.product_id !== productId) return i;
      const newQty = i.quantity + delta;
      if (newQty <= 0) return i;
      if (newQty > i.available) { toast.error("Insufficient stock"); return i; }
      return { ...i, quantity: newQty };
    }));
  };

  const removeFromCart = (productId: string) => setCart(cart.filter((i) => i.product_id !== productId));

  const completeSale = async () => {
    if (!cart.length) return;
    const paid = parseFloat(amountPaid || "0");
    if (paid < total) { toast.error("Insufficient payment"); return; }

    setProcessing(true);
    try {
      const txnNumber = `TXN-${Date.now().toString().slice(-8)}`;
      const { data: txn, error } = await supabase.from("sales_transactions").insert({
        transaction_number: txnNumber,
        subtotal,
        tax_amount: taxAmount,
        discount_amount: discount,
        total,
        amount_paid: paid,
        change_given: paid - total,
        payment_method: "cash",
      }).select().single();
      if (error) throw error;

      const saleItems = cart.map((i) => ({
        transaction_id: txn.id,
        product_id: i.product_id,
        product_name: i.name,
        quantity: i.quantity,
        unit_price: i.price,
        total: i.price * i.quantity,
      }));
      await supabase.from("sale_items").insert(saleItems);

      // Deduct stock
      for (const item of cart) {
        const { data: stock } = await supabase.from("stock").select("*").eq("product_id", item.product_id).maybeSingle();
        if (stock) {
          const newAvailable = Math.max(0, stock.available - item.quantity);
          await supabase.from("stock").update({ available: newAvailable }).eq("id", stock.id);

          // Check for alerts
          const { data: product } = await supabase.from("products").select("reorder_level, name").eq("id", item.product_id).single();
          if (product && newAvailable <= 0) {
            await supabase.from("stock_alerts").insert({
              product_id: item.product_id,
              alert_type: "out_of_stock",
              message: `${product.name} is out of stock`,
            });
          } else if (product && newAvailable <= product.reorder_level) {
            await supabase.from("stock_alerts").insert({
              product_id: item.product_id,
              alert_type: "low_stock",
              message: `${product.name} is below reorder level (${newAvailable} remaining)`,
            });
          }
        }
      }

      toast.success(`Sale ${txnNumber} completed! Change: ₱${(paid - total).toFixed(2)}`);
      setCart([]);
      setDiscount(0);
      setAmountPaid("");
      setShowPayment(false);
      queryClient.invalidateQueries();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  const processReturn = async () => {
    if (!returnTxn) return;
    setProcessing(true);
    try {
      const { data: txn } = await supabase.from("sales_transactions").select("*").eq("transaction_number", returnTxn).single();
      if (!txn) { toast.error("Transaction not found"); return; }

      const { data: items } = await supabase.from("sale_items").select("*").eq("transaction_id", txn.id);
      if (!items?.length) { toast.error("No items found"); return; }

      // Restock items
      for (const item of items) {
        const { data: stock } = await supabase.from("stock").select("*").eq("product_id", item.product_id).maybeSingle();
        if (stock) {
          await supabase.from("stock").update({ available: stock.available + item.quantity }).eq("id", stock.id);
        }
        await supabase.from("returns").insert({
          transaction_id: txn.id,
          product_id: item.product_id,
          quantity: item.quantity,
          reason: "Customer return",
        });
      }

      await supabase.from("sales_transactions").update({ status: "refunded" }).eq("id", txn.id);
      toast.success("Return processed and stock restored");
      setShowReturn(false);
      setReturnTxn("");
      queryClient.invalidateQueries();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <ShoppingCart className="w-6 h-6" /> Point of Sale
        </h1>
        <Button variant="outline" onClick={() => setShowReturn(true)}>
          <RotateCcw className="w-4 h-4 mr-2" />Process Return
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Product Search */}
        <div className="lg:col-span-3 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search products by name or SKU..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-11" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {products?.map((p) => {
              const avail = p.stock?.[0]?.available ?? 0;
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  disabled={avail <= 0}
                  className="stat-card text-left cursor-pointer active:scale-[0.97] transition-transform disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <p className="font-medium text-sm truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{p.sku}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="font-semibold text-sm">₱{Number(p.selling_price).toLocaleString()}</span>
                    <span className={`text-xs ${avail <= 0 ? "text-destructive" : "text-muted-foreground"}`}>
                      {avail} left
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cart */}
        <div className="lg:col-span-2">
          <div className="stat-card sticky top-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" /> Cart ({cart.length})
            </h3>

            {!cart.length ? (
              <p className="text-sm text-muted-foreground py-8 text-center">Add items to start a sale</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto mb-4">
                {cart.map((item) => (
                  <div key={item.product_id} className="flex items-center justify-between py-2 border-b border-border/50">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">₱{item.price.toLocaleString()} each</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => {
                        if (item.quantity <= 1) removeFromCart(item.product_id);
                        else updateQty(item.product_id, -1);
                      }}>
                        <Minus className="w-3 h-3" />
                      </Button>
                      <span className="text-sm font-medium w-6 text-center">{item.quantity}</span>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateQty(item.product_id, 1)}>
                        <Plus className="w-3 h-3" />
                      </Button>
                    </div>
                    <span className="text-sm font-semibold w-20 text-right">
                      ₱{(item.price * item.quantity).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {cart.length > 0 && (
              <div className="space-y-2 pt-2 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>₱{subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Tax (12%)</span>
                  <span>₱{taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Discount</span>
                  <Input
                    type="number"
                    step="0.01"
                    className="w-24 h-7 text-right text-sm"
                    value={discount || ""}
                    onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                  />
                </div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t">
                  <span>Total</span>
                  <span>₱{total.toFixed(2)}</span>
                </div>
                <Button className="w-full mt-3" size="lg" onClick={() => setShowPayment(true)}>
                  <DollarSign className="w-4 h-4 mr-2" />Charge ₱{total.toFixed(2)}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent>
          <DialogHeader><DialogTitle>Payment</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="text-center py-4">
              <p className="text-sm text-muted-foreground">Total Amount</p>
              <p className="text-3xl font-bold">₱{total.toFixed(2)}</p>
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Amount Paid (Cash)</label>
              <Input
                type="number"
                step="0.01"
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder="0.00"
                className="text-lg h-12"
                autoFocus
              />
            </div>
            {parseFloat(amountPaid || "0") >= total && (
              <div className="text-center p-3 rounded-lg bg-secondary">
                <p className="text-sm text-muted-foreground">Change</p>
                <p className="text-xl font-bold text-success">₱{change.toFixed(2)}</p>
              </div>
            )}
            <Button className="w-full" size="lg" onClick={completeSale} disabled={processing || parseFloat(amountPaid || "0") < total}>
              {processing ? "Processing..." : "Complete Sale"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Return Dialog */}
      <Dialog open={showReturn} onOpenChange={setShowReturn}>
        <DialogContent>
          <DialogHeader><DialogTitle>Process Return</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Transaction Number</label>
              <Input value={returnTxn} onChange={(e) => setReturnTxn(e.target.value)} placeholder="TXN-XXXXXXXX" />
            </div>
            <Button className="w-full" onClick={processReturn} disabled={processing || !returnTxn}>
              {processing ? "Processing..." : "Process Full Return"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
