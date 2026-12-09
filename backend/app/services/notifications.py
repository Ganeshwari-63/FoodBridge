from ..core.supabase_client import get_sb
from ..utils.geo import haversine_km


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


def notify_nearby_volunteers(lat: float, lng: float, title: str, food_title: str, radius_km: float = 15) -> int:
    """Notify active, available volunteers whose saved location is near the donor."""
    people = (get_sb().table("profiles").select("id,lat,lng")
              .eq("role", "volunteer").eq("is_active", True)
              .eq("is_verified", True).eq("is_available", True).execute().data)
    nearby = []
    for person in people:
        if person.get("lat") is None or person.get("lng") is None:
            continue
        distance = haversine_km(lat, lng, person["lat"], person["lng"])
        if distance <= radius_km:
            nearby.append({"user_id": person["id"], "title": title,
                           "message": f"Pickup for '{food_title}' is open {distance:.1f} km from your saved location. Open Pickups to accept it."})
    if nearby:
        get_sb().table("notifications").insert(nearby).execute()
    return len(nearby)
