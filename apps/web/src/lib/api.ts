// MemoryOS — API helpers

import { NextResponse } from "next/server";
import type { ApiResponse } from "@/lib/types";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json<ApiResponse<T>>({ ok: true, data }, { status });
}

export function err(error: string, code = "internal_error", status = 500) {
  return NextResponse.json<ApiResponse>({ ok: false, error, code }, { status });
}

export function unauthorized() {
  return err("Unauthorized", "unauthorized", 401);
}

export function badRequest(message: string) {
  return err(message, "bad_request", 400);
}

export function notFound(message = "Not found") {
  return err(message, "not_found", 404);
}
