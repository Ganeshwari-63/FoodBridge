import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from ..core.config import REQUIRE_VERIFICATION
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..schemas.models import DonationIn, RequestIn
from ..services.helpers import fetch_map, PUBLIC_PROFILE
from ..services.notifications import notify, notify_nearby_volunteers
from ..utils.geo import haversine_km

router = APIRouter(prefix="/donations", tags=["Donations"])
OPEN = ("available", "requested")


def _need_verified(user: dict):
    if REQUIRE_VERIFICATION and not user["is_verified"]:
        raise HTTPException(403, "Your account is waiting for admin verification")


def _own_donation(donation_id: str, user: dict) -> dict:
    rows = get_sb().table("donations").select("*").eq("id", donation_id).execute().data
    if not rows:
        raise HTTPException(404, "Donation not found")
    if rows[0]["donor_id"] != user["id"]:
        raise HTTPException(403, "This is not your donation")
    return rows[0]


@router.post("/upload-image")
async def upload_image(file: UploadFile = File(...), user: dict = Depends(require_role("donor"))):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp"):
        raise HTTPException(400, "Only JPG, PNG or WEBP images are allowed")
    content = await file.read()
    if len(content) > 5 * 1024 * 1024:
        raise HTTPException(400, "Image must be under 5 MB")
    ext = file.content_type.split("/")[1]
    path = f"{user['id']}/{uuid.uuid4()}.{ext}"
    sb = get_sb()
    sb.storage.from_("food-images").upload(path, content, {"content-type": file.content_type})
    return {"url": sb.storage.from_("food-images").get_public_url(path)}


@router.post("", status_code=201)
def create_donation(data: DonationIn, user: dict = Depends(require_role("donor"))):
    _need_verified(user)
    deadline = data.pickup_deadline
    if deadline.tzinfo is None:
        deadline = deadline.replace(tzinfo=timezone.utc)
    if deadline <= datetime.now(timezone.utc):
        raise HTTPException(400, "Pickup deadline must be in the future")
    row = data.model_dump(mode="json")
    row["pickup_deadline"] = deadline.isoformat()
    row["donor_id"] = user["id"]
    created = get_sb().table("donations").insert(row).execute().data[0]
    # Location-based alert: tell verified NGOs within 15 km
    ngos = (get_sb().table("profiles").select("id,lat,lng").eq("role", "ngo")
            .eq("is_verified", True).eq("is_active", True).execute().data)
    near = [n["id"] for n in ngos if n["lat"] is not None
            and haversine_km(data.lat, data.lng, n["lat"], n["lng"]) <= 15]
    if near:
        get_sb().table("notifications").insert([
            {"user_id": i, "title": "New food nearby",
             "message": f"{data.title} ({data.quantity:g} {data.unit}) is available near you."} for i in near
        ]).execute()
    return created


@router.get("/mine")
def my_donations(user: dict = Depends(require_role("donor"))):
    rows = (get_sb().table("donations").select("*").eq("donor_id", user["id"])
            .order("created_at", desc=True).execute().data)
    for r in rows:
        r["request_count"] = 0
    if rows:
        reqs = (get_sb().table("donation_requests").select("donation_id")
                .in_("donation_id", [r["id"] for r in rows]).eq("status", "pending").execute().data)
        counts = {}
        for q in reqs:
            counts[q["donation_id"]] = counts.get(q["donation_id"], 0) + 1
        for r in rows:
            r["request_count"] = counts.get(r["id"], 0)
    return rows


@router.get("/nearby")
def nearby(radius_km: float = 10, lat: Optional[float] = None, lng: Optional[float] = None,
           user: dict = Depends(require_role("ngo"))):
    lat = lat if lat is not None else user["lat"]
    lng = lng if lng is not None else user["lng"]
    if lat is None or lng is None:
        raise HTTPException(400, "Set your location first")
    now = datetime.now(timezone.utc).isoformat()
    rows = (get_sb().table("donations").select("*").in_("status", list(OPEN))
            .gt("pickup_deadline", now).execute().data)
    mine = {r["donation_id"] for r in get_sb().table("donation_requests").select("donation_id")
            .eq("ngo_id", user["id"]).execute().data}
    donors = fetch_map("profiles", [r["donor_id"] for r in rows], "id,full_name,org_name,is_verified")
    out = []
    for r in rows:
        d = haversine_km(lat, lng, r["lat"], r["lng"])
        if d <= radius_km:
            r["distance_km"] = d
            r["already_requested"] = r["id"] in mine
            r["donor"] = donors.get(r["donor_id"])
            out.append(r)
    return sorted(out, key=lambda x: x["distance_km"])


@router.post("/{donation_id}/request", status_code=201)
def request_donation(donation_id: str, data: RequestIn, user: dict = Depends(require_role("ngo"))):
    _need_verified(user)
    rows = get_sb().table("donations").select("*").eq("id", donation_id).execute().data
    if not rows:
        raise HTTPException(404, "Donation not found")
    d = rows[0]
    if d["status"] not in OPEN:
        raise HTTPException(400, "This donation is no longer available")
    try:
        get_sb().table("donation_requests").insert(
            {"donation_id": donation_id, "ngo_id": user["id"], "message": data.message}).execute()
    except Exception:
        raise HTTPException(400, "You already requested this donation")
    get_sb().table("donations").update({"status": "requested"}).eq("id", donation_id).execute()
    notify(d["donor_id"], "New request", f"{user['org_name'] or user['full_name']} requested '{d['title']}'.")
    return {"message": "Request sent"}


@router.get("/{donation_id}/requests")
def donation_requests(donation_id: str, user: dict = Depends(require_role("donor"))):
    _own_donation(donation_id, user)
    reqs = get_sb().table("donation_requests").select("*").eq("donation_id", donation_id).execute().data
    ngos = fetch_map("profiles", [r["ngo_id"] for r in reqs], PUBLIC_PROFILE + ",registration_no")
    for r in reqs:
        r["ngo"] = ngos.get(r["ngo_id"])
    return reqs


@router.post("/requests/{request_id}/accept")
def accept_request(request_id: str, user: dict = Depends(require_role("donor"))):
    sb = get_sb()
    rows = sb.table("donation_requests").select("*").eq("id", request_id).execute().data
    if not rows:
        raise HTTPException(404, "Request not found")
    req = rows[0]
    d = _own_donation(req["donation_id"], user)
    if d["status"] not in OPEN or req["status"] != "pending":
        raise HTTPException(400, "This request can no longer be accepted")
    sb.table("donation_requests").update({"status": "accepted"}).eq("id", request_id).execute()
    others = (sb.table("donation_requests").select("id,ngo_id").eq("donation_id", d["id"])
              .eq("status", "pending").execute().data)
    for o in others:
        sb.table("donation_requests").update({"status": "rejected"}).eq("id", o["id"]).execute()
        notify(o["ngo_id"], "Request not selected", f"'{d['title']}' was given to another NGO.")
    sb.table("donations").update({"status": "accepted"}).eq("id", d["id"]).execute()
    sb.table("pickups").insert({"donation_id": d["id"], "ngo_id": req["ngo_id"], "status": "open"}).execute()
    notify(req["ngo_id"], "Request accepted", f"Your request for '{d['title']}' was accepted. A volunteer will be assigned.")
    notify_nearby_volunteers(d["lat"], d["lng"], "Nearby pickup available", d["title"])
    return {"message": "Request accepted"}


@router.post("/{donation_id}/confirm-sent")
def confirm_food_sent(donation_id: str, user: dict = Depends(require_role("donor"))):
    """Donor confirms handoff after the assigned volunteer records collection."""
    sb = get_sb()
    donation = _own_donation(donation_id, user)
    pickup = sb.table("pickups").select("*").eq("donation_id", donation_id).limit(1).execute().data
    if not pickup or pickup[0]["status"] != "picked_up":
        raise HTTPException(400, "The volunteer must mark the food as picked up before you confirm it was sent")
    now = datetime.now(timezone.utc).isoformat()
    updated = sb.table("pickups").update({"status": "sent", "sent_at": now}).eq("id", pickup[0]["id"]).eq("status", "picked_up").execute().data
    if not updated:
        raise HTTPException(409, "Pickup status changed. Refresh and try again")
    sb.table("donations").update({"status": "sent"}).eq("id", donation_id).execute()
    notify(pickup[0]["ngo_id"], "Food sent", f"The donor confirmed '{donation['title']}' has been sent with the volunteer.")
    if pickup[0].get("volunteer_id"):
        notify(pickup[0]["volunteer_id"], "Donor confirmed handoff", f"'{donation['title']}' is confirmed as sent. Continue to the NGO.")
    return {"message": "Food marked as sent"}


@router.post("/requests/{request_id}/reject")
def reject_request(request_id: str, user: dict = Depends(require_role("donor"))):
    sb = get_sb()
    rows = sb.table("donation_requests").select("*").eq("id", request_id).execute().data
    if not rows:
        raise HTTPException(404, "Request not found")
    req = rows[0]
    d = _own_donation(req["donation_id"], user)
    if req["status"] != "pending":
        raise HTTPException(400, "Request already handled")
    sb.table("donation_requests").update({"status": "rejected"}).eq("id", request_id).execute()
    pending = (sb.table("donation_requests").select("id").eq("donation_id", d["id"])
               .eq("status", "pending").execute().data)
    if not pending and d["status"] == "requested":
        sb.table("donations").update({"status": "available"}).eq("id", d["id"]).execute()
    notify(req["ngo_id"], "Request declined", f"Your request for '{d['title']}' was declined.")
    return {"message": "Request rejected"}


@router.post("/{donation_id}/cancel")
def cancel_donation(donation_id: str, user: dict = Depends(require_role("donor"))):
    d = _own_donation(donation_id, user)
    if d["status"] not in OPEN:
        raise HTTPException(400, "Only unclaimed donations can be cancelled")
    get_sb().table("donations").update({"status": "cancelled"}).eq("id", donation_id).execute()
    return {"message": "Donation cancelled"}
