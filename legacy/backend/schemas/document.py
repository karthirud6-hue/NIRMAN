from pydantic import BaseModel
from typing import Optional, Dict, Any
from datetime import date, datetime

class DocumentCreate(BaseModel):
    project_id: int
    doc_type: str
    title: str
    metadata_json: Dict[str, Any]
    status: str = "Draft"

class DocumentOut(BaseModel):
    id: int
    project_id: int
    doc_type: str
    doc_number: str
    title: str
    version: int
    status: str
    metadata_json: Dict[str, Any]
    file_path: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class ApprovalRegisterCreate(BaseModel):
    project_id: int
    approval_name: str
    issuing_authority: str
    application_ref_no: str
    submission_date: date
    approval_date: Optional[date] = None
    expiry_date: Optional[date] = None
    status: str = "Submitted"
    remarks: Optional[str] = None

class ApprovalRegisterOut(ApprovalRegisterCreate):
    id: int
    document_file_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
