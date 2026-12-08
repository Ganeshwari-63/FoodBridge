from ..core.supabase_client import get_sb


def notify(user_id: str, title: str, message: str) -> None:
    get_sb().table("notifications").insert(
        {"user_id": user_id, "title": title, "message": message}
    ).execute()


def notify_role(role: str, title: str, message: str, only_verified: bool = True) -> None:
    q = get_sb().table("profiles").select("id").eq("role", role).eq("is_active", True)
    if only_verified:
        q = q.eq("is_verified", True)
    rows = q.execute().data
    if rows:
        get_sb().table("notifications").insert(
            [{"user_id": r["id"], "title": title, "message": message} for r in rows]
        ).execute()
