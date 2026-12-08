from fastapi import APIRouter, Depends, HTTPException
from ..core.security import get_current_user, require_role
from ..core.supabase_client import get_sb
from ..schemas.models import ReportIn
from ..services.notifications import notify_role

router = APIRouter(tags=["Notifications, Reports, Impact"])


@router.get("/notifications")
def list_notifications(user: dict = Depends(get_current_user)):
    rows = (get_sb().table("notifications").select("*").eq("user_id", user["id"])
            .order("created_at", desc=True).limit(50).execute().data)
    return {"items": rows, "unread": sum(1 for r in rows if not r["is_read"])}


@router.post("/notifications/read-all")
def read_all(user: dict = Depends(get_current_user)):
    get_sb().table("notifications").update({"is_read": True}).eq("user_id", user["id"]).eq("is_read", False).execute()
    return {"message": "ok"}


@router.post("/notifications/{nid}/read")
def read_one(nid: str, user: dict = Depends(get_current_user)):
    get_sb().table("notifications").update({"is_read": True}).eq("id", nid).eq("user_id", user["id"]).execute()
    return {"message": "ok"}


@router.post("/reports", status_code=201)
def create_report(data: ReportIn, user: dict = Depends(require_role("donor", "ngo", "volunteer"))):
    row = {"reporter_id": user["id"], "subject": data.subject, "description": data.description,
           "donation_id": data.donation_id or None}
    get_sb().table("reports").insert(row).execute()
    notify_role("admin", "New issue reported", data.subject, only_verified=False)
    return {"message": "Report submitted"}


@router.get("/impact")
def impact():
    """Public impact numbers for the landing page and dashboards."""
    sb = get_sb()
    delivered = sb.table("donations").select("quantity,unit,servings").eq("status", "delivered").execute().data
    kg = sum(float(d["quantity"]) for d in delivered if d["unit"] == "kg")
    return {
        "donations_delivered": len(delivered),
        "meals_distributed": sum(int(d["servings"]) for d in delivered),
        "kg_rescued": round(kg, 1),
        "donors": sb.table("profiles").select("id", count="exact").eq("role", "donor").execute().count or 0,
        "ngos": sb.table("profiles").select("id", count="exact").eq("role", "ngo").execute().count or 0,
        "volunteers": sb.table("profiles").select("id", count="exact").eq("role", "volunteer").execute().count or 0,
    }
