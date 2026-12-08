from ..core.supabase_client import get_sb


def fetch_map(table: str, ids: list, cols: str = "*") -> dict:
    """Fetch rows by id and return {id: row}. Used to attach related data to lists."""
    ids = list({i for i in ids if i})
    if not ids:
        return {}
    rows = get_sb().table(table).select(cols).in_("id", ids).execute().data
    return {r["id"]: r for r in rows}


PUBLIC_PROFILE = "id,full_name,phone,org_name,address,lat,lng,is_verified"
