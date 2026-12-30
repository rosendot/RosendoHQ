import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { HomeSupplyItemInsert } from '@/types/house.types';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const category = searchParams.get('category');

        let query = db
            .from('home_supply_item')
            .select('*')
            .order('category', { ascending: true })
            .order('name', { ascending: true });

        if (category) {
            query = query.eq('category', category);
        }

        const { data, error } = await query;

        if (error) {
            console.error('Database error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json(data);
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json({ error: 'Failed to fetch supply items' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const body: HomeSupplyItemInsert = await request.json();

        if (!body.name || !body.name.trim()) {
            return NextResponse.json({ error: 'Supply item name is required' }, { status: 400 });
        }

        const insertData: HomeSupplyItemInsert = {
            name: body.name.trim(),
            unit: body.unit?.trim() || null,
            category: body.category?.trim() || null,
            notes: body.notes?.trim() || null,
        };

        const { data, error } = await db
            .from('home_supply_item')
            .insert([insertData])
            .select()
            .single();

        if (error) {
            console.error('Database insert error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json(data, { status: 201 });
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json({ error: 'Failed to create supply item' }, { status: 500 });
    }
}
