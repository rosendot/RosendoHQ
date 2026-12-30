import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { InventoryItemInsert } from "@/types/inventory.types";

// GET all inventory items
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search");
  const category = searchParams.get("category");
  const location = searchParams.get("location");

  let query = db.from("inventory_item").select("*").order("updated_at", { ascending: false });

  if (search) {
    query = query.search(["name", "notes"], search);
  }

  if (category && category !== "all") {
    query = query.eq("category", category);
  }

  if (location && location !== "all") {
    query = query.eq("location", location);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Database fetch error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

// POST - Create new inventory item
export async function POST(request: Request) {
  try {
    const body: InventoryItemInsert = await request.json();

    if (!body.name?.trim()) {
      return NextResponse.json({ error: "Name is required" }, { status: 400 });
    }

    const insertData: InventoryItemInsert = {
      name: body.name.trim(),
      quantity: body.quantity ?? 1,
      unit: body.unit || null,
      location: body.location || null,
      category: body.category || null,
      purchase_price_cents: body.purchase_price_cents ?? null,
      acquired_at: body.acquired_at || null,
      notes: body.notes?.trim() || null,
    };

    const { data, error } = await db.from("inventory_item").insert([insertData]).select().single();

    if (error) {
      console.error("Database insert error:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    console.error("API error:", error);
    return NextResponse.json({ error: "Failed to create inventory item" }, { status: 500 });
  }
}
