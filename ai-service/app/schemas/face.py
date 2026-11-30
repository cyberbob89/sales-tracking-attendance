from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List

class FaceVerifyRequest(BaseModel):
    user_id: Optional[str] = Field(None, description="User UUID")
    base_image_base64: Optional[str] = Field(None, description="Reference baseline face photo (Base64)")
    attendance_image_base64: str = Field(..., description="Check-in/Check-out face photo (Base64)")
    latitude: Optional[float] = Field(None, description="GPS Latitude")
    longitude: Optional[float] = Field(None, description="GPS Longitude")

class LivenessMetrics(BaseModel):
    is_live: bool
    liveness_score: float = Field(..., description="Liveness confidence 0-100")
    blur_score: float = Field(..., description="Sharpness/Blur check score")
    illumination_score: float = Field(..., description="Lighting uniformity score")
    spoof_detected: bool = Field(False, description="Whether paper/screen spoofing detected")

class FaceVerifyResponse(BaseModel):
    success: bool
    is_face_matched: bool
    face_similarity_score: float = Field(..., description="Similarity score 0-100")
    is_liveness_verified: bool
    liveness_metrics: LivenessMetrics
    verification_status: str = Field(..., description="'VERIFIED', 'FACE_MISMATCH', 'SPOOF_REJECTED', 'LOW_QUALITY'")
    confidence_level: str = Field(..., description="'HIGH', 'MEDIUM', 'LOW'")
    message: str
    metadata: Dict[str, Any] = Field(default_factory=dict)
