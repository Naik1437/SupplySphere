from typing import Annotated
from fastapi import Depends, FastAPI
from pydantic import Field
from .common import Input, internal

app = FastAPI(title="SupplySphere Planning")
Nonnegative = Annotated[float, Field(ge=0, le=10**12)]

class Material(Input):
    itemId: Annotated[str, Field(min_length=1, max_length=100)]
    perUnit: Annotated[int, Field(gt=0, le=1_000_000)]
    available: Nonnegative
    incoming: Nonnegative = 0
    safetyStock: Nonnegative = 0
    leadDays: Annotated[int, Field(ge=0, le=365)] = 0
    averageDailyDemand: Nonnegative = 0

class Plan(Input):
    units: Annotated[int, Field(gt=0, le=1_000_000)]
    minutesPerUnit: Annotated[int, Field(gt=0, le=1_000_000)]
    availableMinutes: Annotated[int, Field(ge=0, le=1_000_000)]
    demandHistory: Annotated[list[Nonnegative], Field(max_length=12)]
    materials: Annotated[list[Material], Field(min_length=1, max_length=50)]

def calculate(plan: Plan):
    history = plan.demandHistory[-3:]
    demand = round(sum(history) / len(history), 2) if history else None
    rows = []
    for material in plan.materials:
        gross = plan.units * material.perUnit
        rows.append({
            "itemId": material.itemId, "gross": gross, "available": material.available,
            "incoming": material.incoming,
            "shortage": max(0, gross - material.available - material.incoming),
            "reorderPoint": material.leadDays * material.averageDailyDemand + material.safetyStock,
        })
    used = plan.units * plan.minutesPerUnit
    return {
        "materials": rows, "shortages": [row for row in rows if row["shortage"]],
        "nextPeriodForecast": demand,
        "requiredMinutes": used, "availableMinutes": plan.availableMinutes,
        "capacityShortfallMinutes": max(0, used - plan.availableMinutes),
        "assumptions": [
            "Quantities use item base units and subtract existing reservations.",
            "Incoming includes only approved or acknowledged outstanding quantities due within seven days.",
            "Reorder uses thirty-day observed consumption divided by thirty and configured supplier lead time.",
            "Forecast is the average of up to three completed weekly dispatch buckets.",
            "Capacity assumes one line and constant minutes per unit."
        ],
    }

@app.get("/health")
def health():
    return {"ok": True, "service": "planning"}

@app.post("/v1/plan", dependencies=[Depends(internal)])
def plan(input_data: Plan):
    return calculate(input_data)
