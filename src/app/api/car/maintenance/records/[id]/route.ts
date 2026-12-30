// src/app/api/car/maintenance/records/[id]/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";

export async function DELETE(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
const params = await props.params;
    const { error } = await db
        .from('maintenance_record')
        .delete()
        .eq('id', params.id);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
}
