import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { NutritionTargetInsert } from "@/types/nutrition.types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const active = searchParams.get("active");

  let query = db.from("nutrition_target").select("*").order("start_date", { ascending: false });

  if (active === "true") {
    const today = new Date().toISOString().split("T")[0];
    query = query.lte("start_date", today).gteOrNull("end_date", today);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body: NutritionTargetInsert = await request.json();

  const { data, error } = await db.from("nutrition_target").insert([body]).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
