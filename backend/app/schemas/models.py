from datetime import datetime
from typing import Optional, Literal
from pydantic import BaseModel, EmailStr, Field


class RegisterIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    full_name: str = Field(min_length=2)
    phone: Optional[str] = None
    role: Literal["donor", "ngo", "volunteer"]
    donor_type: Optional[str] = None
    org_name: Optional[str] = None
    registration_no: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)


class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    lat: Optional[float] = Field(default=None, ge=-90, le=90)
    lng: Optional[float] = Field(default=None, ge=-180, le=180)


class DonationIn(BaseModel):
    title: str = Field(min_length=2)
    description: Optional[str] = None
    category: str
    quantity: float = Field(gt=0)
    unit: str = "kg"
    servings: int = Field(default=1, ge=1)
    image_url: Optional[str] = None
    address: str
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)
    pickup_deadline: datetime


class RequestIn(BaseModel):
    message: Optional[str] = None


class PickupStatusIn(BaseModel):
    status: Literal["picked_up", "delivered"]


class ReportIn(BaseModel):
    subject: str = Field(min_length=3)
    description: str = Field(min_length=5)
    donation_id: Optional[str] = None


class VerifyIn(BaseModel):
    is_verified: bool


class ActiveIn(BaseModel):
    is_active: bool
