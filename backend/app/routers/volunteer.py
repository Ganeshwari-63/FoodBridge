from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..schemas.models import PickupStatusIn
from ..services.helpers import fetch_map, PUBLIC_PROFILE
from ..services.notifications import notify
from ..utils.geo import haversine_km

router = APIRouter(prefix="/volunteer", tags=["Volunteer"])


def _decorate(pickups: list) -> list:
    dons = fetch_map("donations", [p["donation_id"] for p in pickups])
    donors = fetch_map("profiles", [d["donor_id"] for d in dons.values()], PUBLIC_PROFILE)
    ngos = fetch_map("profiles", [p["ngo_id"] for p in pickups], PUBLIC_PROFILE)
    for p in pickups:
        d = dons.get(p["donation_id"])
        p["donation"] = d
        p["donor"] = donors.get(d["donor_id"]) if d else None
        p["ngo"] = ngos.get(p["ngo_id"])
    return pickups


@router.get("/open")
def open_pickups(lat: Optional[float] = None, lng: Optional[float] = None,
                 user: dict = Depends(require_role("volunteer"))):
    lat = lat if lat is not None else user["lat"]
    lng = lng if lng is not None else user["lng"]
    rows = _decorate(get_sb().table("pickups").select("*").eq("status", "open").execute().data)
    for p in rows:
        d = p["donation"]
        p["distance_km"] = haversine_km(lat, lng, d["lat"], d["lng"]) if lat is not None and d else None
    return sorted(rows, key=lambda p: (p["distance_km"] is None, p["distance_km"] or 0))


@router.get("/pickups")
def my_pickups(user: dict = Depends(require_role("volunteer"))):
    rows = (get_sb().table("pickups").select("*").eq("volunteer_id", user["id"])
            .order("created_at", desc=True).execute().data)
    return _decorate(rows)


@router.post("/pickups/{pickup_id}/claim")
def claim(pickup_id: str, user: dict = Depends(require_role("volunteer"))):
    sb = get_sb()
    now = datetime.now(timezone.utc).isoformat()
    # The status filter makes this safe if two volunteers click at the same time
    res = (sb.table("pickups").update({"volunteer_id": user["id"], "status": "assigned", "assigned_at": now})
           .eq("id", pickup_id).eq("status", "open").execute().data)
    if not res:
        raise HTTPException(400, "This pickup was already claimed")
    p = res[0]
    d = sb.table("donations").update({"status": "volunteer_assigned"}).eq("id", p["donation_id"]).execute().data[0]
    notify(d["donor_id"], "Volunteer assigned", f"{user['full_name']} will pick up '{d['title']}'.")
    notify(p["ngo_id"], "Volunteer assigned", f"{user['full_name']} will deliver '{d['title']}' to you.")
    return {"message": "Pickup claimed"}


@router.post("/pickups/{pickup_id}/status")
def update_status(pickup_id: str, data: PickupStatusIn, user: dict = Depends(require_role("volunteer"))):
    sb = get_sb()
    rows = sb.table("pickups").select("*").eq("id", pickup_id).eq("volunteer_id", user["id"]).execute().data
    if not rows:
        raise HTTPException(404, "Pickup not found")
    p = rows[0]
    flow = {"assigned": "picked_up", "picked_up": "delivered"}
    if flow.get(p["status"]) != data.status:
        raise HTTPException(400, f"Cannot move from {p['status']} to {data.status}")
    now = datetime.now(timezone.utc).isoformat()
    stamp = "picked_up_at" if data.status == "picked_up" else "delivered_at"
    sb.table("pickups").update({"status": data.status, stamp: now}).eq("id", pickup_id).execute()
    d = sb.table("donations").update({"status": data.status}).eq("id", p["donation_id"]).execute().data[0]
    word = "picked up" if data.status == "picked_up" else "delivered"
    notify(d["donor_id"], f"Food {word}", f"'{d['title']}' has been {word}.")
    notify(p["ngo_id"], f"Food {word}", f"'{d['title']}' has been {word}.")
    return {"message": f"Marked as {word}"}
