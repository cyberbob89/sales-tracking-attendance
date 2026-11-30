from fastapi import APIRouter, HTTPException
from app.schemas.face import FaceVerifyRequest, FaceVerifyResponse
from app.services.face_service import FaceBiometricService

router = APIRouter(prefix="/api/v1/ai/face", tags=["Face Recognition & Liveness"])

@router.post("/verify", response_model=FaceVerifyResponse)
def verify_attendance_face(req: FaceVerifyRequest):
    try:
        return FaceBiometricService.verify_face(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Face verification engine error: {str(e)}")
