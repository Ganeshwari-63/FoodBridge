from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import require_role
from ..core.supabase_client import get_sb
from ..schemas.models import (
    VerifyIn, ActiveIn, ScrumSprintIn, ScrumSprintUpdate,
    ScrumTaskIn, ScrumTaskUpdate, ScrumEventIn,
)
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
        "pending_verifications": len(get_sb().table("profiles").select("id").in_("role", ["donor", "ngo", "volunteer"])
                                     .eq("is_verified", False).execute().data),
        "donations_total": _count("donations"),
        "donations_active": len(get_sb().table("donations").select("id")
                                .in_("status", ["available", "requested", "accepted", "volunteer_assigned", "picked_up", "sent", "delivered"]).execute().data),
        "donations_delivered": len(get_sb().table("donations").select("id")
                                    .in_("status", ["delivered", "received"]).execute().data),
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
    sb = get_sb()
    target = sb.table("profiles").select("id,role").eq("id", user_id).limit(1).execute().data
    if not target:
        raise HTTPException(404, "User not found")
    changes = {"is_verified": data.is_verified}
    if target[0]["role"] == "volunteer":
        changes["is_available"] = data.is_verified
    rows = sb.table("profiles").update(changes).eq("id", user_id).execute().data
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


@router.get("/scrum/board")
def scrum_board():
    """Return the admin-only product backlog, sprint board and recorded ceremonies."""
    sb = get_sb()
    return {
        "sprints": sb.table("scrum_sprints").select("*").order("start_date", desc=True).execute().data,
        "tasks": sb.table("scrum_tasks").select("*").order("created_at", desc=True).execute().data,
        "events": sb.table("scrum_events").select("*").order("created_at", desc=True).limit(50).execute().data,
    }


@router.post("/scrum/sprints", status_code=201)
def create_scrum_sprint(data: ScrumSprintIn):
    if data.end_date < data.start_date:
        raise HTTPException(400, "Sprint end date must be on or after its start date")
    row = get_sb().table("scrum_sprints").insert(data.model_dump(mode="json")).execute().data
    return row[0]


@router.patch("/scrum/sprints/{sprint_id}")
def update_scrum_sprint(sprint_id: str, data: ScrumSprintUpdate):
    sb = get_sb()
    existing = sb.table("scrum_sprints").select("id").eq("id", sprint_id).limit(1).execute().data
    if not existing:
        raise HTTPException(404, "Sprint not found")
    if data.status == "active":
        active = sb.table("scrum_sprints").select("id").eq("status", "active").execute().data
        if any(sprint["id"] != sprint_id for sprint in active):
            raise HTTPException(409, "Complete or pause the active sprint before starting another")
    rows = sb.table("scrum_sprints").update(data.model_dump()).eq("id", sprint_id).execute().data
    return rows[0]


@router.post("/scrum/tasks", status_code=201)
def create_scrum_task(data: ScrumTaskIn, admin: dict = Depends(require_role("admin"))):
    sb = get_sb()
    values = data.model_dump()
    if values.get("sprint_id"):
        sprint = sb.table("scrum_sprints").select("id").eq("id", values["sprint_id"]).limit(1).execute().data
        if not sprint:
            raise HTTPException(404, "Sprint not found")
    values.update({"created_by": admin["id"], "status": "todo" if values.get("sprint_id") else "backlog"})
    rows = sb.table("scrum_tasks").insert(values).execute().data
    return rows[0]


@router.patch("/scrum/tasks/{task_id}")
def update_scrum_task(task_id: str, data: ScrumTaskUpdate):
    changes = data.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(400, "No task changes supplied")
    sb = get_sb()
    exists = sb.table("scrum_tasks").select("id").eq("id", task_id).limit(1).execute().data
    if not exists:
        raise HTTPException(404, "Task not found")
    if changes.get("sprint_id"):
        sprint = sb.table("scrum_sprints").select("id").eq("id", changes["sprint_id"]).limit(1).execute().data
        if not sprint:
            raise HTTPException(404, "Sprint not found")
        if changes["sprint_id"]:
            current = sb.table("scrum_tasks").select("status").eq("id", task_id).limit(1).execute().data[0]
            if current["status"] == "backlog":
                changes["status"] = "todo"
    elif "sprint_id" in changes:
        changes["status"] = "backlog"
    rows = sb.table("scrum_tasks").update(changes).eq("id", task_id).execute().data
    return rows[0]


@router.post("/scrum/events", status_code=201)
def record_scrum_event(data: ScrumEventIn, admin: dict = Depends(require_role("admin"))):
    sb = get_sb()
    sprint = sb.table("scrum_sprints").select("id").eq("id", data.sprint_id).limit(1).execute().data
    if not sprint:
        raise HTTPException(404, "Sprint not found")
    values = data.model_dump()
    values["created_by"] = admin["id"]
    return sb.table("scrum_events").insert(values).execute().data[0]
