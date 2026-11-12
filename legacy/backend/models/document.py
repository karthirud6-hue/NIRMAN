from sqlalchemy import Column, Integer, String, Float, Text, Date, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from backend.core.database import Base

class DocumentRecord(Base):
    __tablename__ = "document_records"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    doc_type = Column(String(100), nullable=False, index=True) 
    # e.g.: Quotation, Work_Order, Client_Agreement_Draft, Contractor_Agreement_Draft, Purchase_Order,
    # Material_Receipt, Labour_Attendance_Register, Wage_Slip, Tax_Invoice, Expense_Voucher,
    # Site_Inspection_Report, Daily_Progress_Report, Material_Requisition, Measurement_Sheet,
    # Completion_Certificate_Draft, No_Dues_Certificate_Draft, Approval_Tracking_Register
    doc_number = Column(String(50), unique=True, index=True, nullable=False) # e.g. DOC-QUOT-2026-001
    title = Column(String(255), nullable=False)
    version = Column(Integer, default=1)
    status = Column(String(50), default="Draft") # Draft, Pending Approval, Approved, Issued, Signed, Superseded
    is_legal_disclaimer_acknowledged = Column(Integer, default=1) # 1 indicates this is a generated draft requiring legal/statutory authority review
    
    # Structured payload of document contents for reproducible generation
    metadata_json = Column(JSON, default=dict)
    
    file_path = Column(String(255), nullable=True) # Generated PDF or DOCX file path
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_by_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    approved_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
    created_by = relationship("User", foreign_keys=[created_by_id])
    approved_by = relationship("User", foreign_keys=[approved_by_id])

class LegalApprovalRegister(Base):
    __tablename__ = "legal_approval_registers"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    approval_name = Column(String(255), nullable=False) # e.g. Municipal Building Permission, Environmental Clearance, Fire NOC, Commencement Certificate
    issuing_authority = Column(String(255), nullable=False) # e.g. Navi Mumbai Municipal Corporation (NMMC) / CIDCO
    application_ref_no = Column(String(100), nullable=False)
    submission_date = Column(Date, nullable=False)
    approval_date = Column(Date, nullable=True)
    expiry_date = Column(Date, nullable=True)
    status = Column(String(50), default="Submitted") # Applied, In Review, Approved, Conditional, Expired, Rejected
    document_file_url = Column(String(255), nullable=True)
    remarks = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    project = relationship("Project")
