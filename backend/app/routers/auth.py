import logging
from fastapi import APIRouter, Depends, HTTPException
from ..core.security import get_current_user
from ..core.supabase_client import get_sb
from ..schemas.models import RegisterIn, ProfileUpdate
from ..services.notifications import notify_role

router = APIRouter(prefix="/auth", tags=["Auth"])
logger = logging.getLogger(__name__)


@router.post("/register", status_code=201)
def register(data: RegisterIn):
    """Create a Supabase Auth user + a profile row. Role can never be 'admin' here."""
    if data.role == "ngo" and not (data.org_name and data.registration_no):
        raise HTTPException(400, "NGOs must provide organisation name and registration number")
    if data.role in ("ngo", "donor") and (data.lat is None or data.lng is None or not data.address):
        raise HTTPException(400, "Please pick your location on the map and enter an address")
    if data.role == "volunteer" and (data.lat is None or data.lng is None):
        raise HTTPException(400, "Volunteers must set a pickup area on the map to receive nearby requests")
    sb = get_sb()
    try:
        res = sb.auth.admin.create_user(
            {"email": data.email, "password": data.password, "email_confirm": True}
        )
        uid = res.user.id
    except Exception as exc:
        # Keep provider diagnostics in the backend console, never in the public response.
        logger.error("Supabase Auth admin.create_user failed (%s): %s", type(exc).__name__, exc)
        raise HTTPException(400, "Could not create account. Check the email and try again.")
    profile = data.model_dump(exclude={"password"})
    profile.update({"id": uid, "is_verified": data.role == "volunteer"})
    if data.role == "volunteer":
        profile["is_available"] = True
    try:
        sb.table("profiles").insert(profile).execute()
    except Exception as exc:
        logger.error("Profile insert after account creation failed (%s): %s", type(exc).__name__, exc)
        try:
            sb.auth.admin.delete_user(uid)  # roll back so the email is not stuck
        except Exception:
            pass
        raise HTTPException(500, "Could not finish account setup. Please try again later.")
    if data.role in ("donor", "ngo"):
        try:
            notify_role("admin", "New verification request",
                        f"{data.org_name or data.full_name} registered as {data.role}.", only_verified=False)
        except Exception as exc:
            # Notification delivery must not turn a successfully created account into a failed join.
            logger.warning("Admin verification notification could not be sent (%s)", type(exc).__name__)
    return {"message": "Registered. You can now log in."}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return user


@router.put("/me")
def update_me(data: ProfileUpdate, user: dict = Depends(get_current_user)):
    changes = data.model_dump(exclude_none=True)
    if not changes:
        return user
    return get_sb().table("profiles").update(changes).eq("id", user["id"]).execute().data[0]
