"use client";

import { useState } from "react";
import { useMemoryOs } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Shield, Brain, Mic, Image as ImageIcon, Globe } from "lucide-react";
import { toast } from "sonner";

const SOURCE_INFO = [
  { type: "browser", label: "Browser activity", desc: "URL, domain, page title, visit duration. Never passwords, cookies, or form contents.", icon: Globe },
  { type: "manual", label: "Manual memories", desc: "Quick text notes you create with 'Remember this'.", icon: Brain },
  { type: "voice", label: "Voice memories", desc: "Audio recordings transcribed and turned into events.", icon: Mic },
  { type: "images", label: "Photos", desc: "Images analyzed with vision models for scene and people candidates.", icon: ImageIcon },
];

export function Onboarding() {
  const { setUser, setTab } = useMemoryOs();
  const [email, setEmail] = useState("om@memoryos.local");
  const [name, setName] = useState("Om");
  const [loading, setLoading] = useState(false);
  const [accepted, setAccepted] = useState<Record<string, boolean>>({
    browser: true,
    manual: true,
    voice: true,
    images: true,
  });

  async function start() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, name }),
      });
      const j = await res.json();
      if (!j?.ok) throw new Error(j?.error ?? "Login failed");

      // Configure sources
      for (const [type, enabled] of Object.entries(accepted)) {
        await fetch("/api/sources", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceType: type, enabled }),
        });
      }

      // Seed demo data
      await fetch("/api/seed", { method: "POST" }).catch(() => null);

      setUser(j.data.user);
      setTab("dashboard");
      toast.success("Welcome to MemoryOS");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-background via-background to-muted/30">
      <Card className="w-full max-w-2xl">
        <CardHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-primary-foreground font-bold text-lg">M</div>
            <div>
              <CardTitle className="text-2xl">Welcome to MemoryOS</CardTitle>
              <CardDescription>A personal AI life-memory system</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              MemoryOS observes only the sources you authorize. It never collects passwords, cookies,
              authentication tokens, payment information, or form contents. You can pause, disable, or
              delete anything at any time.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="name">Your name</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Shield className="h-4 w-4 text-primary" />
              Authorize your data sources
            </div>
            <div className="space-y-2">
              {SOURCE_INFO.map((s) => {
                const Icon = s.icon;
                return (
                  <label
                    key={s.type}
                    className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors cursor-pointer"
                  >
                    <Checkbox
                      checked={!!accepted[s.type]}
                      onCheckedChange={(v) => setAccepted((p) => ({ ...p, [s.type]: !!v }))}
                      className="mt-0.5"
                    />
                    <Icon className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium">{s.label}</div>
                      <div className="text-xs text-muted-foreground">{s.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={start} disabled={loading} className="flex-1">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Start building my memory
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            By continuing you agree that MemoryOS will only collect data from the sources you explicitly
            authorize above. You can revoke any source at any time from Settings → Privacy.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
