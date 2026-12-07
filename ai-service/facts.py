import re
from typing import Dict, List, Optional

FORUM_BY_CLAIM = [
    (
        5_000_000,
        "District Consumer Disputes Redressal Commission",
        "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021, Rule 3 (G.S.R. 912(E), dated 30.12.2021)",
    ),
    (
        20_000_000,
        "State Consumer Disputes Redressal Commission",
        "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021, Rule 4 (G.S.R. 912(E), dated 30.12.2021)",
    ),
    (
        float("inf"),
        "National Consumer Disputes Redressal Commission (NCDRC)",
        "Consumer Protection (Jurisdiction of the District Commission, the State Commission and the National Commission) Rules, 2021, Rule 5 (G.S.R. 912(E), dated 30.12.2021)",
    ),
]

LIMITATION_NOTE = (
    "2 years from the date on which the cause of action has arisen "
    "(Consumer Protection Act, 2019, Section 69(1); delay may be condoned "
    "for sufficient cause recorded in writing under Section 69(2))."
)

FEES = [
    (500_000, 0, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Up to Rs. 5 Lakh: Nil"),
    (1_000_000, 200, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 5 Lakh up to Rs. 10 Lakh: Rs. 200"),
    (2_000_000, 400, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 10 Lakh up to Rs. 20 Lakh: Rs. 400"),
    (5_000_000, 1000, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 20 Lakh up to Rs. 50 Lakh: Rs. 1,000"),
    (10_000_000, 2000, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 50 Lakh up to Rs. 1 Crore: Rs. 2,000"),
    (20_000_000, 2500, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 1 Crore up to Rs. 2 Crore: Rs. 2,500"),
    (50_000_000, 3000, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 2 Crore up to Rs. 5 Crore: Rs. 3,000"),
    (100_000_000, 4000, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 5 Crore up to Rs. 10 Crore: Rs. 4,000"),
    (float("inf"), 5000, "Consumer Protection (Consumer Disputes Redressal Commissions) Rules, 2020, Rule 7 — Above Rs. 10 Crore: Rs. 5,000"),
]

LAST_VERIFIED = "2026-12-06"


def get_forum(amount_inr: float) -> Dict[str, str]:
    if amount_inr < 0:
        raise ValueError("Claim amount cannot be negative.")
    for max_claim, forum, source in FORUM_BY_CLAIM:
        if amount_inr <= max_claim:
            return {"forum": forum, "source": source}
    return {"forum": FORUM_BY_CLAIM[-1][1], "source": FORUM_BY_CLAIM[-1][2]}


def get_fee(amount_inr: float) -> Dict[str, object]:
    if amount_inr < 0:
        raise ValueError("Claim amount cannot be negative.")
    for max_claim, fee, source in FEES:
        if amount_inr <= max_claim:
            return {"fee_inr": fee, "source": source}
    return {"fee_inr": FEES[-1][1], "source": FEES[-1][2]}


def parse_inr_amounts(text: str) -> List[float]:
    """Extract INR amounts like 'Rs. 3,50,000', '45 lakh', or '1.2 Crore'."""
    if not text:
        return []
    amounts: List[float] = []

    for m in re.finditer(r"(?:rs\.?|inr|₹)?\s*(\d+(?:\.\d+)?)\s*(lakh|lac|lakhs|crore|crores|cr)\b", text, re.I):
        num = float(m.group(1))
        unit = m.group(2).lower()
        if unit.startswith("lak") or unit == "lac":
            amounts.append(num * 100_000)
        else:
            amounts.append(num * 10_000_000)

    for m in re.finditer(
        r"(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.\d+)?)(?!\s*(?:lakh|lac|lakhs|crore|crores|cr)\b)",
        text,
        re.I,
    ):
        raw = m.group(1).replace(",", "")
        try:
            val = float(raw)
            if val >= 100:
                amounts.append(val)
        except ValueError:
            pass

    seen = set()
    unique: List[float] = []
    for a in amounts:
        if a not in seen:
            seen.add(a)
            unique.append(a)
    return unique


def compute_deterministic_facts(text: str = "", explicit_amount_inr: Optional[float] = None) -> List[Dict[str, object]]:
    """
    Calculate verified Consumer Commission jurisdiction (Rules, 2021), statutory filing fee (Rules, 2020),
    and CPA 2019 Section 69 limitation period from explicit consideration or monetary amounts mentioned in text.
    """
    amounts = parse_inr_amounts(text or "")
    if explicit_amount_inr is not None:
        try:
            val = float(explicit_amount_inr)
            if val > 0 and val not in amounts:
                amounts.insert(0, val)
        except (TypeError, ValueError):
            pass

    facts: List[Dict[str, object]] = []
    for amt in amounts[:3]:
        forum_info = get_forum(amt)
        fee_info = get_fee(amt)
        fee_inr = int(fee_info["fee_inr"])
        fee_display = "Nil (Rs. 0)" if fee_inr == 0 else f"Rs. {fee_inr:,}"
        facts.append({
            "amount_inr": amt,
            "forum": forum_info["forum"],
            "forum_source": forum_info["source"],
            "fee_inr": fee_inr,
            "fee_display": fee_display,
            "fee_source": fee_info["source"],
            "limitation": LIMITATION_NOTE,
            "last_verified": LAST_VERIFIED,
        })
    return facts
