import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { journal } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  await db.delete(journal).where(eq(journal.id, Number(id)));
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const b = await req.json();
  const patch: Partial<typeof journal.$inferInsert> = {};
  if (typeof b.notes === "string") patch.notes = b.notes.slice(0, 4000);
  if (typeof b.adjustments === "string") patch.adjustments = b.adjustments.slice(0, 4000);
  if (b.rating) patch.rating = Math.min(5, Math.max(1, Number(b.rating)));
  if (Object.keys(patch).length === 0) return NextResponse.json({ error: "rien à modifier" }, { status: 400 });
  const [row] = await db.update(journal).set(patch).where(eq(journal.id, Number(id))).returning();
  return NextResponse.json(row);
}
