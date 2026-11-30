from fastapi import APIRouter, HTTPException
from typing import Dict, Any
from app.schemas.assistant import AssistantQueryRequest, AssistantQueryResponse
from app.services.assistant_service import AssistantAnalyticsService
from app.services.mcp_connector import MCPConnectorService

router = APIRouter(prefix="/api/v1/ai/assistant", tags=["Virtual Assistant Analytics"])

@router.post("/query", response_model=AssistantQueryResponse)
def query_assistant(req: AssistantQueryRequest):
    try:
        return AssistantAnalyticsService.process_query(req)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Assistant analytics error: {str(e)}")

@router.get("/mcp/tools")
@router.get("/tools")
def get_mcp_tools() -> Dict[str, Any]:
    """
    Returns active MCP connectors, available tool declarations,
    schema definitions, and connection statuses for Claude-style web interface.
    """
    try:
        return MCPConnectorService.get_registered_tools()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error retrieving MCP tools: {str(e)}")
