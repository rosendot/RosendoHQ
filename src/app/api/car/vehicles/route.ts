// src/app/api/car/vehicles/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { VehicleInsert } from '@/types/car.types';

export async function GET() {
    const { data, error } = await db
        .from('vehicle')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
}

export async function POST(request: Request) {
    const body: VehicleInsert = await request.json();

    const { data, error } = await db
        .from('vehicle')
        .insert([body])
        .select()
        .single();

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
}