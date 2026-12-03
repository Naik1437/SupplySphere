from datetime import UTC, datetime, timedelta
from time import perf_counter

import pytest
from fastapi.testclient import TestClient

from . import analytics, planning

key = "test-service-" + "x" * 32
headers = {"x-service-token": key}
now = datetime(2026, 12, 3, tzinfo=UTC)
plan = {
    "units": 8, "minutesPerUnit": 20, "availableMinutes": 120, "demandHistory": [10,20,30,40],
    "materials": [{"itemId": "BR", "perUnit": 3, "available": 10, "incoming": 4,
                   "safetyStock": 2, "leadDays": 5, "averageDailyDemand": 3}]
}

@pytest.fixture(autouse=True)
def configure(monkeypatch):
    monkeypatch.setenv("SERVICE_TOKEN", key)

def test_mrp_reorder_forecast_capacity():
    out = TestClient(planning.app).post("/v1/plan", json=plan, headers=headers)
    assert out.status_code == 200
    data = out.json()
    row = data["materials"][0]
    assert {k: row[k] for k in ("itemId", "gross", "available", "incoming", "shortage", "reorderPoint")} == {
        "itemId": "BR", "gross": 24, "available": 10.0, "incoming": 4.0, "shortage": 10.0, "reorderPoint": 17.0}
    assert data["shortages"] == data["materials"]
    assert row["belowReorderPoint"] is True
    assert row["suggestedOrder"] == {"quantity": 12, "orderByDay": 0, "lateByDays": 5}
    assert data["nextPeriodForecast"] == 30
    assert data["capacityShortfallMinutes"] == 40

def test_validation_and_credentials():
    c = TestClient(planning.app)
    assert c.post("/v1/plan", json=plan).status_code == 401
    assert c.post("/v1/plan", json={**plan,"units":0}, headers=headers).status_code == 422
    assert c.post("/v1/plan", json={**plan,"availableMinutes":-1}, headers=headers).status_code == 422
    assert c.post("/v1/plan", json={**plan,"demandHistory":[], "materials":[{**plan["materials"][0],"available":100}]}, headers=headers).json()["shortages"] == []

def test_planning_benchmark():
    item = planning.Plan.model_validate(plan)
    start = perf_counter()
    for _ in range(2000):
        assert planning.calculate(item)["shortages"][0]["shortage"] == 10
    elapsed = perf_counter() - start
    print(f"planning: 2000 calculations in {elapsed:.4f}s")
    assert elapsed < 5

def test_supplier_performance_and_inventory_age():
    c = TestClient(analytics.app)
    rows = [{"supplierId":"S1","receivedAt":now.isoformat(),"dueAt":(now+timedelta(days=1)).isoformat(),"quantity":6,"accepted":True},
            {"supplierId":"S1","receivedAt":now.isoformat(),"dueAt":(now-timedelta(days=1)).isoformat(),"quantity":4,"accepted":False}]
    assert c.post("/v1/supplier-performance", json={"rows":rows}, headers=headers).json() == [
        {"supplierId":"S1","receivedUnits":10,"onTimePercent":60,"acceptedPercent":60,"receipts":2,"averageDelayDays":0.5}]
    lots = [{"createdAt":(now-timedelta(days=age)).isoformat(),"unit":"ea","onHand":qty} for age,qty in [(30,2),(31,3),(62,5),(91,6)]]
    data = c.post("/v1/inventory-aging", json={"asOf":now.isoformat(),"rows":lots}, headers=headers)
    assert data.json() == [{"unit":"ea","buckets":{"0–30":2,"31–60":3,"61–90":5,"91+":6}}]

def test_yield_fulfillment_downtime():
    c = TestClient(analytics.app)
    rows = {"rows":[{"quantity":10,"output":8,"dispatched":True,"downtimeMin":30},
                    {"quantity":4,"output":None,"dispatched":False,"downtimeMin":0}]}
    assert c.post("/v1/production-yield", json=rows, headers=headers).json() == {"planned":10,"output":8,"yieldPercent":80,"scrap":0,"scrapPercent":0}
    assert c.post("/v1/fulfillment", json=rows, headers=headers).json() == {"orders":2,"shipped":1,"open":1,"fulfillmentPercent":50}
    assert c.post("/v1/downtime", json=rows, headers=headers).json() == {"downtimeMinutes":30,"affectedOrders":1,"byReason":[]}
    assert c.post("/v1/production-yield", json={"rows":[]}, headers=headers).json()["yieldPercent"] is None
    assert c.post("/v1/downtime", json=rows, headers={"x-service-token":"wrong"}).status_code == 401
    rows["rows"][0]["downtimeMin"] = -1
    assert c.post("/v1/downtime", json=rows, headers=headers).status_code == 422


def material(**overrides):
    base = {"itemId": "M", "perUnit": 2, "available": 0, "incoming": 0, "safetyStock": 0, "leadDays": 0, "averageDailyDemand": 0}
    return {**base, **overrides}

def run(materials, **overrides):
    body = {"units": 10, "minutesPerUnit": 5, "availableMinutes": 100, "demandHistory": [], "materials": materials, **overrides}
    out = TestClient(planning.app).post("/v1/plan", json=body, headers=headers)
    assert out.status_code == 200, out.text
    return out.json()

def test_time_phased_coverage_and_suggested_order():
    row = run([material(available=5, schedule=[{"day": 3, "quantity": 5}, {"day": 9, "quantity": 20}], leadDays=4, safetyStock=3)], needByDay=10)["materials"][0]
    assert row["incoming"] == 25 and row["shortage"] == 0
    assert row["firstCoveredDay"] == 9            # 5 + 5 < 20 until the day-9 delivery arrives
    assert row["suggestedOrder"] is None          # 5 on hand + 25 incoming covers 20 gross plus 3 safety stock

def test_late_supplier_is_flagged():
    row = run([material(available=0, leadDays=7)], needByDay=2)["materials"][0]
    assert row["shortage"] == 20
    assert row["suggestedOrder"] == {"quantity": 20, "orderByDay": 0, "lateByDays": 5}

def test_safety_stock_is_restored_by_the_suggested_order():
    row = run([material(available=20, safetyStock=8)])["materials"][0]
    assert row["shortage"] == 0
    assert row["suggestedOrder"]["quantity"] == 8

def test_nothing_to_order_when_stock_and_incoming_cover_the_plan():
    row = run([material(available=50, safetyStock=5, averageDailyDemand=1, leadDays=3)])["materials"][0]
    assert row["suggestedOrder"] is None and row["firstCoveredDay"] == 0
    assert row["coverDays"] == 50.0 and row["belowReorderPoint"] is False

def test_schedule_and_total_must_agree():
    body = {"units": 1, "minutesPerUnit": 1, "availableMinutes": 1, "demandHistory": [],
            "materials": [material(incoming=7, schedule=[{"day": 1, "quantity": 5}])]}
    assert TestClient(planning.app).post("/v1/plan", json=body, headers=headers).status_code == 422
    body["materials"] = [material(schedule=[{"day": 31, "quantity": 5}])]
    assert TestClient(planning.app).post("/v1/plan", json=body, headers=headers).status_code == 422

def test_forecast_methods_and_backtest():
    f = planning.forecast([10, 20, 30, 40])
    assert f["value"] == 30 and f["periodsUsed"] == 3
    assert f["trendValue"] == 50                  # perfectly linear history extends to the next point
    assert f["backtestMapePercent"] == 50.0       # predicted 20 against an actual of 40
    assert planning.forecast([])["value"] is None
    assert planning.forecast([7, 7])["trendValue"] is None
    flat = planning.forecast([5, 5, 5, 5, 5])
    assert flat["backtestMapePercent"] == 0 and flat["trendValue"] == 5

def test_capacity_metrics():
    out = run([material(available=100)], units=10, minutesPerUnit=12, availableMinutes=100)
    assert out["requiredMinutes"] == 120 and out["capacityShortfallMinutes"] == 20
    assert out["capacityUtilizationPercent"] == 120.0 and out["maxUnitsInCapacity"] == 8
    zero = run([material(available=100)], availableMinutes=0)
    assert zero["capacityUtilizationPercent"] is None and zero["maxUnitsInCapacity"] == 0

def test_planning_rejects_bad_numbers_and_unknown_fields():
    c = TestClient(planning.app)
    for patch in ({"needByDay": 31}, {"minutesPerUnit": 0}, {"unexpected": 1}, {"materials": []},
                  {"materials": [material(perUnit=0)]}, {"materials": [material(available=-1)]}, {"demandHistory": [1.0] * 13}):
        assert c.post("/v1/plan", json={**plan, **patch}, headers=headers).status_code == 422, patch

def test_planning_scales_to_the_maximum_material_list():
    many = [material(itemId=f"M{i}", available=i, schedule=[{"day": i % 30, "quantity": 3}]) for i in range(50)]
    start = perf_counter()
    for _ in range(200):
        out = planning.calculate(planning.Plan.model_validate({**plan, "materials": many}))
    elapsed = perf_counter() - start
    print(f"planning: 200 plans of 50 materials in {elapsed:.4f}s")
    assert len(out["materials"]) == 50 and elapsed < 5

def test_supplier_delay_and_rejections():
    c = TestClient(analytics.app)
    rows = [{"supplierId":"S2","receivedAt":(now+timedelta(days=3)).isoformat(),"dueAt":now.isoformat(),"quantity":5,"accepted":True},
            {"supplierId":"S2","receivedAt":now.isoformat(),"dueAt":now.isoformat(),"quantity":5,"accepted":False}]
    out = c.post("/v1/supplier-performance", json={"rows": rows}, headers=headers).json()
    assert out == [{"supplierId":"S2","receivedUnits":10,"onTimePercent":50,"acceptedPercent":50,"receipts":2,"averageDelayDays":1.5}]
    assert c.post("/v1/supplier-performance", json={"rows": []}, headers=headers).json() == []
    naive = [{**rows[0], "receivedAt": "2026-12-03T00:00:00"}]
    assert c.post("/v1/supplier-performance", json={"rows": naive}, headers=headers).status_code == 422

def test_scrap_and_downtime_reasons():
    c = TestClient(analytics.app)
    rows = [{"quantity":10,"output":8,"dispatched":True,"downtimeMin":50,"scrap":2},
            {"quantity":10,"output":9,"dispatched":False,"downtimeMin":0,"scrap":1}]
    events = [{"reason":"Tool change","minutes":20}, {"reason":"tool change ","minutes":10}, {"reason":"Power cut","minutes":20}]
    assert c.post("/v1/production-yield", json={"rows": rows}, headers=headers).json() == {"planned":20,"output":17,"yieldPercent":85,"scrap":3,"scrapPercent":15}
    down = c.post("/v1/downtime", json={"rows": rows, "events": events}, headers=headers).json()
    assert down["downtimeMinutes"] == 50
    assert down["byReason"] == [{"reason":"tool change","minutes":30,"events":2}, {"reason":"power cut","minutes":20,"events":1}]
    assert c.post("/v1/fulfillment", json={"rows": rows}, headers=headers).json()["open"] == 1

def test_analytics_validation_and_limits():
    c = TestClient(analytics.app)
    assert c.post("/v1/fulfillment", json={"rows": [], "unexpected": 1}, headers=headers).status_code == 422
    assert c.post("/v1/inventory-aging", json={"asOf": now.isoformat(), "rows": [{"createdAt": now.isoformat(), "unit":"ea","onHand": -1}]}, headers=headers).status_code == 422
    assert c.post("/v1/inventory-aging", json={"asOf": now.isoformat(), "rows": []}, headers=headers).json() == []
    too_many = {"rows": [{"quantity":1,"output":None,"dispatched":False,"downtimeMin":0}] * 10001}
    assert c.post("/v1/fulfillment", json=too_many, headers=headers).status_code == 422
    for path in ("/v1/supplier-performance", "/v1/inventory-aging", "/v1/production-yield", "/v1/fulfillment", "/v1/downtime"):
        assert c.post(path, json={"rows": []}).status_code == 401

def test_future_dated_lots_do_not_age_negatively():
    c = TestClient(analytics.app)
    lots = [{"createdAt": (now + timedelta(days=5)).isoformat(), "unit":"ea","onHand": 4}]
    assert c.post("/v1/inventory-aging", json={"asOf": now.isoformat(), "rows": lots}, headers=headers).json()[0]["buckets"]["0–30"] == 4

def test_analytics_benchmark():
    c = analytics
    rows = [analytics.Work.model_validate({"quantity": 10, "output": 9, "dispatched": i % 2 == 0, "downtimeMin": i % 7, "scrap": 1}) for i in range(10000)]
    data = analytics.WorkRows(rows=rows)
    start = perf_counter()
    for _ in range(20):
        analytics.production(data); analytics.fulfillment(data)
    elapsed = perf_counter() - start
    print(f"analytics: 20 passes over 10,000 work orders in {elapsed:.4f}s")
    assert elapsed < 5 and c.production(data)["scrap"] == 10000


def test_need_by_shortage_with_late_receipt_and_grouped_aging():
    material = planning.Material(itemId="raw", perUnit=3, available=37,
                                 schedule=[planning.Receipt(day=1, quantity=40)])
    plan = planning.Plan(units=24, needByDay=0, availableMinutes=480, minutesPerUnit=5,
                         demandHistory=[], materials=[material])
    result = planning.calculate(plan)
    assert result["shortages"][0]["needByShortage"] == 35
    assert result["materials"][0]["shortage"] == 0
    assert result["materials"][0]["firstCoveredDay"] == 1

    rows = [{"createdAt":now.isoformat(),"unit":"g","onHand":1000},
            {"createdAt":now.isoformat(),"unit":"ea","onHand":3}]
    answer = TestClient(analytics.app).post("/v1/inventory-aging", json={"asOf":now.isoformat(),"rows":rows}, headers=headers)
    assert answer.status_code == 200
    assert [(row["unit"],row["buckets"]["0–30"]) for row in answer.json()] == [("ea",3),("g",1000)]
