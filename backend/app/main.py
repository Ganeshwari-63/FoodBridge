from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import FRONTEND_URL, SUPABASE_URL, SUPABASE_SERVICE_KEY
from .routers import auth, donations, ngo, volunteer, admin, misc
from .services.scheduler import start_scheduler


@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler = start_scheduler() if SUPABASE_URL and SUPABASE_SERVICE_KEY else None
    yield
    if scheduler:
        scheduler.shutdown()


app = FastAPI(title="FoodBridge API", version="1.0.0", lifespan=lifespan,
              description="Smart surplus food redistribution system")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)

for r in (auth.router, donations.router, ngo.router, volunteer.router, admin.router, misc.router):
    app.include_router(r)


@app.get("/", tags=["Health"])
def health():
    return {"app": "FoodBridge API", "status": "running", "docs": "/docs"}
