"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/use-api";
import { Loader2, Shield } from "lucide-react";
import { formatDateTime } from "@/lib/format";

interface AuditItem {
  id: string;
  action: string;
  resourceType: string | null;
  resourceId: string | null;
  metadata: string;
  createdAt: string;
}

const ACTION_COLORS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  create: "default",
  update: "secondary",
  delete: "destructive",
  enable_source: "default",
  disable_source: "secondary",
  pause: "secondary",
  resume: "default",
  delete_today: "destructive",
  delete_account: "destructive",
  export: "outline",
};

export function Audit() {
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ auditLogs: AuditItem[] }>("/api/audit?limit=100");
      setLogs(d?.auditLogs ?? []);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <Shield className="h-6 w-6 text-primary" />
            Audit Log
          </h1>
          <p className="text-muted-foreground text-sm">Every change to your memories is recorded here.</p>
        </div>
        <Button variant="outline" onClick={load}>Refresh</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : logs.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No audit entries yet.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="divide-y">
              {logs.map((l) => (
                <div key={l.id} className="p-3 flex items-start gap-3">
                  <Badge variant={ACTION_COLORS[l.action] ?? "outline"} className="text-[10px] mt-0.5">
                    {l.action}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm">
                      {l.resourceType && <span className="font-medium">{l.resourceType}</span>}
                      {l.resourceId && <span className="text-muted-foreground ml-1 font-mono text-xs">#{l.resourceId.slice(-8)}</span>}
                    </div>
                    {l.metadata && l.metadata !== "{}" && (
                      <pre className="text-[10px] text-muted-foreground font-mono mt-1 overflow-x-auto">
                        {(() => {
                          try {
                            return JSON.stringify(JSON.parse(l.metadata), null, 2);
                          } catch {
                            return l.metadata;
                          }
                        })()}
                      </pre>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground shrink-0">
                    {formatDateTime(l.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
