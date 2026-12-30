// Media types
export type MediaType = "anime" | "show" | "movie";
export type MediaStatus = "planned" | "watching" | "completed" | "on_hold" | "dropped";

// Media Item
export interface MediaItem {
  id: string;
  title: string;
  type: MediaType;
  status: MediaStatus;
  total_episodes: number | null;
  notes: string | null;
  platform: string | null;
  current_episode: number | null;
  rating: number | null; // 1-5
  started_at: string | null;
  completed_at: string | null;
  current_season: number | null;
  total_seasons: number | null;
  episodes_in_season: number | null;
  overview: string | null; // synopsis from TMDB/AniList; distinct from `notes`
  poster_url: string | null; // artwork URL; null falls back to a generated cover
  backdrop_url: string | null; // wide artwork (TMDB backdrop / AniList banner)
  tmdb_id: number | null; // set for movies & shows
  anilist_id: number | null; // set for anime
  created_at: string;
  updated_at: string;
}

// Media Log
export interface MediaLog {
  id: string;
  media_item_id: string;
  log_date: string;
  progress: number;
  note: string | null;
  created_at: string;
}

export type MediaItemInsert = Omit<MediaItem, "id" | "created_at" | "updated_at"> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type MediaItemUpdate = Partial<Omit<MediaItem, "id" | "created_at">>;

export type MediaLogInsert = Omit<MediaLog, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
};
