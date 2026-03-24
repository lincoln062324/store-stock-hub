import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, Check, AlertTriangle } from "lucide-react";

export default function AlertsPage() {
  const queryClient = useQueryClient();

  const { data: alerts, isLoading } = useQuery({
    queryKey: ["all-alerts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("stock_alerts")
        .select("*, products(name, sku)")
        .order("created_at", { ascending: false });
      return data ?? [];
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("stock_alerts").update({ is_read: true }).eq("id", id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["all-alerts"] }),
  });

  const unread = alerts?.filter((a) => !a.is_read).length ?? 0;

  return (
    <div className="page-container animate-fade-in">
      <div className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Bell className="w-6 h-6" /> Stock Alerts
          {unread > 0 && <Badge variant="destructive">{unread} new</Badge>}
        </h1>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Loading...</p>
      ) : !alerts?.length ? (
        <div className="stat-card text-center py-12">
          <Bell className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="text-muted-foreground">No alerts. Stock levels are healthy.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <div
              key={alert.id}
              className={`stat-card flex items-center gap-4 ${!alert.is_read ? "border-l-4 border-l-warning" : "opacity-70"}`}
            >
              <AlertTriangle className={`w-5 h-5 shrink-0 ${
                alert.alert_type === "out_of_stock" ? "text-destructive" : "text-warning"
              }`} />
              <div className="flex-1">
                <p className="font-medium text-sm">{(alert as any).products?.name}</p>
                <p className="text-sm text-muted-foreground">{alert.message}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {new Date(alert.created_at).toLocaleString()}
                </p>
              </div>
              <Badge variant={alert.alert_type === "out_of_stock" ? "destructive" : "secondary"}>
                {alert.alert_type.replace(/_/g, " ")}
              </Badge>
              {!alert.is_read && (
                <Button variant="ghost" size="sm" onClick={() => markReadMutation.mutate(alert.id)}>
                  <Check className="w-4 h-4 mr-1" />Read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
