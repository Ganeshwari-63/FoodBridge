from functools import lru_cache
from supabase import create_client, Client
from .config import SUPABASE_URL, SUPABASE_SERVICE_KEY


@lru_cache
def get_sb() -> Client:
    """One shared Supabase client (service role: bypasses RLS, so keep it server-side)."""
    if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
        raise RuntimeError("Set SUPABASE_URL and SUPABASE_SERVICE_KEY in backend/.env")
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
