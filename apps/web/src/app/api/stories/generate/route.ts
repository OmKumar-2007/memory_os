// POST /api/stories/generate
// Body: { storyType: "daily"|"weekly"|"monthly"|"yearly", date: ISO, style?: StoryStyle }
// Returns the generated story.

import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { ok, unauthorized, badRequest } from "@/lib/api";
import { generateStory } from "@/lib/pipeline/extraction";
import type { StoryStyle, StoryType } from "@/lib/types";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const body = await req.json().catch(() => ({}));
  const storyType = body.storyType as StoryType | undefined;
  const dateStr = body.date as string | undefined;
  const style = body.style as StoryStyle | undefined;

  if (!storyType) return badRequest("storyType is required");
  if (!["daily", "weekly", "monthly", "yearly"].includes(storyType)) {
    return badRequest("storyType must be daily | weekly | monthly | yearly");
  }

  const date = dateStr ? new Date(dateStr) : new Date();
  let start: Date;
  let end: Date;

  switch (storyType) {
    case "daily":
      start = new Date(date);
      start.setHours(0, 0, 0, 0);
      end = new Date(date);
      end.setHours(23, 59, 59, 999);
      break;
    case "weekly":
      // Week starts Monday.
      start = new Date(date);
      const day = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      end = new Date(start);
      end.setDate(end.getDate() + 6);
      end.setHours(23, 59, 59, 999);
      break;
    case "monthly":
      start = new Date(date.getFullYear(), date.getMonth(), 1);
      end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999);
      break;
    case "yearly":
      start = new Date(date.getFullYear(), 0, 1);
      end = new Date(date.getFullYear(), 11, 31, 23, 59, 59, 999);
      break;
  }

  const { id, content } = await generateStory({
    userId: user.id,
    storyType,
    periodStart: start,
    periodEnd: end,
    style,
  });

  return ok({ id, content, period: { start: start.toISOString(), end: end.toISOString() } });
}
