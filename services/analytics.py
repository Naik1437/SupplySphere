from collections import defaultdict
from typing import Annotated

from fastapi import Depends, FastAPI
from pydantic import AwareDatetime, Field

from .common import Input, internal

app = FastAPI(title="SupplySphere Operations Analytics")
Count = Annotated[int, Field(ge=0, le=10**12)]

class Receipt(Input):
    supplierId: str
    dueAt: AwareDatetime
    receivedAt: AwareDatetime
    quantity: Count
    accepted: bool

class Lot(Input):
    createdAt: AwareDatetime
    onHand: Count
    unit: Annotated[str, Field(min_length=1, max_length=100)]

class Work(Input):
    quantity: Count
    output: Count | None
    dispatched: bool
    downtimeMin: Count
    scrap: Count = 0

class DowntimeEvent(Input):
    reason: Annotated[str, Field(min_length=1, max_length=500)]
    minutes: Count

class Receipts(Input):
    rows: Annotated[list[Receipt], Field(max_length=10000)]

class Lots(Input):
    asOf: AwareDatetime
    rows: Annotated[list[Lot], Field(max_length=10000)]

class WorkRows(Input):
    rows: Annotated[list[Work], Field(max_length=10000)]

class DowntimeRows(WorkRows):
    events: Annotated[list[DowntimeEvent], Field(max_length=10000)] = []

def percentage(numerator: int, denominator: int):
    return round(100 * numerator / denominator, 2) if denominator else None

@app.get("/health")
def health():
    return {"ok": True, "service": "analytics"}

@app.post("/v1/supplier-performance", dependencies=[Depends(internal)])
def suppliers(data: Receipts):
    totals = defaultdict(lambda: [0, 0, 0, 0, 0])
    for row in data.rows:
        total = totals[row.supplierId]
        total[0] += row.quantity
        total[1] += row.quantity if row.receivedAt <= row.dueAt else 0
        total[2] += row.quantity if row.accepted else 0
        total[3] += max(0, (row.receivedAt - row.dueAt).days)
        total[4] += 1
    return [{"supplierId": key, "receivedUnits": a, "onTimePercent": percentage(b, a),
             "acceptedPercent": percentage(c, a), "receipts": n,
             "averageDelayDays": round(delay / n, 2)} for key, (a, b, c, delay, n) in sorted(totals.items())]

@app.post("/v1/inventory-aging", dependencies=[Depends(internal)])
def aging(data: Lots):
    groups = defaultdict(lambda: {"0–30": 0, "31–60": 0, "61–90": 0, "91+": 0})
    for row in data.rows:
        age = max(0, (data.asOf - row.createdAt).days)
        key = "0–30" if age <= 30 else "31–60" if age <= 60 else "61–90" if age <= 90 else "91+"
        groups[row.unit][key] += row.onHand
    return [{"unit": unit, "buckets": buckets} for unit, buckets in sorted(groups.items())]

@app.post("/v1/production-yield", dependencies=[Depends(internal)])
def production(data: WorkRows):
    complete = [row for row in data.rows if row.output is not None]
    planned = sum(row.quantity for row in complete)
    actual = sum(row.output or 0 for row in complete)
    scrap = sum(row.scrap for row in complete)
    return {"planned": planned, "output": actual, "yieldPercent": percentage(actual, planned),
            "scrap": scrap, "scrapPercent": percentage(scrap, actual + scrap)}

@app.post("/v1/fulfillment", dependencies=[Depends(internal)])
def fulfillment(data: WorkRows):
    shipped = sum(row.dispatched for row in data.rows)
    return {"orders": len(data.rows), "shipped": shipped, "open": len(data.rows) - shipped,
            "fulfillmentPercent": percentage(shipped, len(data.rows))}

@app.post("/v1/downtime", dependencies=[Depends(internal)])
def downtime(data: DowntimeRows):
    total = sum(row.downtimeMin for row in data.rows)
    reasons = defaultdict(lambda: [0, 0])
    for event in data.events:
        reasons[event.reason.strip().lower()][0] += event.minutes
        reasons[event.reason.strip().lower()][1] += 1
    by_reason = [{"reason": key, "minutes": minutes, "events": count}
                 for key, (minutes, count) in sorted(reasons.items(), key=lambda kv: (-kv[1][0], kv[0]))]
    return {"downtimeMinutes": total, "affectedOrders": sum(row.downtimeMin > 0 for row in data.rows), "byReason": by_reason}
