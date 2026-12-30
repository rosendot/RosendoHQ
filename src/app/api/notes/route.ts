import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { NoteInsert } from "@/types/notes.types";

// GET all notes
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const category = searchParams.get("category");

  let query = db
    .from("note")
    .select("*")
    .order("is_pinned", { ascending: false })
    .order("updated_at", { ascending: false });

  if (search) {
    query = query.search(["title", "content_md"], search);
  }

  if (category && category !== "all") {
    query = query.eq("category", category);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Database fetch error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST - Create new note
export async function POST(request: Request) {
  try {
    const body: NoteInsert = await request.json();

    if (!body.title?.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const insertData: NoteInsert = {
      title: body.title.trim(),
      content_md: body.content_md?.trim() || null,
      tags: body.tags || [],
      category: body.category || "other",
      is_pinned: body.is_pinned || false,
    };

    const { data, error } = await db.from("note").insert([insertData]).select().single();

    if (error) {
      console.error("Database insert error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json({ error: "Failed to create note" }, { status: 500 });
  }
}
