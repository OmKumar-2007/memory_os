"use client";

import { useEffect, useState, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/use-api";
import { Loader2, Users, Search } from "lucide-react";

interface PersonItem {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
  firstMetAt: string | null;
  eventCount: number;
  entityId: string;
}

export function People() {
  const [people, setPeople] = useState<PersonItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch<{ people: PersonItem[] }>("/api/people");
      setPeople(d?.people ?? []);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = people.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">People</h1>
        <p className="text-muted-foreground text-sm">People mentioned in your memories and events.</p>
      </div>

      <Input
        placeholder="Search people…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-sm"
      />

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Users className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-muted-foreground">No people recorded yet.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((p) => (
            <Card key={p.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-gradient-to-br from-primary/60 to-primary/30 flex items-center justify-center text-primary-foreground font-semibold">
                    {p.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{p.name}</div>
                    {p.firstMetAt && (
                      <div className="text-[11px] text-muted-foreground">
                        First met {new Date(p.firstMetAt).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  {p.eventCount > 0 && (
                    <Badge variant="secondary" className="text-[10px]">{p.eventCount}</Badge>
                  )}
                </div>
                {(p.email || p.phone || p.notes) && (
                  <div className="text-xs text-muted-foreground space-y-0.5 pt-1 border-t">
                    {p.email && <div className="truncate">{p.email}</div>}
                    {p.phone && <div>{p.phone}</div>}
                    {p.notes && <div className="line-clamp-2 italic">{p.notes}</div>}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
