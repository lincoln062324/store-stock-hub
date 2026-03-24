import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Package, TrendingUp, AlertTriangle, DollarSign } from "lucide-react";

export default function DashboardPage() {
  const { data: products } = useQuery({
    queryKey: ["products-count"],
    queryFn: async () => {
      const { count } = await supabase.from("products").select("*", { count: "exact", head: true });
      return count ?? 0;
    },
  });

  const { data: lowStockCount } = useQuery({
    queryKey: ["low-stock-count"],
    queryFn: async () => {
      const { data } = await supabase.from("stock").select("available, product_id, products!inner(reorder_level)");
      return data?.filter((s: any) => s.available <= s.products.reorder_level).length ?? 0;
    },
  });

  const { data: todaySales } = useQuery({
    queryKey: ["today-sales"],
    queryFn: async () => {
      const today = new Date().toISOString().split("T")[0];
      const { data } = await supabase
        .from("sales_transactions")
        .select("total")
        .gte("created_at", today);
      return data?.reduce((sum, t) => sum + Number(t.total), 0) ?? 0;
    },
  });

  const { data: pendingOrders } = useQuery({
    queryKey: ["pending-orders"],
    queryFn: async () => {
      const { count } = await supabase
        .from("purchase_orders")
        .select("*", { count: "exact", head: true })
        .in("status", ["draft", "sent"]);
      return count ?? 0;
    },
  });

  const stats = [
    { label: "Total Products", value: products ?? 0, icon: Package, color: "text-primary" },
    { label: "Today's Sales", value: `₱${(todaySales ?? 0).toLocaleString()}`, icon: DollarSign, color: "text-success" },
    { label: "Low Stock Items", value: lowStockCount ?? 0, icon: AlertTriangle, color: "text-warning" },
    { label: "Pending Orders", value: pendingOrders ?? 0, icon: TrendingUp, color: "text-primary" },
  ];

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map((stat) => (
          <div key={stat.label} className="stat-card">
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-lg bg-secondary ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
                <p className="text-xl font-semibold">{stat.value}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentSales />
        <RecentAlerts />
      </div>
    </div>
  );
}

function RecentSales() {
  const { data: sales } = useQuery({
    queryKey: ["recent-sales"],
    queryFn: async () => {
      const { data } = await supabase
        .from("sales_transactions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  return (
    <div className="stat-card">
      <h3 className="font-semibold mb-4">Recent Sales</h3>
      {!sales?.length ? (
        <p className="text-sm text-muted-foreground py-4">No sales yet. Start selling from the POS.</p>
      ) : (
        <div className="space-y-3">
          {sales.map((sale) => (
            <div key={sale.id} className="flex items-center justify-between py-2 border-b border-border/50 last:border-0">
              <div>
                <p className="text-sm font-medium">{sale.transaction_number}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(sale.created_at).toLocaleDateString()}
                </p>
              </div>
              <span className="font-semibold text-sm">₱{Number(sale.total).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function RecentAlerts() {
  const { data: alerts } = useQuery({
    queryKey: ["recent-alerts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("stock_alerts")
        .select("*, products(name)")
        .order("created_at", { ascending: false })
        .limit(5);
      return data ?? [];
    },
  });

  return (
    <div className="stat-card">
      <h3 className="font-semibold mb-4">Stock Alerts</h3>
      {!alerts?.length ? (
        <p className="text-sm text-muted-foreground py-4">No alerts. All stock levels are healthy.</p>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex items-center gap-3 py-2 border-b border-border/50 last:border-0">
              <AlertTriangle className={`w-4 h-4 shrink-0 ${alert.alert_type === 'out_of_stock' ? 'text-destructive' : 'text-warning'}`} />
              <div>
                <p className="text-sm font-medium">{(alert as any).products?.name}</p>
                <p className="text-xs text-muted-foreground">{alert.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
