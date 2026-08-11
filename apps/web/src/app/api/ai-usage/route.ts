import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized } from "@/lib/api";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get("limit") ?? "100", 10);

  const logs = await db.aiUsageLog.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  const totalCost = logs.reduce((s, l) => s + l.costUsd, 0);
  const totalInput = logs.reduce((s, l) => s + l.inputTokens, 0);
  const totalOutput = logs.reduce((s, l) => s + l.outputTokens, 0);
  const byType: Record<string, { count: number; cost: number }> = {};
  for (const l of logs) {
    if (!byType[l.requestType]) byType[l.requestType] = { count: 0, cost: 0 };
    byType[l.requestType].count++;
    byType[l.requestType].cost += l.costUsd;
  }

  return ok({
    totals: {
      requestCount: logs.length,
      totalCostUsd: Number(totalCost.toFixed(6)),
      totalInputTokens: totalInput,
      totalOutputTokens: totalOutput,
    },
    byType,
    recent: logs.slice(0, limit),
  });
}
