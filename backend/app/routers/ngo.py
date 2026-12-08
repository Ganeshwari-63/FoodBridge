from fastapi import APIRouter, Depends
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..services.helpers import fetch_map, PUBLIC_PROFILE

router = APIRouter(prefix="/ngo", tags=["NGO"])


@router.get("/requests")
def my_requests(user: dict = Depends(require_role("ngo"))):
    reqs = (get_sb().table("donation_requests").select("*").eq("ngo_id", user["id"])
            .order("created_at", desc=True).execute().data)
    dons = fetch_map("donations", [r["donation_id"] for r in reqs])
    for r in reqs:
        r["donation"] = dons.get(r["donation_id"])
    return reqs


@router.get("/pickups")
def my_pickups(user: dict = Depends(require_role("ngo"))):
    """All pickups for this NGO. Frontend shows delivered ones as 'history'."""
    rows = (get_sb().table("pickups").select("*").eq("ngo_id", user["id"])
            .order("created_at", desc=True).execute().data)
    dons = fetch_map("donations", [p["donation_id"] for p in rows])
    vols = fetch_map("profiles", [p["volunteer_id"] for p in rows], PUBLIC_PROFILE)
    for p in rows:
        p["donation"] = dons.get(p["donation_id"])
        p["volunteer"] = vols.get(p["volunteer_id"])
    return rows
