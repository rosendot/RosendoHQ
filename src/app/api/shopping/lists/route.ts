// src/app/api/shopping/lists/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { ShoppingListInsert } from '@/types/shopping.types';

export async function GET() {
    const { data } = await db
        .from('shopping_list')
        .select('*');

    // data is automatically typed as ShoppingList[]
    return NextResponse.json(data);
}

export async function POST(request: Request) {
    const body: ShoppingListInsert = await request.json();

    const { data } = await db
        .from('shopping_list')
        .insert([body])
        .select()
        .single();

    return NextResponse.json(data);
}