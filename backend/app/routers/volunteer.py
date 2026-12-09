from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..schemas.models import PickupStatusIn, VolunteerAvailabilityIn
from ..services.helpers import fetch_map, PUBLIC_PROFILE
from ..services.notifications import notify
from ..utils.geo import haversine_km

router = APIRouter(prefix="/volunteer", tags=["Volunteer"])


def approved_volunteer(user: dict = Depends(require_role("volunteer"))) -> dict:
    if not user["is_verified"]:
        raise HTTPException(403, "Your volunteer account is waiting for admin approval")
    return user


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
def open_pickups(user: dict = Depends(approved_volunteer)):
    lat, lng = user["lat"], user["lng"]
    if lat is None or lng is None:
        raise HTTPException(400, "Set your pickup area in your volunteer dashboard to see nearby requests")
    if not user.get("is_available", True):
        return []
    rows = _decorate(get_sb().table("pickups").select("*").eq("status", "open").execute().data)
    for p in rows:
        d = p["donation"]
        p["distance_km"] = haversine_km(lat, lng, d["lat"], d["lng"]) if d else None
    return sorted([p for p in rows if p["distance_km"] is not None and p["distance_km"] <= 15], key=lambda p: p["distance_km"])


@router.patch("/availability")
def set_availability(data: VolunteerAvailabilityIn, user: dict = Depends(approved_volunteer)):
    rows = (get_sb().table("profiles").update({"is_available": data.is_available})
            .eq("id", user["id"]).execute().data)
    return {"is_available": rows[0]["is_available"]}


@router.get("/pickups")
def my_pickups(user: dict = Depends(approved_volunteer)):
    rows = (get_sb().table("pickups").select("*").eq("volunteer_id", user["id"])
            .order("created_at", desc=True).execute().data)
    return _decorate(rows)


@router.post("/pickups/{pickup_id}/claim")
def claim(pickup_id: str, user: dict = Depends(approved_volunteer)):
    if not user.get("is_available", True):
        raise HTTPException(403, "Set yourself available before accepting a pickup")
    if user.get("lat") is None or user.get("lng") is None:
        raise HTTPException(400, "Set your pickup area before accepting a pickup")
    sb = get_sb()
    candidates = sb.table("pickups").select("*").eq("id", pickup_id).eq("status", "open").limit(1).execute().data
    if not candidates:
        raise HTTPException(409, "This pickup was already claimed")
    donation = sb.table("donations").select("lat,lng,pickup_deadline").eq("id", candidates[0]["donation_id"]).limit(1).execute().data[0]
    if haversine_km(user["lat"], user["lng"], donation["lat"], donation["lng"]) > 15:
        raise HTTPException(403, "This pickup is outside your 15 km service area")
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
def update_status(pickup_id: str, data: PickupStatusIn, user: dict = Depends(approved_volunteer)):
    sb = get_sb()
    rows = sb.table("pickups").select("*").eq("id", pickup_id).eq("volunteer_id", user["id"]).execute().data
    if not rows:
        raise HTTPException(404, "Pickup not found")
    p = rows[0]
    flow = {"assigned": "picked_up", "sent": "delivered"}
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
