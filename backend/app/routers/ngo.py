from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..services.helpers import fetch_map, PUBLIC_PROFILE
from ..services.notifications import notify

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


@router.post("/pickups/{pickup_id}/receive")
def confirm_received(pickup_id: str, user: dict = Depends(require_role("ngo"))):
    """NGO confirms receipt only after the volunteer records arrival/delivery."""
    sb = get_sb()
    rows = (sb.table("pickups").select("*").eq("id", pickup_id)
            .eq("ngo_id", user["id"]).limit(1).execute().data)
    if not rows:
        raise HTTPException(404, "Pickup not found")
    pickup = rows[0]
    if pickup["status"] != "delivered":
        raise HTTPException(400, "The volunteer must mark the food delivered before you confirm receipt")
    now = datetime.now(timezone.utc).isoformat()
    updated = sb.table("pickups").update({"status": "received", "received_at": now}).eq("id", pickup_id).eq("status", "delivered").execute().data
    if not updated:
        raise HTTPException(409, "Pickup status changed. Refresh and try again")
    donation = sb.table("donations").update({"status": "received"}).eq("id", pickup["donation_id"]).execute().data[0]
    notify(user["id"], "Receipt confirmed", f"You confirmed receipt of '{donation['title']}'.")
    notify(donation["donor_id"], "Food received", f"The NGO confirmed receipt of '{donation['title']}'.")
    if pickup.get("volunteer_id"):
        notify(pickup["volunteer_id"], "Delivery confirmed", f"The NGO confirmed receipt of '{donation['title']}'.")
    return {"message": "Food receipt confirmed", "received_at": now}
