import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { RecipeInsert } from "@/types/recipes.types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const category = searchParams.get("category");
  const status = searchParams.get("status");

  let query = db.from("recipe").select("*").order("updated_at", { ascending: false });

  if (search) {
    query = query.search(["title", "description"], search);
  }
  if (category) {
    query = query.eq("category", category);
  }
  if (status) {
    query = query.eq("status", status);
  }

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body: RecipeInsert = await request.json();

  if (!body.title?.trim()) {
    return NextResponse.json({ error: "Title is required" }, { status: 400 });
  }

  const { data, error } = await db
    .from("recipe")
    .insert([{ ...body, title: body.title.trim() }])
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
