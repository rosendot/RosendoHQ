// src/app/api/media/route.ts
import { NextResponse } from 'next/server';
import { db } from "@/lib/db";
import type { MediaItemInsert } from '@/types/media.types';

// GET all media items
export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const type = searchParams.get('type');

    let query = db
        .from('media_item')
        .select('*')
        .order('updated_at', { ascending: false });

    if (status && status !== 'all') {
        query = query.eq('status', status);
    }

    if (type && type !== 'all') {
        query = query.eq('type', type);
    }

    const { data, error } = await query;

    if (error) {
        console.error('Database fetch error:', error);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }

    return NextResponse.json(data);
}

// POST - Create new media item
export async function POST(request: Request) {
    try {
        const body: MediaItemInsert = await request.json();

        // Validate required fields
        if (!body.title || !body.type) {
            return NextResponse.json(
                { error: 'Title and type are required' },
                { status: 400 }
            );
        }

        const insertData: MediaItemInsert = {
            title: body.title.trim(),
            type: body.type,
            status: body.status || 'planned',
            total_episodes: body.total_episodes || null,
            current_episode: body.current_episode || 0,
            current_season: body.current_season || null,
            total_seasons: body.total_seasons || null,
            episodes_in_season: body.episodes_in_season || null,
            platform: body.platform?.trim() || null,
            rating: body.rating || null,
            notes: body.notes?.trim() || null,
            started_at: body.started_at || null,
            completed_at: body.completed_at || null,
            overview: body.overview || null,
            poster_url: body.poster_url || null,
            backdrop_url: body.backdrop_url || null,
            tmdb_id: body.tmdb_id ?? null,
            anilist_id: body.anilist_id ?? null,
        };

        const { data, error } = await db
            .from('media_item')
            .insert([insertData])
            .select()
            .single();

        if (error) {
            console.error('Database insert error:', error);
            return NextResponse.json(
                { error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json(data, { status: 201 });
    } catch (error) {
        console.error('API error:', error);
        return NextResponse.json(
            { error: 'Failed to create media item' },
            { status: 500 }
        );
    }
}