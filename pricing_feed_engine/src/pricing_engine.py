from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

CATEGORY_COMMISSION_RATES = {
    "Electronics": Decimal("0.08"),
    "Apparel": Decimal("0.12"),
    "Home & Office": Decimal("0.10"),
    "Accessories": Decimal("0.09"),
}

PROMO_CODES = {
    "WELCOME10": {"type": "percent", "value": Decimal("0.10"), "max_discount": Decimal("30.00")},
    "FLAT15": {"type": "fixed", "value": Decimal("15.00"), "min_subtotal": Decimal("75.00")},
}


def _round_money(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


@dataclass
class PriceBreakdown:
    unit_price: float
    quantity: int
    subtotal: float
    discount_amount: float
    final_customer_total: float
    commission_rate: float
    marketplace_commission: float
    seller_net_payout: float


def calculate_order_pricing(
    unit_price: float,
    quantity: int,
    category: str,
    promo_code: str | None = None,
) -> PriceBreakdown:
    if unit_price <= 0:
        raise ValueError("Unit price must be greater than 0")
    if not isinstance(quantity, int) or quantity <= 0:
        raise ValueError("Quantity must be a positive integer")
    if category not in CATEGORY_COMMISSION_RATES:
        raise ValueError(f"Unsupported marketplace category: {category}")

    price_dec = Decimal(str(unit_price))
    subtotal = price_dec * Decimal(quantity)
    discount = Decimal("0.00")

    if promo_code:
        code = promo_code.strip().upper()
        if code not in PROMO_CODES:
            raise ValueError(f"Invalid promotion code: {promo_code}")
        promo = PROMO_CODES[code]
        if promo["type"] == "percent":
            raw_discount = subtotal * promo["value"]
            discount = min(raw_discount, promo["max_discount"])
        elif promo["type"] == "fixed":
            if subtotal < promo["min_subtotal"]:
                raise ValueError(f"Promo {code} requires minimum subtotal of {promo['min_subtotal']}")
            discount = promo["value"]

    final_total = max(Decimal("0.00"), subtotal - discount)
    commission_rate = CATEGORY_COMMISSION_RATES[category]
    commission = final_total * commission_rate
    seller_payout = final_total - commission

    return PriceBreakdown(
        unit_price=_round_money(price_dec),
        quantity=quantity,
        subtotal=_round_money(subtotal),
        discount_amount=_round_money(discount),
        final_customer_total=_round_money(final_total),
        commission_rate=float(commission_rate),
        marketplace_commission=_round_money(commission),
        seller_net_payout=_round_money(seller_payout),
    )