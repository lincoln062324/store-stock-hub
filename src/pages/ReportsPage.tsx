import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BarChart3, TrendingUp, TrendingDown, DollarSign } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";

const CHART_COLORS = ["hsl(199, 89%, 38%)", "hsl(142, 71%, 35%)", "hsl(35, 92%, 50%)", "hsl(0, 72%, 51%)", "hsl(262, 60%, 50%)"];

export default function ReportsPage() {
  const { data: inventoryValue } = useQuery({
    queryKey: ["inventory-value"],
    queryFn: async () => {
      const { data } = await supabase.from("products").select("cost_price, selling_price, stock(available)");
      let costValue = 0;
      let retailValue = 0;
      data?.forEach((p: any) => {
        const qty = p.stock?.[0]?.available ?? 0;
        costValue += qty * Number(p.cost_price);
        retailValue += qty * Number(p.selling_price);
      });
      return { costValue, retailValue };
    },
  });

  const { data: salesByDay } = useQuery({
    queryKey: ["sales-by-day"],
    queryFn: async () => {
      const { data } = await supabase
        .from("sales_transactions")
        .select("total, created_at")
        .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
        .order("created_at");
      const byDay: Record<string, number> = {};
      data?.forEach((t) => {
        const day = new Date(t.created_at).toLocaleDateString("en", { weekday: "short" });
        byDay[day] = (byDay[day] ?? 0) + Number(t.total);
      });
      return Object.entries(byDay).map(([day, total]) => ({ day, total }));
    },
  });

  const { data: topProducts } = useQuery({
    queryKey: ["top-products"],
    queryFn: async () => {
      const { data } = await supabase.from("sale_items").select("product_name, quantity");
      const byProduct: Record<string, number> = {};
      data?.forEach((i) => {
        byProduct[i.product_name] = (byProduct[i.product_name] ?? 0) + i.quantity;
      });
      return Object.entries(byProduct)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, value]) => ({ name, value }));
    },
  });

  const { data: stockMovement } = useQuery({
    queryKey: ["stock-movement"],
    queryFn: async () => {
      const { data } = await supabase
        .from("stock_adjustments")
        .select("*, products(name)")
        .order("created_at", { ascending: false })
        .limit(10);
      return data ?? [];
    },
  });

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <BarChart3 className="w-6 h-6" /> Reports & Analytics
        </h1>
      </div>

      {/* Inventory Valuation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-secondary text-primary">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Inventory (Cost)</p>
              <p className="text-xl font-semibold">₱{(inventoryValue?.costValue ?? 0).toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-secondary text-success">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Inventory (Retail)</p>
              <p className="text-xl font-semibold">₱{(inventoryValue?.retailValue ?? 0).toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Sales Chart */}
        <div className="stat-card">
          <h3 className="font-semibold mb-4">Sales (Last 7 Days)</h3>
          {!salesByDay?.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No sales data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={salesByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => [`₱${v.toLocaleString()}`, "Sales"]} />
                <Bar dataKey="total" fill="hsl(199, 89%, 38%)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Top Products */}
        <div className="stat-card">
          <h3 className="font-semibold mb-4">Top Selling Products</h3>
          {!topProducts?.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">No sales data yet</p>
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={topProducts} cx="50%" cy="50%" outerRadius={90} dataKey="value" label={({ name, value }) => `${name} (${value})`}>
                  {topProducts.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Stock Movement History */}
      <div className="stat-card">
        <h3 className="font-semibold mb-4">Stock Movement History</h3>
        {!stockMovement?.length ? (
          <p className="text-sm text-muted-foreground py-4">No stock adjustments recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {stockMovement.map((adj) => (
              <div key={adj.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
                {adj.adjustment_type === "add" ? (
                  <TrendingUp className="w-4 h-4 text-success shrink-0" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-destructive shrink-0" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-medium">{(adj as any).products?.name}</p>
                  <p className="text-xs text-muted-foreground">{adj.reason}</p>
                </div>
                <span className={`text-sm font-medium ${adj.adjustment_type === "add" ? "text-success" : "text-destructive"}`}>
                  {adj.adjustment_type === "add" ? "+" : "-"}{adj.quantity}
                </span>
                <span className="text-xs text-muted-foreground">{new Date(adj.created_at).toLocaleDateString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
