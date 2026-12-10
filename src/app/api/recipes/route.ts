import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { recipes } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await db.select().from(recipes).orderBy(desc(recipes.createdAt));
  return NextResponse.json(rows);
}

export async function POST(req: Request) {
  const body = await req.json();
  if (!body?.name || !body?.config) return NextResponse.json({ error: "name et config requis" }, { status: 400 });
  const [row] = await db.insert(recipes).values({ name: String(body.name).slice(0, 120), config: body.config }).returning();
  return NextResponse.json(row);
}
