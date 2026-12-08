"""Background job: runs every minute to expire old donations and warn donors."""
from datetime import datetime, timedelta, timezone
from apscheduler.schedulers.background import BackgroundScheduler
from ..core.supabase_client import get_sb
from .notifications import notify

ACTIVE = ["available", "requested"]


def check_deadlines() -> None:
    try:
        sb = get_sb()
        now = datetime.now(timezone.utc)
        # 1. Expire donations whose pickup deadline has passed
        expired = (sb.table("donations").select("id,donor_id,title")
                   .in_("status", ACTIVE).lt("pickup_deadline", now.isoformat()).execute().data)
        for d in expired:
            sb.table("donations").update({"status": "expired"}).eq("id", d["id"]).execute()
            notify(d["donor_id"], "Donation expired", f"'{d['title']}' passed its pickup deadline and was marked expired.")
        # 2. Warn donors about deadlines within the next 60 minutes
        soon = (sb.table("donations").select("id,donor_id,title")
                .in_("status", ACTIVE).eq("deadline_alert_sent", False)
                .lt("pickup_deadline", (now + timedelta(minutes=60)).isoformat()).execute().data)
        for d in soon:
            notify(d["donor_id"], "Deadline approaching", f"'{d['title']}' must be picked up within 60 minutes.")
            sb.table("donations").update({"deadline_alert_sent": True}).eq("id", d["id"]).execute()
    except Exception as e:  # never crash the scheduler
        print("[scheduler] error:", e)


def start_scheduler() -> BackgroundScheduler:
    s = BackgroundScheduler()
    s.add_job(check_deadlines, "interval", minutes=1, id="deadlines", max_instances=1)
    s.start()
    return s
