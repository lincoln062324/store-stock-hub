import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Plus, Eye } from "lucide-react";

export default function PurchasingPage() {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [viewPO, setViewPO] = useState<any>(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ["purchase-orders"],
    queryFn: async () => {
      const { data } = await supabase
        .from("purchase_orders")
        .select("*, suppliers(name)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const statusColors: Record<string, string> = {
    draft: "secondary",
    sent: "default",
    partially_received: "outline",
    received: "default",
    cancelled: "destructive",
  };

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Purchase Orders</h1>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" />New Purchase Order</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Purchase Order</DialogTitle>
            </DialogHeader>
            <PurchaseOrderForm onSaved={() => { setDialogOpen(false); queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }); }} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="data-table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>PO Number</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Expected</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="w-[60px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : !orders?.length ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No purchase orders.</TableCell></TableRow>
            ) : (
              orders.map((po) => (
                <TableRow key={po.id}>
                  <TableCell className="font-medium">{po.po_number}</TableCell>
                  <TableCell>{(po.suppliers as any)?.name}</TableCell>
                  <TableCell>
                    <Badge variant={statusColors[po.status] as any ?? "secondary"}>
                      {po.status.replace(/_/g, " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">₱{Number(po.total_amount).toLocaleString()}</TableCell>
                  <TableCell className="text-sm">{po.expected_date ?? "—"}</TableCell>
                  <TableCell className="text-sm">{new Date(po.created_at).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" onClick={() => setViewPO(po)}>
                      <Eye className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {viewPO && (
        <Dialog open={!!viewPO} onOpenChange={() => setViewPO(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>PO: {viewPO.po_number}</DialogTitle>
            </DialogHeader>
            <PODetails po={viewPO} onUpdate={() => { setViewPO(null); queryClient.invalidateQueries({ queryKey: ["purchase-orders"] }); }} />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function PurchaseOrderForm({ onSaved }: { onSaved: () => void }) {
  const { data: suppliers } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data } = await supabase.from("suppliers").select("*").eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const { data: products } = useQuery({
    queryKey: ["products-list"],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("*").eq("is_active", true).order("name");
      return data ?? [];
    },
  });

  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<{ product_id: string; quantity: number; unit_price: number }[]>([]);
  const [saving, setSaving] = useState(false);

  const addItem = () => setItems([...items, { product_id: "", quantity: 1, unit_price: 0 }]);
  const removeItem = (i: number) => setItems(items.filter((_, idx) => idx !== i));
  const updateItem = (i: number, key: string, value: any) =>
    setItems(items.map((item, idx) => idx === i ? { ...item, [key]: value } : item));

  const total = items.reduce((sum, i) => sum + i.quantity * i.unit_price, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId || !items.length) { toast.error("Select a supplier and add items"); return; }
    setSaving(true);
    try {
      const poNumber = `PO-${Date.now().toString().slice(-8)}`;
      const { data: po, error } = await supabase.from("purchase_orders").insert({
        po_number: poNumber,
        supplier_id: supplierId,
        total_amount: total,
        expected_date: expectedDate || null,
        notes: notes || null,
      }).select().single();
      if (error) throw error;

      const poItems = items.map((i) => ({
        po_id: po.id,
        product_id: i.product_id,
        quantity: i.quantity,
        unit_price: i.unit_price,
      }));
      const { error: itemsError } = await supabase.from("purchase_order_items").insert(poItems);
      if (itemsError) throw itemsError;

      toast.success(`Purchase order ${poNumber} created`);
      onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Supplier *</label>
          <Select value={supplierId} onValueChange={setSupplierId}>
            <SelectTrigger><SelectValue placeholder="Select supplier" /></SelectTrigger>
            <SelectContent>
              {suppliers?.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Expected Date</label>
          <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-sm font-medium">Items</label>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="w-3 h-3 mr-1" />Add Item
          </Button>
        </div>
        {items.map((item, i) => (
          <div key={i} className="flex gap-2 mb-2 items-end">
            <div className="flex-1">
              <Select value={item.product_id} onValueChange={(v) => {
                const prod = products?.find(p => p.id === v);
                updateItem(i, "product_id", v);
                if (prod) updateItem(i, "unit_price", prod.cost_price);
              }}>
                <SelectTrigger><SelectValue placeholder="Product" /></SelectTrigger>
                <SelectContent>
                  {products?.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Input type="number" className="w-20" value={item.quantity} onChange={(e) => updateItem(i, "quantity", parseInt(e.target.value) || 0)} placeholder="Qty" />
            <Input type="number" step="0.01" className="w-28" value={item.unit_price} onChange={(e) => updateItem(i, "unit_price", parseFloat(e.target.value) || 0)} placeholder="Price" />
            <Button type="button" variant="ghost" size="sm" onClick={() => removeItem(i)}>✕</Button>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t">
        <span className="font-semibold">Total: ₱{total.toLocaleString()}</span>
        <Button type="submit" disabled={saving}>{saving ? "Creating..." : "Create PO"}</Button>
      </div>
    </form>
  );
}

function PODetails({ po, onUpdate }: { po: any; onUpdate: () => void }) {
  const { data: items } = useQuery({
    queryKey: ["po-items", po.id],
    queryFn: async () => {
      const { data } = await supabase.from("purchase_order_items").select("*, products(name)").eq("po_id", po.id);
      return data ?? [];
    },
  });

  const receiveMutation = useMutation({
    mutationFn: async () => {
      // Update PO status
      await supabase.from("purchase_orders").update({ status: "received", received_date: new Date().toISOString().split("T")[0] }).eq("id", po.id);
      // Update stock for each item
      for (const item of items ?? []) {
        const { data: stock } = await supabase.from("stock").select("*").eq("product_id", item.product_id).maybeSingle();
        if (stock) {
          await supabase.from("stock").update({ available: stock.available + item.quantity }).eq("id", stock.id);
        } else {
          await supabase.from("stock").insert({ product_id: item.product_id, available: item.quantity });
        }
        await supabase.from("purchase_order_items").update({ received_quantity: item.quantity }).eq("id", item.id);
      }
    },
    onSuccess: () => {
      toast.success("Delivery received and stock updated");
      onUpdate();
    },
  });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div><span className="text-muted-foreground">Status:</span> <Badge className="ml-1">{po.status}</Badge></div>
        <div><span className="text-muted-foreground">Expected:</span> {po.expected_date ?? "—"}</div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead className="text-right">Qty</TableHead>
            <TableHead className="text-right">Unit Price</TableHead>
            <TableHead className="text-right">Received</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items?.map((item) => (
            <TableRow key={item.id}>
              <TableCell>{(item.products as any)?.name}</TableCell>
              <TableCell className="text-right">{item.quantity}</TableCell>
              <TableCell className="text-right">₱{Number(item.unit_price).toLocaleString()}</TableCell>
              <TableCell className="text-right">{item.received_quantity}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {po.status !== "received" && po.status !== "cancelled" && (
        <div className="flex justify-end">
          <Button onClick={() => receiveMutation.mutate()}>Mark as Received</Button>
        </div>
      )}
    </div>
  );
}
