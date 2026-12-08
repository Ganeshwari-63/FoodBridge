import os
from dotenv import load_dotenv

load_dotenv()

def _supabase_project_url(value: str) -> str:
    """Accept a project URL even if someone pasted Supabase's REST endpoint URL."""
    value = value.strip().rstrip("/")
    if value.lower().endswith("/rest/v1"):
        value = value[:-len("/rest/v1")]
    return value


SUPABASE_URL = _supabase_project_url(os.getenv("SUPABASE_URL", ""))
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY", "")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
REQUIRE_VERIFICATION = os.getenv("REQUIRE_VERIFICATION", "true").lower() == "true"
