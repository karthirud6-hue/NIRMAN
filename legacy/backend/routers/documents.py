from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime, timezone
from backend.core.database import get_db
from backend.core.rbac import get_current_user, require_roles, UserRole
from backend.models.user import User
from backend.models.project import Project
from backend.models.document import DocumentRecord, LegalApprovalRegister
from backend.schemas.document import (
    DocumentCreate, DocumentOut,
    ApprovalRegisterCreate, ApprovalRegisterOut
)
from backend.services.pdf_service import generate_quotation_pdf

router = APIRouter(prefix="/documents", tags=["Document Centre & Statutory Approvals"])

@router.get("/project/{project_id}", response_model=List[DocumentOut])
def get_documents(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(DocumentRecord).filter(DocumentRecord.project_id == project_id).order_by(DocumentRecord.created_at.desc()).all()

@router.post("", response_model=DocumentOut)
def create_document(
    doc_in: DocumentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    count = db.query(DocumentRecord).count() + 1
    doc_num = f"DOC-{doc_in.doc_type[:4].upper()}-{datetime.now().year}-{count:04d}"

    doc = DocumentRecord(
        project_id=doc_in.project_id,
        doc_type=doc_in.doc_type,
        doc_number=doc_num,
        title=doc_in.title,
        metadata_json=doc_in.metadata_json,
        status=doc_in.status,
        created_by_id=current_user.id
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc

@router.get("/{document_id}/pdf")
def download_document_pdf(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    doc = db.query(DocumentRecord).filter(DocumentRecord.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    project = db.query(Project).filter(Project.id == doc.project_id).first()
    
    # Merge project context into metadata
    payload = {
        "title": doc.title,
        "doc_number": doc.doc_number,
        "status": doc.status,
        "project_name": project.name if project else "",
        "project_code": project.project_code if project else "",
        "client_name": project.client_name if project else "",
        "site_address": project.site_address if project else "",
        "builtup_area": f"{project.builtup_area_sqft} Sq.Ft" if project else "",
        **doc.metadata_json
    }

    pdf_bytes = generate_quotation_pdf(payload)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"inline; filename={doc.doc_number}.pdf"}
    )

# Statutory Approvals & Permissions Register
@router.get("/approvals/project/{project_id}", response_model=List[ApprovalRegisterOut])
def get_approval_registers(project_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(LegalApprovalRegister).filter(LegalApprovalRegister.project_id == project_id).order_by(LegalApprovalRegister.submission_date.desc()).all()

@router.post("/approvals", response_model=ApprovalRegisterOut)
def record_approval_register(
    app_in: ApprovalRegisterCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles([UserRole.OWNER, UserRole.ENGINEER]))
):
    record = LegalApprovalRegister(
        project_id=app_in.project_id,
        approval_name=app_in.approval_name,
        issuing_authority=app_in.issuing_authority,
        application_ref_no=app_in.application_ref_no,
        submission_date=app_in.submission_date,
        approval_date=app_in.approval_date,
        expiry_date=app_in.expiry_date,
        status=app_in.status,
        remarks=app_in.remarks
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record
