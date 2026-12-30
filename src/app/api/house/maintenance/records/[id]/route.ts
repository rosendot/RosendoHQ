import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { HomeMaintenanceRecordUpdate } from '@/types/house.types';

export async function GET(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const { data, error } = await db
            .from('home_maintenance_record')
            .select(`
                *,
                home_maintenance_template(id, name, category, priority),
                home_area(id, name),
                home_appliance(id, name),
                home_contractor(id, name, company)
            `)
            .eq('id', id)
            .single();

        if (error) {
            console.error('Database error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json(data);
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json({ error: 'Failed to fetch maintenance record' }, { status: 500 });
    }
}

export async function PATCH(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body: HomeMaintenanceRecordUpdate = await request.json();

        const { data, error } = await db
            .from('home_maintenance_record')
            .update(body)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('Database update error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json(data);
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json({ error: 'Failed to update maintenance record' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const { error } = await db
            .from('home_maintenance_record')
            .delete()
            .eq('id', id);

        if (error) {
            console.error('Database delete error:', error);
            return NextResponse.json({ error: error.message }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json({ error: 'Failed to delete maintenance record' }, { status: 500 });
    }
}
