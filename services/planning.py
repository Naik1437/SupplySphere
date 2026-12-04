import math
from typing import Annotated

from fastapi import Depends, FastAPI
from pydantic import Field, model_validator

from .common import Input, internal

app = FastAPI(title="SupplySphere Planning")
Nonnegative = Annotated[float, Field(ge=0, le=10**12)]
HORIZON_DAYS = 30


class Receipt(Input):
    """A scheduled inbound quantity, `day` days from today."""
    day: Annotated[int, Field(ge=0, le=HORIZON_DAYS)]
    quantity: Nonnegative


class Material(Input):
    itemId: Annotated[str, Field(min_length=1, max_length=100)]
    perUnit: Annotated[int, Field(gt=0, le=1_000_000)]
    available: Nonnegative
    incoming: Nonnegative = 0
    schedule: Annotated[list[Receipt], Field(max_length=200)] = []
    safetyStock: Nonnegative = 0
    leadDays: Annotated[int, Field(ge=0, le=365)] = 0
    averageDailyDemand: Nonnegative = 0

    @model_validator(mode="after")
    def reconcile_incoming(self):
        # A dated schedule is authoritative; a bare total is treated as arriving within the horizon.
        scheduled = sum(r.quantity for r in self.schedule)
        if self.schedule and self.incoming not in (0, scheduled):
            raise ValueError("incoming must equal the scheduled receipts when a schedule is given")
        if self.schedule:
            self.incoming = scheduled
        return self


class Plan(Input):
    units: Annotated[int, Field(gt=0, le=1_000_000)]
    minutesPerUnit: Annotated[int, Field(gt=0, le=1_000_000)]
    availableMinutes: Annotated[int, Field(ge=0, le=1_000_000)]
    needByDay: Annotated[int, Field(ge=0, le=HORIZON_DAYS)] = 0
    demandHistory: Annotated[list[Nonnegative], Field(max_length=12)]
    materials: Annotated[list[Material], Field(min_length=1, max_length=50)]


def forecast(history: list[float]):
    """Moving-average baseline (last three periods) with a least-squares trend and an in-sample backtest."""
    recent = history[-3:]
    baseline = round(sum(recent) / len(recent), 2) if recent else None
    trend = None
    if len(history) >= 3:
        n = len(history)
        x_mean, y_mean = (n - 1) / 2, sum(history) / n
        denominator = sum((i - x_mean) ** 2 for i in range(n))
        slope = sum((i - x_mean) * (y - y_mean) for i, y in enumerate(history)) / denominator
        trend = round(max(0.0, y_mean + slope * (n - x_mean)), 2)
    errors = []
    for i in range(3, len(history)):
        if history[i] > 0:
            predicted = sum(history[i - 3:i]) / 3
            errors.append(abs(predicted - history[i]) / history[i])
    return {
        "method": "moving-average-3", "value": baseline, "trendValue": trend,
        "periodsUsed": len(recent),
        "backtestMapePercent": round(100 * sum(errors) / len(errors), 2) if errors else None,
    }


def material_row(plan: Plan, material: Material):
    gross = plan.units * material.perUnit
    position = material.available - gross
    first_covered = None
    if position >= 0:
        first_covered = 0
    else:
        for receipt in sorted(material.schedule, key=lambda r: r.day):
            position += receipt.quantity
            if position >= 0:
                first_covered = receipt.day
                break
        undated = material.incoming and not material.schedule
        if first_covered is None and undated and material.available + material.incoming >= gross:
            first_covered = HORIZON_DAYS
    shortage = max(0, gross - material.available - material.incoming)
    on_time = sum(receipt.quantity for receipt in material.schedule if receipt.day <= plan.needByDay)
    if not material.schedule and plan.needByDay == HORIZON_DAYS:
        on_time = material.incoming
    need_by_shortage = max(0, gross - material.available - on_time)
    reorder_point = material.leadDays * material.averageDailyDemand + material.safetyStock
    order_quantity = max(0, math.ceil(gross + material.safetyStock - material.available - material.incoming))
    row = {
        "itemId": material.itemId, "gross": gross, "available": material.available,
        "incoming": material.incoming, "shortage": shortage, "needByShortage": need_by_shortage, "reorderPoint": reorder_point,
        "belowReorderPoint": material.available + material.incoming < reorder_point,
        "coverDays": round(material.available / material.averageDailyDemand, 1) if material.averageDailyDemand else None,
        "firstCoveredDay": first_covered,
        "suggestedOrder": None,
    }
    if order_quantity:
        row["suggestedOrder"] = {
            "quantity": order_quantity,
            "orderByDay": max(0, plan.needByDay - material.leadDays),
            "lateByDays": max(0, material.leadDays - plan.needByDay),
        }
    return row


def calculate(plan: Plan):
    rows = [material_row(plan, material) for material in plan.materials]
    used = plan.units * plan.minutesPerUnit
    return {
        "materials": rows, "shortages": [row for row in rows if row["needByShortage"]],
        "nextPeriodForecast": forecast(plan.demandHistory)["value"],
        "forecast": forecast(plan.demandHistory),
        "requiredMinutes": used, "availableMinutes": plan.availableMinutes,
        "capacityShortfallMinutes": max(0, used - plan.availableMinutes),
        "capacityUtilizationPercent": round(100 * used / plan.availableMinutes, 1) if plan.availableMinutes else None,
        "maxUnitsInCapacity": plan.availableMinutes // plan.minutesPerUnit,
        "needByDay": plan.needByDay,
        "assumptions": [
            "Quantities use item base units and subtract existing reservations.",
            "Gross requirement is units times BOM quantity and falls due on the need-by day.",
            "Incoming counts approved or acknowledged outstanding quantities due within thirty days, on their due day.",
            "Need-by shortage counts on-time inbound only. Horizon shortage counts all inbound; "
            "covered-by day shows when receipts close it.",
            "Suggested orders also restore safety stock and must be placed one lead time before the need-by day.",
            "Reorder point is observed thirty-day consumption per day times lead time plus safety stock.",
            "Forecast is the average of up to three completed weekly dispatch buckets; trend is a least-squares extension.",
            "Capacity assumes one line and constant minutes per unit.",
        ],
    }


@app.get("/health")
def health():
    return {"ok": True, "service": "planning"}


@app.post("/v1/plan", dependencies=[Depends(internal)])
def plan(input_data: Plan):
    return calculate(input_data)
