"use client";

import { useState, useCallback } from "react";
import { useMemoryOs } from "@/lib/store";
import { toast } from "sonner";

interface UseApiResult<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  run: (init?: RequestInit) => Promise<T | null>;
}

export function useApi<T>(path: string, method = "GET"): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (init?: RequestInit) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(path, {
          method,
          headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
          ...init,
        });
        const json = await res.json();
        if (!json?.ok) {
          const msg = json?.error ?? `Request failed (${res.status})`;
          setError(msg);
          toast.error(msg);
          return null;
        }
        setData(json.data as T);
        return json.data as T;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        toast.error(msg);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [path, method],
  );

  return { data, loading, error, run };
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<T | null> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  const json = await res.json();
  if (!json?.ok) {
    throw new Error(json?.error ?? `Request failed (${res.status})`);
  }
  return json.data as T;
}
