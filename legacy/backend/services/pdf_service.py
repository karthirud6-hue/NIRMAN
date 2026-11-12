"""
Professional PDF generator for Indian Construction Business Documents using ReportLab.
Includes Company Header, GSTIN, INR formatting, Itemized Tables, and Authorized Signatory Blocks.
"""

import io
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, mm
from backend.core.config import settings

def format_inr(amount: float) -> str:
    """Format number in Indian comma style (Lakhs / Crores)"""
    try:
        s = f"{amount:,.2f}"
        # Convert standard US commas to Indian format
        parts = s.split(".")
        integer_part = parts[0].replace(",", "")
        decimal_part = parts[1]
        
        if len(integer_part) <= 3:
            return f"₹ {integer_part}.{decimal_part}"
        
        last3 = integer_part[-3:]
        rest = integer_part[:-3]
        groups = []
        while len(rest) > 2:
            groups.insert(0, rest[-2:])
            rest = rest[:-2]
        if rest:
            groups.insert(0, rest)
        
        formatted_int = ",".join(groups) + "," + last3
        return f"₹ {formatted_int}.{decimal_part}"
    except Exception:
        return f"₹ {amount:,.2f}"

def get_base_styles():
    styles = getSampleStyleSheet()
    header_style = ParagraphStyle(
        'CompanyHeader',
        parent=styles['Heading1'],
        fontName='Helvetica-Bold',
        fontSize=16,
        leading=18,
        textColor=colors.HexColor('#0F172A')
    )
    tagline_style = ParagraphStyle(
        'CompanyTagline',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#475569')
    )
    doc_title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Heading2'],
        fontName='Helvetica-Bold',
        fontSize=13,
        leading=15,
        textColor=colors.HexColor('#EA580C'),
        alignment=2 # Right
    )
    cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#1E293B')
    )
    cell_bold = ParagraphStyle(
        'TableCellBold',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.HexColor('#0F172A')
    )
    return {
        "header": header_style,
        "tagline": tagline_style,
        "doc_title": doc_title_style,
        "cell": cell_style,
        "cell_bold": cell_bold
    }

def generate_quotation_pdf(doc_data: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=36,
        leftMargin=36,
        topMargin=36,
        bottomMargin=36
    )
    styles = get_base_styles()
    story = []

    # 1. Company Header
    header_table_data = [
        [
            Paragraph(f"<b>{settings.COMPANY_NAME}</b><br/><font size=7 color='#475569'>{settings.COMPANY_TAGLINE}<br/>GSTIN: {settings.COMPANY_GSTIN} | PAN: {settings.COMPANY_PAN}<br/>{settings.COMPANY_ADDRESS}<br/>Ph: {settings.COMPANY_PHONE} | Email: {settings.COMPANY_EMAIL}</font>", styles['cell']),
            Paragraph(f"<b>{doc_data.get('title', 'CONSTRUCTION QUOTATION')}</b><br/><font size=8 color='#475569'>Doc No: <b>{doc_data.get('doc_number', 'NIR-QUOT-001')}</b><br/>Date: {doc_data.get('date', datetime.today().strftime('%d/%m/%Y'))}<br/>Status: <b>{doc_data.get('status', 'DRAFT')}</b></font>", styles['doc_title'])
        ]
    ]
    t_header = Table(header_table_data, colWidths=[320, 200])
    t_header.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BOTTOMPADDING', (0,0), (-1,-1), 8),
    ]))
    story.append(t_header)
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor('#EA580C'), spaceAfter=10))

    # 2. Client & Project Info
    proj_info = [
        [
            Paragraph("<b>CLIENT DETAILS:</b>", styles['cell_bold']),
            Paragraph("<b>PROJECT DETAILS:</b>", styles['cell_bold'])
        ],
        [
            Paragraph(f"{doc_data.get('client_name', 'Valued Client')}<br/>{doc_data.get('client_phone', '')}<br/>{doc_data.get('client_address', '')}", styles['cell']),
            Paragraph(f"Project: <b>{doc_data.get('project_name', '')}</b> (Code: {doc_data.get('project_code', '')})<br/>Site: {doc_data.get('site_address', '')}<br/>Built-up Area: {doc_data.get('builtup_area', 'N/A')}", styles['cell'])
        ]
    ]
    t_info = Table(proj_info, colWidths=[260, 260])
    t_info.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('BACKGROUND', (0,0), (-1,-1), colors.HexColor('#F8FAFC')),
        ('BOX', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
        ('TOPPADDING', (0,0), (-1,-1), 6),
        ('BOTTOMPADDING', (0,0), (-1,-1), 6),
        ('LEFTPADDING', (0,0), (-1,-1), 6),
        ('RIGHTPADDING', (0,0), (-1,-1), 6),
    ]))
    story.append(t_info)
    story.append(Spacer(1, 12))

    # 3. Itemized Bill of Quantities / Cost Items
    items = doc_data.get('items', [])
    table_data = [
        [
            Paragraph("<b>#</b>", styles['cell_bold']),
            Paragraph("<b>Work Item / Material Description</b>", styles['cell_bold']),
            Paragraph("<b>Qty</b>", styles['cell_bold']),
            Paragraph("<b>Unit</b>", styles['cell_bold']),
            Paragraph("<b>Rate (₹)</b>", styles['cell_bold']),
            Paragraph("<b>GST</b>", styles['cell_bold']),
            Paragraph("<b>Total (₹)</b>", styles['cell_bold']),
        ]
    ]

    for idx, it in enumerate(items, 1):
        table_data.append([
            Paragraph(str(idx), styles['cell']),
            Paragraph(f"<b>{it.get('material_name', it.get('description', 'Item'))}</b>", styles['cell']),
            Paragraph(str(it.get('adjusted_qty', it.get('qty', 1))), styles['cell']),
            Paragraph(str(it.get('unit', '')), styles['cell']),
            Paragraph(f"{it.get('unit_rate', it.get('rate', 0)):,.2f}", styles['cell']),
            Paragraph(f"{it.get('gst_pct', 18)}%", styles['cell']),
            Paragraph(format_inr(it.get('total', it.get('amount', 0))), styles['cell']),
        ])

    # Subtotals & Totals
    subtotal = doc_data.get('subtotal', 0.0)
    tax_amount = doc_data.get('tax_amount', 0.0)
    grand_total = doc_data.get('grand_total', subtotal + tax_amount)

    table_data.append([
        "", "", "", "", Paragraph("<b>Subtotal:</b>", styles['cell_bold']), "",
        Paragraph(f"<b>{format_inr(subtotal)}</b>", styles['cell_bold'])
    ])
    table_data.append([
        "", "", "", "", Paragraph("<b>GST Taxes:</b>", styles['cell_bold']), "",
        Paragraph(f"<b>{format_inr(tax_amount)}</b>", styles['cell_bold'])
    ])
    table_data.append([
        "", "", "", "", Paragraph("<b>Grand Total:</b>", styles['cell_bold']), "",
        Paragraph(f"<b><font color='#EA580C'>{format_inr(grand_total)}</font></b>", styles['cell_bold'])
    ])

    t_items = Table(table_data, colWidths=[20, 220, 45, 45, 55, 45, 90])
    t_items.setStyle(TableStyle([
        ('BACKGROUND', (0,0), (-1,0), colors.HexColor('#0F172A')),
        ('TEXTCOLOR', (0,0), (-1,0), colors.white),
        ('VALIGN', (0,0), (-1,-1), 'MIDDLE'),
        ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
        ('TOPPADDING', (0,0), (-1,-1), 4),
        ('BOTTOMPADDING', (0,0), (-1,-1), 4),
    ]))
    story.append(t_items)
    story.append(Spacer(1, 15))

    # 4. Terms and Statutory Disclaimer
    terms_text = (
        "<b>Terms & Conditions:</b><br/>"
        "1. Rates quoted are valid for 30 calendar days from the date of issue.<br/>"
        "2. Any alterations in architectural or structural drawings shall be charged as extra work.<br/>"
        "3. Payment schedule: 20% advance upon contract signing, balance milestone-wise as per schedule.<br/>"
        "<i>* Note: This estimate is prepared for budgetary planning. Formal execution requires signed agreement.</i>"
    )
    story.append(Paragraph(terms_text, styles['cell']))
    story.append(Spacer(1, 20))

    # 5. Signatures Block
    sig_data = [
        [
            Paragraph("Prepared by:<br/><br/><br/>_______________________<br/><b>Project Engineer</b>", styles['cell']),
            Paragraph("Approved & Verified by:<br/><br/><br/>_______________________<br/><b>Authorized Signatory</b><br/>For Shree Ram Constructions", styles['cell'])
        ]
    ]
    t_sig = Table(sig_data, colWidths=[260, 260])
    t_sig.setStyle(TableStyle([
        ('VALIGN', (0,0), (-1,-1), 'TOP'),
        ('TOPPADDING', (0,0), (-1,-1), 10),
    ]))
    story.append(t_sig)

    doc.build(story)
    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes
