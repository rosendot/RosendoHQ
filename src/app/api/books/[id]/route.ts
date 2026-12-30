// src/app/api/books/[id]/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { BookUpdate } from '@/types/reading.types';

// GET single book
export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    const { data, error } = await db
        .from('book')
        .select('*')
        .eq('id', id)
        .single();

    if (error) {
        return NextResponse.json(
            { error: error.message },
            { status: 404 }
        );
    }

    return NextResponse.json(data);
}

// PATCH - Update book
export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const body: BookUpdate = await request.json();

    const updateData: BookUpdate = {
        ...body,
        updated_at: new Date().toISOString(),
    };

    // Remove undefined values
    Object.keys(updateData).forEach(key => {
        if (updateData[key as keyof BookUpdate] === undefined) {
            delete updateData[key as keyof BookUpdate];
        }
    });

    const { data, error } = await db
        .from('book')
        .update(updateData)
        .eq('id', id)
        .select()
        .single();

    if (error) {
        console.error('Database update error:', error);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }

    return NextResponse.json(data);
}

// DELETE book
export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;

    const { error } = await db
        .from('book')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Database delete error:', error);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }

    return NextResponse.json({ success: true });
}