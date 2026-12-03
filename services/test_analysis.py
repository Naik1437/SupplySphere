from datetime import datetime, timezone, timedelta
from time import perf_counter
import os
import pytest
from fastapi.testclient import TestClient
from . import analytics, planning

key = "test-service-" + "x" * 32
headers = {"x-service-token": key}
now = datetime(2026, 12, 3, tzinfo=timezone.utc)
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
    assert data["materials"] == [{"itemId":"BR","gross":24,"available":10.0,"incoming":4.0,"shortage":10.0,"reorderPoint":17.0}]
    assert data["shortages"] == data["materials"]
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
        {"supplierId":"S1","receivedUnits":10,"onTimePercent":60,"acceptedPercent":60}]
    lots = [{"createdAt":(now-timedelta(days=age)).isoformat(),"onHand":qty} for age,qty in [(30,2),(31,3),(62,5),(91,6)]]
    data = c.post("/v1/inventory-aging", json={"asOf":now.isoformat(),"rows":lots}, headers=headers)
    assert data.json() == {"0–30":2,"31–60":3,"61–90":5,"91+":6}

def test_yield_fulfillment_downtime():
    c = TestClient(analytics.app)
    rows = {"rows":[{"quantity":10,"output":8,"dispatched":True,"downtimeMin":30},
                    {"quantity":4,"output":None,"dispatched":False,"downtimeMin":0}]}
    assert c.post("/v1/production-yield", json=rows, headers=headers).json() == {"planned":10,"output":8,"yieldPercent":80}
    assert c.post("/v1/fulfillment", json=rows, headers=headers).json() == {"orders":2,"shipped":1,"fulfillmentPercent":50}
    assert c.post("/v1/downtime", json=rows, headers=headers).json() == {"downtimeMinutes":30,"affectedOrders":1}
    assert c.post("/v1/production-yield", json={"rows":[]}, headers=headers).json()["yieldPercent"] is None
    assert c.post("/v1/downtime", json=rows, headers={"x-service-token":"wrong"}).status_code == 401
    rows["rows"][0]["downtimeMin"] = -1
    assert c.post("/v1/downtime", json=rows, headers=headers).status_code == 422
