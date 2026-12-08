from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..schemas.models import VerifyIn, ActiveIn
from ..services.helpers import fetch_map
from ..services.notifications import notify

router = APIRouter(prefix="/admin", tags=["Admin"], dependencies=[Depends(require_role("admin"))])


def _count(table: str, **eq) -> int:
    q = get_sb().table(table).select("id", count="exact")
    for k, v in eq.items():
        q = q.eq(k, v)
    return q.execute().count or 0


@router.get("/stats")
def stats():
    return {
        "donors": _count("profiles", role="donor"),
        "ngos": _count("profiles", role="ngo"),
        "volunteers": _count("profiles", role="volunteer"),
        "pending_verifications": len(get_sb().table("profiles").select("id").in_("role", ["donor", "ngo"])
                                     .eq("is_verified", False).execute().data),
        "donations_total": _count("donations"),
        "donations_active": len(get_sb().table("donations").select("id")
                                .in_("status", ["available", "requested", "accepted", "volunteer_assigned", "picked_up"]).execute().data),
        "donations_delivered": _count("donations", status="delivered"),
        "donations_expired": _count("donations", status="expired"),
        "open_reports": _count("reports", status="open"),
    }


@router.get("/users")
def users(role: Optional[str] = None):
    q = get_sb().table("profiles").select("*").order("created_at", desc=True)
    if role:
        q = q.eq("role", role)
    return q.execute().data


@router.patch("/users/{user_id}/verify")
def verify(user_id: str, data: VerifyIn):
    rows = get_sb().table("profiles").update({"is_verified": data.is_verified}).eq("id", user_id).execute().data
    if not rows:
        raise HTTPException(404, "User not found")
    notify(user_id, "Verification update",
           "Your account has been verified. You can start using FoodBridge." if data.is_verified
           else "Your verification was removed by an admin.")
    return rows[0]


@router.patch("/users/{user_id}/active")
def set_active(user_id: str, data: ActiveIn, admin: dict = Depends(require_role("admin"))):
    if user_id == admin["id"]:
        raise HTTPException(400, "You cannot deactivate yourself")
    rows = get_sb().table("profiles").update({"is_active": data.is_active}).eq("id", user_id).execute().data
    if not rows:
        raise HTTPException(404, "User not found")
    return rows[0]


@router.get("/donations")
def donations(status: Optional[str] = None):
    q = get_sb().table("donations").select("*").order("created_at", desc=True).limit(200)
    if status:
        q = q.eq("status", status)
    rows = q.execute().data
    donors = fetch_map("profiles", [r["donor_id"] for r in rows], "id,full_name,org_name")
    for r in rows:
        r["donor"] = donors.get(r["donor_id"])
    return rows


@router.post("/donations/{donation_id}/cancel")
def cancel(donation_id: str):
    rows = get_sb().table("donations").update({"status": "cancelled"}).eq("id", donation_id).execute().data
    if not rows:
        raise HTTPException(404, "Donation not found")
    notify(rows[0]["donor_id"], "Donation cancelled", f"An admin cancelled '{rows[0]['title']}'.")
    return rows[0]


@router.get("/reports")
def reports():
    rows = get_sb().table("reports").select("*").order("created_at", desc=True).execute().data
    people = fetch_map("profiles", [r["reporter_id"] for r in rows], "id,full_name,role,email")
    for r in rows:
        r["reporter"] = people.get(r["reporter_id"])
    return rows


@router.post("/reports/{report_id}/resolve")
def resolve(report_id: str):
    rows = get_sb().table("reports").update({"status": "resolved"}).eq("id", report_id).execute().data
    if not rows:
        raise HTTPException(404, "Report not found")
    notify(rows[0]["reporter_id"], "Report resolved", f"Your report '{rows[0]['subject']}' was resolved.")
    return rows[0]
