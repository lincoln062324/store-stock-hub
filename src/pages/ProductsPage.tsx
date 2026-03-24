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
import { Plus, Search, Edit, Trash2, Package } from "lucide-react";

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("*").order("name");
      return data ?? [];
    },
  });

  const { data: products, isLoading } = useQuery({
    queryKey: ["products", search],
    queryFn: async () => {
      let q = supabase
        .from("products")
        .select("*, categories(name), stock(available, reserved, damaged)")
        .order("created_at", { ascending: false });
      if (search) q = q.or(`name.ilike.%${search}%,sku.ilike.%${search}%`);
      const { data } = await q;
      return data ?? [];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("products").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success("Product deleted");
    },
  });

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Products</h1>
        <Dialog open={dialogOpen} onOpenChange={(v) => { setDialogOpen(v); if (!v) setEditingProduct(null); }}>
          <DialogTrigger asChild>
            <Button><Plus className="w-4 h-4 mr-2" />Add Product</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingProduct ? "Edit Product" : "New Product"}</DialogTitle>
            </DialogHeader>
            <ProductForm
              product={editingProduct}
              categories={categories ?? []}
              onSaved={() => { setDialogOpen(false); setEditingProduct(null); queryClient.invalidateQueries({ queryKey: ["products"] }); }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex gap-3 mb-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search products..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      <div className="data-table">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Product</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Cost</TableHead>
              <TableHead className="text-right">Price</TableHead>
              <TableHead className="text-right">Stock</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Loading...</TableCell></TableRow>
            ) : !products?.length ? (
              <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">No products found. Add your first product.</TableCell></TableRow>
            ) : (
              products.map((p) => {
                const stock = p.stock?.[0];
                const available = stock?.available ?? 0;
                const stockStatus = available === 0 ? "out" : available <= p.reorder_level ? "low" : "ok";
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{p.sku}</TableCell>
                    <TableCell>{(p.categories as any)?.name ?? "—"}</TableCell>
                    <TableCell className="text-right">₱{Number(p.cost_price).toLocaleString()}</TableCell>
                    <TableCell className="text-right">₱{Number(p.selling_price).toLocaleString()}</TableCell>
                    <TableCell className="text-right">{available}</TableCell>
                    <TableCell>
                      <Badge variant={stockStatus === "out" ? "destructive" : stockStatus === "low" ? "secondary" : "default"}>
                        {stockStatus === "out" ? "Out of Stock" : stockStatus === "low" ? "Low Stock" : "In Stock"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => { setEditingProduct(p); setDialogOpen(true); }}>
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteMutation.mutate(p.id)}>
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function ProductForm({ product, categories, onSaved }: { product: any; categories: any[]; onSaved: () => void }) {
  const [form, setForm] = useState({
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    category_id: product?.category_id ?? "",
    description: product?.description ?? "",
    cost_price: product?.cost_price?.toString() ?? "",
    selling_price: product?.selling_price?.toString() ?? "",
    reorder_level: product?.reorder_level?.toString() ?? "10",
  });
  const [initialStock, setInitialStock] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.sku) { toast.error("Name and SKU are required"); return; }
    setSaving(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        category_id: form.category_id || null,
        description: form.description || null,
        cost_price: parseFloat(form.cost_price) || 0,
        selling_price: parseFloat(form.selling_price) || 0,
        reorder_level: parseInt(form.reorder_level) || 10,
      };

      if (product) {
        const { error } = await supabase.from("products").update(payload).eq("id", product.id);
        if (error) throw error;
        toast.success("Product updated");
      } else {
        const { data, error } = await supabase.from("products").insert(payload).select().single();
        if (error) throw error;
        // Create stock record
        const stockQty = parseInt(initialStock) || 0;
        await supabase.from("stock").insert({ product_id: data.id, available: stockQty });
        toast.success("Product created");
      }
      onSaved();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const update = (key: string, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Name *</label>
          <Input value={form.name} onChange={(e) => update("name", e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">SKU *</label>
          <Input value={form.sku} onChange={(e) => update("sku", e.target.value)} />
        </div>
      </div>
      <div>
        <label className="text-sm font-medium mb-1 block">Category</label>
        <Select value={form.category_id} onValueChange={(v) => update("category_id", v)}>
          <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
          <SelectContent>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Cost Price</label>
          <Input type="number" step="0.01" value={form.cost_price} onChange={(e) => update("cost_price", e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Selling Price</label>
          <Input type="number" step="0.01" value={form.selling_price} onChange={(e) => update("selling_price", e.target.value)} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Reorder Level</label>
          <Input type="number" value={form.reorder_level} onChange={(e) => update("reorder_level", e.target.value)} />
        </div>
      </div>
      {!product && (
        <div>
          <label className="text-sm font-medium mb-1 block">Initial Stock</label>
          <Input type="number" value={initialStock} onChange={(e) => setInitialStock(e.target.value)} placeholder="0" />
        </div>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving..." : product ? "Update" : "Create"}</Button>
      </div>
    </form>
  );
}
