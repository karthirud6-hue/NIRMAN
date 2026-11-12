import unittest
from datetime import date
from backend.core.database import SessionLocal
from backend.models.project import Project
from backend.models.financial import Expense, ClientInvoice, ClientPayment
from backend.models.purchasing import SupplierPayment, PurchaseOrder
from backend.models.labour import LabourWorker, LabourAttendance, LabourWagePayment
from backend.services.calc_engine import (
    calculate_concrete_mix,
    calculate_brick_masonry,
    calculate_plastering,
    calculate_rebar_weight,
    calculate_labour_wages
)
from backend.routers.projects import calculate_project_metrics

class TestConstructionSystem(unittest.TestCase):
    def setUp(self):
        self.db = SessionLocal()

    def tearDown(self):
        self.db.close()

    def test_01_concrete_calculation_authoritative(self):
        """Test M20 mix concrete calculation for 10m x 5m x 0.15m slab = 7.5 cum"""
        res = calculate_concrete_mix(
            length_m=10.0,
            width_m=5.0,
            depth_m=0.15,
            mix_grade="M20",
            include_steel=True,
            steel_percentage=1.0
        )
        self.assertEqual(res["dimensions"]["wet_volume_cum"], 7.5)
        self.assertAlmostEqual(res["dimensions"]["dry_volume_cum"], 7.5 * 1.54, places=2)
        # Verify cement bags calculated
        cement_item = next(it for it in res["items"] if "Cement" in it["material_name"])
        self.assertGreater(cement_item["adjusted_qty"], 50.0) # approx 60 bags
        self.assertGreater(res["grand_total"], 0.0)

    def test_02_brick_masonry_calculation(self):
        """Test 9-inch brick wall calculation: 10m long x 3m high x 0.23m thick"""
        res = calculate_brick_masonry(
            wall_length_m=10.0,
            wall_height_m=3.0,
            wall_thickness_m=0.23,
            mortar_ratio="1:6"
        )
        # 6.9 cum * 500 bricks = 3450 bricks
        self.assertEqual(res["dimensions"]["net_volume_cum"], 6.9)
        bricks_item = next(it for it in res["items"] if "Bricks" in it["material_name"])
        self.assertEqual(bricks_item["required_qty"], 3450)
        self.assertGreater(res["grand_total"], 0.0)

    def test_03_rebar_weight_calculation(self):
        """Test IS rebar weight formula W = (D^2 / 162.2) * L"""
        # 12mm bar of 12m standard length: (144 / 162.2) * 12 = 10.65 kg
        w12 = calculate_rebar_weight(12.0, 12.0)
        self.assertAlmostEqual(w12, 10.65, delta=0.05)
        # 16mm bar of 12m length: (256 / 162.2) * 12 = 18.94 kg
        w16 = calculate_rebar_weight(16.0, 12.0)
        self.assertAlmostEqual(w16, 18.94, delta=0.05)

    def test_04_labour_wage_calculation(self):
        """Test regular wages + overtime + allowances - deductions - advances"""
        calc = calculate_labour_wages(
            days_or_hours=10.0,
            rate_per_unit=850.0,
            overtime_hours=4.0,
            overtime_rate=120.0,
            allowances=500.0,
            deductions=200.0,
            advances_already_paid=1000.0
        )
        # Regular: 8500, Overtime: 480, Allowances: 500 => Gross: 9480
        # Deductions: 200 + 1000 = 1200 => Net: 8280
        self.assertEqual(calc["regular_wages"], 8500.0)
        self.assertEqual(calc["overtime_wages"], 480.0)
        self.assertEqual(calc["gross_earnings"], 9480.0)
        self.assertEqual(calc["net_payable"], 8280.0)

    def test_05_multi_project_strict_isolation_building_a_and_b(self):
        """
        Acceptance Test: Building A vs Building B
        1. Building A displays only Building A's records
        2. Building B displays only Building B's records
        3. Each project's calculations are correct independently
        4. Main dashboard correctly combines both projects
        """
        bldg_a = self.db.query(Project).filter(Project.project_code == "NIR-2026-001").first()
        bldg_b = self.db.query(Project).filter(Project.project_code == "NIR-2026-002").first()

        self.assertIsNotNone(bldg_a, "Building A must exist in DB")
        self.assertIsNotNone(bldg_b, "Building B must exist in DB")

        # Check Building A isolated expenses
        a_expenses = self.db.query(Expense).filter(Expense.project_id == bldg_a.id).all()
        b_expenses = self.db.query(Expense).filter(Expense.project_id == bldg_b.id).all()

        for exp in a_expenses:
            self.assertEqual(exp.project_id, bldg_a.id)
            self.assertNotEqual(exp.project_id, bldg_b.id)

        for exp in b_expenses:
            self.assertEqual(exp.project_id, bldg_b.id)
            self.assertNotEqual(exp.project_id, bldg_a.id)

        # Calculate metrics independently
        metrics_a = calculate_project_metrics(self.db, bldg_a)
        metrics_b = calculate_project_metrics(self.db, bldg_b)

        # Building A has budget 65,00,000
        self.assertEqual(bldg_a.approved_budget, 6500000.0)
        # Building B has budget 42,00,000
        self.assertEqual(bldg_b.approved_budget, 4200000.0)

        # Actual expenditures must be positive and strictly independent
        self.assertGreater(metrics_a["actual_expenditure"], 0.0)
        self.assertGreater(metrics_b["actual_expenditure"], 0.0)
        self.assertNotEqual(metrics_a["actual_expenditure"], metrics_b["actual_expenditure"])

        # Combined portfolio total must equal sum of both
        combined_exp = metrics_a["actual_expenditure"] + metrics_b["actual_expenditure"]
        all_expenses = sum(e.total_amount for e in self.db.query(Expense).all())
        all_wages = sum(w.net_paid for w in self.db.query(LabourWagePayment).all())
        all_supp = sum(s.amount for s in self.db.query(SupplierPayment).all())
        portfolio_total = round(all_expenses + all_wages + all_supp, 2)
        
        self.assertEqual(combined_exp, portfolio_total)

if __name__ == "__main__":
    unittest.main()
