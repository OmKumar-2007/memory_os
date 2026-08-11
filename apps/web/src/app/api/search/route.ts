// POST /api/search — keyword + semantic + temporal search over memories/events

import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { hybridRetrieve, classifyQuery, toCitations } from "@/lib/memory/retrieval";
import { resolveEntity } from "@/lib/memory/consolidation";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await req.json().catch(() => ({}));
  const q = (body.query as string | undefined)?.trim();
  if (!q) return badRequest("query is required");

  const classification = classifyQuery(q);

  const entityIds: string[] = [];
  if (classification.entityNames) {
    for (const name of classification.entityNames) {
      try {
        const { id } = await resolveEntity(user.id, "person", name);
        entityIds.push(id);
      } catch {
        try {
          const { id } = await resolveEntity(user.id, "project", name);
          entityIds.push(id);
        } catch {
          // ignore
        }
      }
    }
  }

  const results = await hybridRetrieve({
    userId: user.id,
    text: q,
    before: classification.temporal?.before,
    after: classification.temporal?.after,
    sameDay: classification.temporal?.sameDay,
    between: classification.temporal?.between,
    entityIds,
    limit: body.limit ?? 20,
  });

  const citations = await toCitations(results);

  return ok({
    query: q,
    classification,
    results: results.map((r) => ({
      type: r.type,
      id: r.id,
      content: r.content,
      score: Number(r.score.toFixed(3)),
      startTime: r.startTime?.toISOString(),
      metadata: r.metadata,
    })),
    citations,
  });
}
