"use client";

import { useEffect, useState } from "react";
import { useMemoryOs } from "@/lib/store";
import { Dashboard } from "@/components/memoryos/Dashboard";
import { Timeline } from "@/components/memoryos/Timeline";
import { Memories } from "@/components/memoryos/Memories";
import { Stories } from "@/components/memoryos/Stories";
import { Ask } from "@/components/memoryos/Ask";
import { People } from "@/components/memoryos/People";
import { Projects } from "@/components/memoryos/Projects";
import { Settings } from "@/components/memoryos/Settings";
import { Audit } from "@/components/memoryos/Audit";
import { Sidebar } from "@/components/memoryos/Sidebar";
import { Onboarding } from "@/components/memoryos/Onboarding";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

export default function Home() {
  const { user, setUser, activeTab } = useMemoryOs();
  const [bootstrapping, setBootstrapping] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        // Try to fetch /me first — if user is already logged in, no need to bootstrap.
        const meRes = await fetch("/api/auth/me");
        if (meRes.ok) {
          const j = await meRes.json();
          if (j?.data?.user) {
            if (!cancelled) {
              setUser(j.data.user);
              setBootstrapping(false);
            }
            return;
          }
        }
        // Otherwise auto-bootstrap with seed data so the demo is immediately explorable.
        const bootRes = await fetch("/api/bootstrap", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seed: true }),
        });
        if (!bootRes.ok) throw new Error(`Bootstrap failed (${bootRes.status})`);
        const boot = await bootRes.json();
        if (!cancelled) {
          setUser(boot?.data?.user ?? null);
          setBootstrapping(false);
        }
      } catch (err) {
        if (!cancelled) {
          setBootError(err instanceof Error ? err.message : String(err));
          setBootstrapping(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setUser]);

  if (bootstrapping) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-background via-background to-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground text-sm">Initializing MemoryOS…</p>
        <p className="text-muted-foreground/60 text-xs mt-1">Setting up your personal memory system</p>
      </div>
    );
  }

  if (bootError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6">
        <p className="text-destructive text-sm">Failed to start MemoryOS: {bootError}</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  if (!user) {
    return <Onboarding />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-background via-background to-muted/20">
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 min-w-0 overflow-x-hidden">
          {activeTab === "dashboard" && <Dashboard />}
          {activeTab === "timeline" && <Timeline />}
          {activeTab === "memories" && <Memories />}
          {activeTab === "stories" && <Stories />}
          {activeTab === "ask" && <Ask />}
          {activeTab === "people" && <People />}
          {activeTab === "projects" && <Projects />}
          {activeTab === "settings" && <Settings />}
          {activeTab === "audit" && <Audit />}
        </main>
      </div>
      <footer className="mt-auto border-t bg-background/60 backdrop-blur px-4 py-3 text-xs text-muted-foreground flex items-center justify-between">
        <span>
          MemoryOS — personal episodic memory system. Evidence-first, privacy by default.
        </span>
        <span className="hidden sm:inline">
          Demo user: {user.email} · Timezone: {user.timezone}
        </span>
      </footer>
    </div>
  );
}
