from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any

class AssistantQueryRequest(BaseModel):
    query: str = Field(..., description="Natural language prompt/question in Indonesian or English")
    user_id: Optional[str] = None
    role: Optional[str] = "admin"
    context_filters: Optional[Dict[str, Any]] = Field(default_factory=dict)
    use_ai_model: Optional[bool] = True

class AssistantQueryResponse(BaseModel):
    success: bool
    query: str
    intent: str
    answer: str
    key_metrics: Dict[str, Any] = Field(default_factory=dict)
    data_points: List[Dict[str, Any]] = Field(default_factory=list)
    suggested_actions: List[str] = Field(default_factory=list)
    source: str = "database_analytical_engine"
    mcp_connector: Optional[Dict[str, Any]] = None
    execution_time_ms: float
