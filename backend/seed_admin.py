"""Create the first admin account:  python seed_admin.py admin@example.com YourPassword123"""
import sys
from app.core.supabase_client import get_sb

if len(sys.argv) != 3:
    sys.exit("Usage: python seed_admin.py <email> <password>")
email, password = sys.argv[1], sys.argv[2]
sb = get_sb()
uid = sb.auth.admin.create_user({"email": email, "password": password, "email_confirm": True}).user.id
sb.table("profiles").insert({"id": uid, "full_name": "Platform Admin", "email": email,
                             "role": "admin", "is_verified": True}).execute()
print("Admin created:", email)
