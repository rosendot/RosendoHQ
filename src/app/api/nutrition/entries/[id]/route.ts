import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { MealEntryUpdate } from "@/types/nutrition.types";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body: MealEntryUpdate = await request.json();

  const { data, error } = await db.from("meal_entry").update(body).eq("id", id).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const { error } = await db.from("meal_entry").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ success: true });
}
