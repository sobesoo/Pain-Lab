import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { journal } from "@/db/schema";

export const dynamic = "force-dynamic";

const clampStar = (n: unknown) => Math.min(5, Math.max(1, Number(n) || 3));

export async function GET() {
  const rows = await db.select().from(journal).orderBy(desc(journal.bakedAt));
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const b = await req.json();
  if (!b?.title) return NextResponse.json({ error: "title requis" }, { status: 400 });
  const [row] = await db
    .insert(journal)
    .values({
      title: String(b.title).slice(0, 120),
      summary: String(b.summary ?? "").slice(0, 600),
      config: b.config ?? null,
      bakedAt: b.bakedAt ? new Date(b.bakedAt) : new Date(),
      rating: clampStar(b.rating),
      crust: clampStar(b.crust),
      crumb: clampStar(b.crumb),
      notes: String(b.notes ?? "").slice(0, 4000),
      adjustments: String(b.adjustments ?? "").slice(0, 4000),
      photo: typeof b.photo === "string" && b.photo.startsWith("data:image/") ? b.photo : null,
    })
    .returning();
  return NextResponse.json(row);
}
