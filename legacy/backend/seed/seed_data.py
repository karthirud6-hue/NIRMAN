"""
Database initialization and verifiable seed data for Indian Construction Management.
Includes standard users, material catalogue, suppliers, labour workforce,
and two strictly isolated projects: Building A (Shivalik Heights) & Building B (Green Valley Villa).
"""

from datetime import datetime, date, timedelta, timezone
from backend.core.config import settings
from backend.core.database import engine, Base, SessionLocal
from backend.core.security import hash_password
from backend.models.user import User
from backend.models.project import Project, ProjectMilestone
from backend.models.material import MaterialItem, MaterialEstimate
from backend.models.labour import LabourWorker, LabourAttendance, LabourWagePayment
from backend.models.purchasing import Supplier, PurchaseRequest, PurchaseOrder, GoodsReceiptNote, SupplierInvoice, SupplierPayment
from backend.models.inventory import InventoryItem, StockMovement
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.document import DocumentRecord, LegalApprovalRegister
from backend.models.site_report import DailySiteReport
from backend.services.calc_engine import BENCHMARK_RATES

def init_db():
    # Never keep a password in the code: choose one locally before seeding.
    demo_password = settings.DEMO_USER_PASSWORD
    if not demo_password:
        raise RuntimeError("Set DEMO_USER_PASSWORD before seeding the demo users")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # 1. Seed Users
    owner = db.query(User).filter(User.email == "owner@shreeramconstructions.in").first()
    if not owner:
        owner = User(
            email="owner@shreeramconstructions.in",
            hashed_password=hash_password(demo_password),
            full_name="Rajesh Sharma (Owner & Managing Director)",
            phone="+91 98201 11223",
            role="owner",
            is_active=True
        )
        db.add(owner)

    engineer = db.query(User).filter(User.email == "engineer@shreeramconstructions.in").first()
    if not engineer:
        engineer = User(
            email="engineer@shreeramconstructions.in",
            hashed_password=hash_password(demo_password),
            full_name="Er. Amit Deshmukh, B.E. Civil",
            phone="+91 98202 22334",
            role="engineer",
            is_active=True
        )
        db.add(engineer)

    supervisor = db.query(User).filter(User.email == "supervisor@shreeramconstructions.in").first()
    if not supervisor:
        supervisor = User(
            email="supervisor@shreeramconstructions.in",
            hashed_password=hash_password(demo_password),
            full_name="Sunil Patil (Senior Site Supervisor)",
            phone="+91 98203 33445",
            role="supervisor",
            is_active=True
        )
        db.add(supervisor)

    accounts = db.query(User).filter(User.email == "accounts@shreeramconstructions.in").first()
    if not accounts:
        accounts = User(
            email="accounts@shreeramconstructions.in",
            hashed_password=hash_password(demo_password),
            full_name="Pooja Verma (Accounts Officer)",
            phone="+91 98204 44556",
            role="accounts",
            is_active=True
        )
        db.add(accounts)

    db.commit()
    owner = db.query(User).filter(User.email == "owner@shreeramconstructions.in").first()
    engineer = db.query(User).filter(User.email == "engineer@shreeramconstructions.in").first()
    supervisor = db.query(User).filter(User.email == "supervisor@shreeramconstructions.in").first()

    # 2. Seed Standard Indian Materials
    if db.query(MaterialItem).count() == 0:
        materials_data = [
            ("OPC 53 Grade Cement", "Cement", "Bags", 380.0, 28.0, 3.0, "252329", 50.0),
            ("PPC Flyash Cement", "Cement", "Bags", 350.0, 28.0, 3.0, "252329", 50.0),
            ("River Sand / Manufactured M-Sand", "Sand & Aggregate", "Cft", 45.0, 5.0, 5.0, "250510", 200.0),
            ("Crushed Blue Metal Aggregate (20mm)", "Sand & Aggregate", "Cft", 38.0, 5.0, 5.0, "251710", 200.0),
            ("Crushed Aggregate (10mm)", "Sand & Aggregate", "Cft", 40.0, 5.0, 5.0, "251710", 150.0),
            ("Fe 500D TMT Rebar 8mm", "Steel", "Kg", 62.0, 18.0, 4.0, "721420", 500.0),
            ("Fe 500D TMT Rebar 10mm", "Steel", "Kg", 60.0, 18.0, 4.0, "721420", 500.0),
            ("Fe 500D TMT Rebar 12mm", "Steel", "Kg", 59.0, 18.0, 3.5, "721420", 1000.0),
            ("Fe 500D TMT Rebar 16mm", "Steel", "Kg", 59.0, 18.0, 3.0, "721420", 1000.0),
            ("Red Clay First-Class Bricks", "Bricks & Blocks", "Nos", 9.5, 12.0, 5.0, "690100", 2000.0),
            ("AAC Lightweight Blocks (600x200x150)", "Bricks & Blocks", "Nos", 65.0, 18.0, 3.0, "681011", 500.0),
            ("Block Jointing Adhesive Polymer", "Bricks & Blocks", "Bags (40kg)", 420.0, 18.0, 3.0, "321410", 30.0),
            ("Vitrified Double Charge Floor Tiles (600x600)", "Tiles", "Sq.Ft", 52.0, 18.0, 6.0, "690721", 500.0),
            ("Ceramic Glazed Wall Tiles (300x450)", "Tiles", "Sq.Ft", 38.0, 18.0, 5.0, "690722", 300.0),
            ("Polymer Modified Tile Adhesive", "Tiles", "Bags (20kg)", 380.0, 18.0, 4.0, "350691", 25.0),
            ("Asian Paints Apex Weatherproof Exterior Emulsion", "Paint", "Litres", 280.0, 18.0, 5.0, "320910", 50.0),
            ("Asian Paints Royale Luxury Interior Emulsion", "Paint", "Litres", 420.0, 18.0, 5.0, "320910", 50.0),
            ("Birla White Wall Care Putty", "Paint", "Kg", 26.0, 18.0, 4.0, "321410", 200.0),
            ("Dr. Fixit 101 LW+ Integral Liquid Waterproofing", "Waterproofing", "Litres", 180.0, 18.0, 3.0, "382440", 20.0),
            ("CPVC Plumbing Pipes 1 inch (SDR 11)", "Plumbing", "Rft", 48.0, 18.0, 3.0, "391723", 100.0),
            ("Polycab FRLS Copper Electrical Wire 2.5 sq.mm", "Electrical", "Bundles (90m)", 2150.0, 18.0, 2.0, "854449", 10.0),
        ]
        for name, cat, unit, rate, gst, wast, hsn, min_stk in materials_data:
            item = MaterialItem(
                name=name, category=cat, unit=unit, default_unit_price=rate,
                gst_rate=gst, default_wastage_percent=wast, hsn_code=hsn, min_stock_alert=min_stk
            )
            db.add(item)
        db.commit()

    # 3. Seed Suppliers
    if db.query(Supplier).count() == 0:
        suppliers_data = [
            ("UltraTech Building Solutions Hub", "Mahesh Gupta", "+91 98205 12345", "sales@ultratech-hub.in", "Plot 12, APMC Market, Turbhe, Navi Mumbai", "27AAACU1234F1Z1", "Cement, Aggregates"),
            ("Jindal Steel & Power Authorized Traders", "Kailash Jindal", "+91 98206 23456", "steel@jindaltraders.com", "Steel Market, Kalamboli, Navi Mumbai", "27AAACJ5678G1Z2", "Steel"),
            ("Shree Balaji Bricks & AAC Suppliers", "Ganesh Jadhav", "+91 98207 34567", "balaji.bricks@gmail.com", "Near Toll Plaza, Panvel, Maharashtra", "27AACCS9012H1Z3", "Bricks & Blocks"),
            ("Kajaria Galaxy & Sanitary Galleria", "Pravin Shah", "+91 98208 45678", "info@kajariagalaxy.in", "Sector 19, Vashi, Navi Mumbai", "27AABCK3456K1Z4", "Tiles, Plumbing"),
        ]
        for name, contact, ph, email, addr, gstin, cats in suppliers_data:
            sup = Supplier(
                name=name, contact_person=contact, phone=ph, email=email,
                address=addr, gstin=gstin, categories_supplied=cats
            )
            db.add(sup)
        db.commit()

    # 4. Seed Labour Workers
    if db.query(LabourWorker).count() == 0:
        labourers = [
            ("LAB-001", "Ramesh Kumar", "Mason", "Daily", 850.0, 120.0, "+91 98111 00001", "8821"),
            ("LAB-002", "Babu Lal Mistry", "Mason", "Daily", 850.0, 120.0, "+91 98111 00002", "3342"),
            ("LAB-003", "Suresh Yadav", "Steel Fixer", "Daily", 800.0, 110.0, "+91 98111 00003", "9912"),
            ("LAB-004", "Ramkishan Sahani", "Bar Bender", "Daily", 800.0, 110.0, "+91 98111 00004", "4411"),
            ("LAB-005", "Vinod Patil", "Carpenter", "Daily", 850.0, 120.0, "+91 98111 00005", "1289"),
            ("LAB-006", "Santosh Gond", "Helper", "Daily", 550.0, 80.0, "+91 98111 00006", "7761"),
            ("LAB-007", "Dharmendra Paswan", "Helper", "Daily", 550.0, 80.0, "+91 98111 00007", "5512"),
            ("LAB-008", "Manish Kanojiya", "Electrician", "Daily", 900.0, 130.0, "+91 98111 00008", "9901"),
            ("LAB-009", "Deepak Sharma", "Plumber", "Daily", 900.0, 130.0, "+91 98111 00009", "6672"),
            ("LAB-010", "Mukesh Rathod", "Tile Mason", "Daily", 950.0, 140.0, "+91 98111 00010", "2219"),
        ]
        for code, name, trade, wtype, srate, orate, ph, aadh in labourers:
            w = LabourWorker(
                worker_code=code, full_name=name, trade=trade, wage_type=wtype,
                standard_rate=srate, overtime_rate=orate, phone=ph, aadhaar_last4=aadh
            )
            db.add(w)
        db.commit()

    # 5. Seed Test Projects (Building A & Building B strictly isolated)
    bldg_a = db.query(Project).filter(Project.project_code == "NIR-2026-001").first()
    if not bldg_a:
        bldg_a = Project(
            project_code="NIR-2026-001",
            name="Building A — Shivalik Heights (G+2 Premium Residential Villa)",
            client_name="Vikramaditya Singhania",
            client_phone="+91 98200 99887",
            client_email="vikram.singhania@gmail.com",
            site_address="Plot 104, Palm Beach Road, Sector 28, Nerul, Navi Mumbai",
            city="Navi Mumbai",
            state="Maharashtra",
            plot_area_sqft=3200.0,
            builtup_area_sqft=4850.0,
            floors_count=3,
            project_type="Residential Villa",
            description="High-end G+2 RCC framed bungalow with designer exterior facade, Italian marble flooring, and smart home provisions.",
            start_date=date(2026, 1, 15),
            expected_completion_date=date(2026, 12, 20),
            estimated_budget=6800000.0,
            approved_budget=6500000.0,
            status="Active",
            current_stage="RCC Columns & Slab Casting",
            project_manager_id=engineer.id,
            supervisor_id=supervisor.id
        )
        db.add(bldg_a)
        db.commit()
        db.refresh(bldg_a)

        # Milestones for Building A
        stages_a = [
            ("Planning & Architectural Sanction", 1, 100.0, "Completed"),
            ("Excavation & PCC Bed Concrete", 2, 100.0, "Completed"),
            ("Foundation & Plinth Beam Casting", 3, 100.0, "Completed"),
            ("Ground Floor RCC Columns & Slab", 4, 100.0, "Completed"),
            ("First Floor Columns & Slab Casting", 5, 60.0, "In Progress"),
            ("Second Floor Slab & Parapet", 6, 0.0, "Pending"),
            ("Brickwork & Masonry", 7, 0.0, "Pending"),
            ("Plastering & Concealed Piping", 8, 0.0, "Pending"),
            ("Flooring & Painting Finishing", 9, 0.0, "Pending"),
            ("Testing, Inspection & Client Handover", 10, 0.0, "Pending")
        ]
        for s_name, seq, comp, st in stages_a:
            db.add(ProjectMilestone(project_id=bldg_a.id, stage_name=s_name, sequence=seq, completion_percent=comp, status=st))
        db.commit()

        # Building A Financials & Transactions
        # 1. Direct Site Expense
        db.add(Expense(
            project_id=bldg_a.id,
            expense_number="EXP-2026-0001",
            category="Equipment Rental",
            amount=38000.0,
            tax_amount=6840.0,
            total_amount=44840.0,
            date=date(2026, 2, 10),
            description="JCB Excavator & Tipper hire charges for foundation pit excavation (4 days)",
            paid_to="Khedkar Earthmovers Panvel",
            payment_method="Bank Transfer",
            reference_no="NEFT-KHE-88912"
        ))
        db.add(Expense(
            project_id=bldg_a.id,
            expense_number="EXP-2026-0002",
            category="Site Utilities",
            amount=12500.0,
            tax_amount=0.0,
            total_amount=12500.0,
            date=date(2026, 2, 20),
            description="Temporary water tanker supply (25,000 litres) for curing plinth beams",
            paid_to="Navi Mumbai Water Supply Co.",
            payment_method="UPI",
            reference_no="UPI-NMW-7721"
        ))

        # 2. Supplier Materials & Payments for Building A
        sup1 = db.query(Supplier).filter(Supplier.name.ilike("%UltraTech%")).first()
        if sup1:
            po1 = PurchaseOrder(
                project_id=bldg_a.id,
                supplier_id=sup1.id,
                po_number="PO-2026-0001",
                items_json=[{"material_name": "OPC 53 Grade Cement", "quantity": 300, "unit": "Bags", "unit_rate": 380, "total": 114000}],
                subtotal=114000.0,
                tax_amount=31920.0,
                transport_charges=4000.0,
                grand_total=149920.0,
                status="Approved"
            )
            db.add(po1)
            db.commit()
            db.refresh(po1)

            # GRN
            grn1 = GoodsReceiptNote(
                project_id=bldg_a.id,
                po_id=po1.id,
                supplier_id=sup1.id,
                grn_number="GRN-2026-0001",
                received_date=date(2026, 2, 12),
                vehicle_no="MH-46-AB-3344",
                delivery_challan_no="CH-UT-9901",
                received_items_json=[{"material_id": 1, "material_name": "OPC 53 Cement", "ordered_qty": 300, "accepted_qty": 300, "unit": "Bags"}],
                remarks="300 bags received in good condition, test report verified."
            )
            db.add(grn1)
            # Add to Inventory for Building A
            db.add(InventoryItem(project_id=bldg_a.id, material_id=1, opening_stock=0.0, current_stock=180.0, unit="Bags", reorder_level=50.0))
            db.add(StockMovement(project_id=bldg_a.id, material_id=1, movement_type="Purchase_GRN", quantity=300.0, unit="Bags", reference_id="GRN-2026-0001"))
            db.add(StockMovement(project_id=bldg_a.id, material_id=1, movement_type="Site_Issue", quantity=120.0, unit="Bags", notes="Issued for Ground Floor column casting"))

            # Supplier Invoice & Payment
            sinv1 = SupplierInvoice(
                project_id=bldg_a.id,
                supplier_id=sup1.id,
                po_id=po1.id,
                invoice_number="INV-UT-4481",
                invoice_date=date(2026, 2, 14),
                subtotal=114000.0,
                tax_amount=31920.0,
                total_amount=149920.0,
                paid_amount=149920.0,
                balance_amount=0.0,
                status="Paid"
            )
            db.add(sinv1)
            db.commit()
            db.refresh(sinv1)

            db.add(SupplierPayment(
                project_id=bldg_a.id,
                supplier_id=sup1.id,
                invoice_id=sinv1.id,
                payment_number="SPAY-2026-0001",
                amount=149920.0,
                payment_date=date(2026, 2, 25),
                payment_method="Bank Transfer",
                reference_no="RTGS-UT-8829"
            ))

        # 3. Labour Wages for Building A
        worker1 = db.query(LabourWorker).filter(LabourWorker.worker_code == "LAB-001").first()
        if worker1:
            # Attendance
            db.add(LabourAttendance(
                project_id=bldg_a.id,
                worker_id=worker1.id,
                date=date(2026, 2, 15),
                shift="General",
                status="Present",
                hours_worked=8.0,
                overtime_hours=2.0,
                work_description="Plinth beam reinforcement tying and formwork leveling"
            ))
            # Wage payout
            db.add(LabourWagePayment(
                project_id=bldg_a.id,
                worker_id=worker1.id,
                receipt_number="WAGE-REC-2026-0001",
                period_start=date(2026, 2, 1),
                period_end=date(2026, 2, 15),
                days_present=13.0,
                regular_amount=11050.0, # 13 * 850
                overtime_amount=960.0,
                allowances=500.0,
                deductions=0.0,
                advance_deducted=1000.0,
                net_paid=11510.0,
                payment_mode="Cash",
                paid_at=date(2026, 2, 16)
            ))

        # 4. Client Invoice & Payment for Building A
        cinv1 = ClientInvoice(
            project_id=bldg_a.id,
            invoice_number="CINV-2026-0001",
            issue_date=date(2026, 2, 5),
            description="Milestone 2 & 3: Completion of Foundation & Plinth Beam Casting",
            subtotal=1200000.0,
            gst_rate=18.0,
            gst_amount=216000.0,
            total_amount=1416000.0,
            paid_amount=1416000.0,
            balance_amount=0.0,
            status="Paid"
        )
        db.add(cinv1)
        db.commit()
        db.refresh(cinv1)

        db.add(ClientPayment(
            project_id=bldg_a.id,
            invoice_id=cinv1.id,
            receipt_number="CREC-2026-0001",
            amount=1416000.0,
            payment_date=date(2026, 2, 10),
            payment_method="Bank Transfer",
            reference_no="NEFT-HDFC-99120"
        ))

        # 5. Daily Site Report for Building A
        db.add(DailySiteReport(
            project_id=bldg_a.id,
            report_number="DSR-2026-0001",
            report_date=date(2026, 2, 28),
            weather_condition="Clear / Sunny (31°C)",
            supervisor_id=supervisor.id,
            total_workers_present=14,
            work_completed="Casting of 8 columns for 1st floor grid C1 to D4 using M25 concrete mix. Shuttering checked by Er. Amit.",
            materials_received="100 bags PPC cement received from godown.",
            materials_consumed="72 bags OPC 53 cement, 2.5 brass M-sand, 4 brass 20mm metal aggregate.",
            equipment_used="1 concrete mixer (7 hrs), 2 needle vibrators (4 hrs).",
            site_measurements="Column heights verified at 3.20m floor-to-floor.",
            delays_and_issues="None. Work completed on schedule.",
            safety_observations="Helmets, safety goggles, and high-visibility jackets worn by all personnel.",
            next_day_plan="Slab formwork centering and beam reinforcement placement.",
            status="Approved",
            approved_by_id=engineer.id,
            approved_at=datetime(2026, 3, 1, 10, 0, tzinfo=timezone.utc)
        ))

        # 6. Official Document Record for Building A
        db.add(DocumentRecord(
            project_id=bldg_a.id,
            doc_type="Quotation",
            doc_number="DOC-QUOT-2026-0001",
            title="Comprehensive Civil Work Quotation & BOQ Estimate",
            metadata_json={
                "title": "CIVIL ESTIMATE & BILL OF QUANTITIES",
                "subtotal": 5508474.0,
                "tax_amount": 991526.0,
                "grand_total": 6500000.0,
                "items": [
                    {"material_name": "Substructure & RCC Foundation Works", "adjusted_qty": 1, "unit": "LS", "unit_rate": 1850000, "gst_pct": 18, "total": 2183000},
                    {"material_name": "Superstructure RCC Columns & Slabs", "adjusted_qty": 1, "unit": "LS", "unit_rate": 2200000, "gst_pct": 18, "total": 2596000},
                    {"material_name": "Brickwork, Plastering & Waterproofing", "adjusted_qty": 1, "unit": "LS", "unit_rate": 1458474, "gst_pct": 18, "total": 1721000},
                ]
            },
            status="Approved"
        ))

        # 7. Statutory Approval for Building A
        db.add(LegalApprovalRegister(
            project_id=bldg_a.id,
            approval_name="Commencement Certificate & Building Permission (CC)",
            issuing_authority="Navi Mumbai Municipal Corporation (NMMC) Town Planning Dept.",
            application_ref_no="NMMC/TPD/BP-2025/9982",
            submission_date=date(2025, 11, 10),
            approval_date=date(2025, 12, 18),
            expiry_date=date(2027, 12, 17),
            status="Approved",
            remarks="Sanctioned for G+2 residential use. Plinth checking certificate issued."
        ))

    # Test Project 2: Building B — Green Valley Villa (Strictly Isolated!)
    bldg_b = db.query(Project).filter(Project.project_code == "NIR-2026-002").first()
    if not bldg_b:
        bldg_b = Project(
            project_code="NIR-2026-002",
            name="Building B — Green Valley Villa (Independent Duplex House)",
            client_name="Dr. Aniruddh Kulkarni",
            client_phone="+91 98200 44332",
            client_email="dr.kulkarni@yahoo.co.in",
            site_address="Plot 55, Green Valley Enclave, Kharghar Hill Plateau, Navi Mumbai",
            city="Navi Mumbai",
            state="Maharashtra",
            plot_area_sqft=2400.0,
            builtup_area_sqft=3100.0,
            floors_count=2,
            project_type="Residential House",
            description="Independent duplex house with courtyard planning, AAC block masonry, and rainwater harvesting.",
            start_date=date(2026, 2, 1),
            expected_completion_date=date(2026, 10, 30),
            estimated_budget=4500000.0,
            approved_budget=4200000.0,
            status="Active",
            current_stage="Foundation & Plinth Casting",
            project_manager_id=engineer.id,
            supervisor_id=supervisor.id
        )
        db.add(bldg_b)
        db.commit()
        db.refresh(bldg_b)

        # Milestones for Building B
        stages_b = [
            ("Planning & Layout Verification", 1, 100.0, "Completed"),
            ("Foundation Excavation & PCC", 2, 100.0, "Completed"),
            ("Plinth Beams & Backfilling", 3, 75.0, "In Progress"),
            ("Ground Floor RCC Slab", 4, 0.0, "Pending"),
            ("First Floor RCC Slab", 5, 0.0, "Pending"),
            ("AAC Block Masonry", 6, 0.0, "Pending"),
            ("Plastering & Electrical Concealing", 7, 0.0, "Pending"),
            ("Flooring & Waterproofing", 8, 0.0, "Pending"),
            ("Painting & Fixtures", 9, 0.0, "Pending"),
            ("Testing & Handover", 10, 0.0, "Pending")
        ]
        for s_name, seq, comp, st in stages_b:
            db.add(ProjectMilestone(project_id=bldg_b.id, stage_name=s_name, sequence=seq, completion_percent=comp, status=st))
        db.commit()

        # Separate Financial Records for Building B (Zero crossover with Building A)
        # 1. Direct Expense for Building B
        db.add(Expense(
            project_id=bldg_b.id,
            expense_number="EXP-2026-0003",
            category="Permits & Fees",
            amount=28500.0,
            tax_amount=0.0,
            total_amount=28500.0,
            date=date(2026, 2, 5),
            description="Municipal water connection scrutiny fee and site inspection challan",
            paid_to="NMMC Water Dept.",
            payment_method="Bank Transfer",
            reference_no="CHAL-NMMC-1102"
        ))

        # 2. Separate Steel Supplier Order for Building B
        sup2 = db.query(Supplier).filter(Supplier.name.ilike("%Jindal%")).first()
        if sup2:
            po2 = PurchaseOrder(
                project_id=bldg_b.id,
                supplier_id=sup2.id,
                po_number="PO-2026-0002",
                items_json=[{"material_name": "Fe 500D TMT Steel 12mm", "quantity": 2500, "unit": "Kg", "unit_rate": 59, "total": 147500}],
                subtotal=147500.0,
                tax_amount=26550.0,
                transport_charges=3500.0,
                grand_total=177550.0,
                status="Approved"
            )
            db.add(po2)
            db.commit()
            db.refresh(po2)

            # GRN for Building B
            grn2 = GoodsReceiptNote(
                project_id=bldg_b.id,
                po_id=po2.id,
                supplier_id=sup2.id,
                grn_number="GRN-2026-0002",
                received_date=date(2026, 2, 18),
                vehicle_no="MH-04-G-7711",
                delivery_challan_no="CH-JIN-8812",
                received_items_json=[{"material_id": 8, "material_name": "TMT Rebar 12mm", "ordered_qty": 2500, "accepted_qty": 2500, "unit": "Kg"}],
                remarks="Mill test certificates verified, bend and rebend tests passed."
            )
            db.add(grn2)
            # Add to Inventory for Building B
            db.add(InventoryItem(project_id=bldg_b.id, material_id=8, opening_stock=0.0, current_stock=2500.0, unit="Kg", reorder_level=500.0))
            db.add(StockMovement(project_id=bldg_b.id, material_id=8, movement_type="Purchase_GRN", quantity=2500.0, unit="Kg", reference_id="GRN-2026-0002"))

            # Supplier Invoice & Partial Payment for Building B
            sinv2 = SupplierInvoice(
                project_id=bldg_b.id,
                supplier_id=sup2.id,
                po_id=po2.id,
                invoice_number="INV-JIN-6621",
                invoice_date=date(2026, 2, 20),
                subtotal=147500.0,
                tax_amount=26550.0,
                total_amount=177550.0,
                paid_amount=100000.0,
                balance_amount=77550.0,
                status="Partially Paid"
            )
            db.add(sinv2)
            db.commit()
            db.refresh(sinv2)

            db.add(SupplierPayment(
                project_id=bldg_b.id,
                supplier_id=sup2.id,
                invoice_id=sinv2.id,
                payment_number="SPAY-2026-0002",
                amount=100000.0,
                payment_date=date(2026, 2, 26),
                payment_method="Bank Transfer",
                reference_no="NEFT-JIN-9901"
            ))

        # 3. Labour Wage for Building B
        worker2 = db.query(LabourWorker).filter(LabourWorker.worker_code == "LAB-003").first()
        if worker2:
            db.add(LabourAttendance(
                project_id=bldg_b.id,
                worker_id=worker2.id,
                date=date(2026, 2, 22),
                shift="General",
                status="Present",
                hours_worked=8.0,
                overtime_hours=1.0,
                work_description="Footing mat cutting and plinth beam cage fabrication"
            ))
            db.add(LabourWagePayment(
                project_id=bldg_b.id,
                worker_id=worker2.id,
                receipt_number="WAGE-REC-2026-0002",
                period_start=date(2026, 2, 10),
                period_end=date(2026, 2, 24),
                days_present=12.0,
                regular_amount=9600.0, # 12 * 800
                overtime_amount=550.0,
                allowances=300.0,
                deductions=0.0,
                advance_deducted=500.0,
                net_paid=9950.0,
                payment_mode="Cash",
                paid_at=date(2026, 2, 25)
            ))

        # 4. Client Invoice & Payment for Building B
        cinv2 = ClientInvoice(
            project_id=bldg_b.id,
            invoice_number="CINV-2026-0002",
            issue_date=date(2026, 2, 15),
            description="Milestone 1: Booking Advance & Commencement of Foundation Pit",
            subtotal=800000.0,
            gst_rate=18.0,
            gst_amount=144000.0,
            total_amount=944000.0,
            paid_amount=944000.0,
            balance_amount=0.0,
            status="Paid"
        )
        db.add(cinv2)
        db.commit()
        db.refresh(cinv2)

        db.add(ClientPayment(
            project_id=bldg_b.id,
            invoice_id=cinv2.id,
            receipt_number="CREC-2026-0002",
            amount=944000.0,
            payment_date=date(2026, 2, 18),
            payment_method="Bank Transfer",
            reference_no="RTGS-ICICI-8812"
        ))

        # 5. Daily Site Report for Building B
        db.add(DailySiteReport(
            project_id=bldg_b.id,
            report_number="DSR-2026-0002",
            report_date=date(2026, 2, 27),
            weather_condition="Clear (29°C)",
            supervisor_id=supervisor.id,
            total_workers_present=8,
            work_completed="Plinth beam shuttering fixing and reinforcement binding for grid 1-3. Concrete vibrator checked.",
            materials_received="Nil.",
            materials_consumed="450 kg 12mm TMT steel, 15 kg binding wire.",
            equipment_used="1 bar bending machine (5 hrs).",
            site_measurements="Plinth beam cross-section verified at 230mm x 450mm.",
            delays_and_issues="None.",
            safety_observations="Barricading around deep footing pits maintained.",
            next_day_plan="Plinth concrete casting M20 mix.",
            status="Submitted"
        ))

    db.commit()
    db.close()
    print("Database initialization and seed completed successfully!")

if __name__ == "__main__":
    init_db()
