"""
Verified Official Indian Consumer Law Supplementary Knowledge Chunks & Hinglish/Hindi Terms.
Supplements the primary 374-chunk Consumer Protection Act, 2019 corpus.
"""

HINGLISH_LEGAL_EXPANSIONS = {
    "wapas": "refund return",
    "paise": "money payment refund amount",
    "kharaab": "defective defect faulty damage",
    "kharab": "defective defect faulty damage",
    "nakli": "counterfeit spurious unfair trade practice",
    "dhokha": "fraud misrepresentation unfair trade practice",
    "shikayat": "complaint grievance redressal",
    "garanti": "warranty guarantee repair replacement",
    "bill": "invoice tax invoice receipt",
    "nahi": "not refused denied",
    "mana": "refused rejected denied",
    "delivery": "delivery courier dispatch",
    "samadhan": "resolution redressal",
    "upaay": "remedy relief",
    "upbhokta": "consumer",
}

SUPPLEMENTARY_OFFICIAL_CHUNKS = [
    {
        "id": "ECOM2020-R04-U01",
        "text": (
            "Consumer Protection (E-Commerce) Rules, 2020 — Duties of E-Commerce Entities: "
            "Every e-commerce entity must appoint a Grievance Officer for consumer grievance redressal, "
            "display their name, contact details, and designation on the platform, acknowledge receipt of any consumer "
            "complaint within 48 hours, and redress the complaint within 1 month from the date of receipt."
        ),
        "metadata": {
            "act": "Consumer Protection (E-Commerce) Rules, 2020",
            "chapter_number": "Rule 4",
            "chapter_name": "Duties of E-Commerce Entities",
            "section_number": "4(4)-4(5)",
            "section_title": "Grievance Officer & 48h/1-Month Redressal Window",
            "unit_label": "Rule 4(4)-(5)",
            "official_url": "https://consumeraffairs.gov.in/pages/consumer-protection-acts",
            "authority": "Department of Consumer Affairs, Government of India",
            "verified_date": "2026-12-06",
            "content": (
                "Under Rule 4(4) and 4(5) of the Consumer Protection (E-Commerce) Rules, 2020, every e-commerce entity "
                "must establish an adequate grievance redressal mechanism, appoint a Grievance Officer, acknowledge any "
                "consumer complaint within 48 hours, and resolve it within one month from receipt."
            ),
        },
    },
    {
        "id": "CCPA2023-DP-U01",
        "text": (
            "CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023: Prohibits unfair design practices "
            "by platforms including False Urgency, Basket Sneaking, Confirm Shaming, Forced Action, Subscription Trap, "
            "Interface Interference, Bait and Switch, Drip Pricing, Disguised Advertisement, and Nagging."
        ),
        "metadata": {
            "act": "CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023",
            "chapter_number": "Annexure 1",
            "chapter_name": "Specified Dark Patterns",
            "section_number": "Guidelines 2023",
            "section_title": "False Urgency, Basket Sneaking, Subscription Trap & Drip Pricing",
            "unit_label": "CCPA Dark Patterns 2023",
            "official_url": "https://consumeraffairs.gov.in/",
            "authority": "Central Consumer Protection Authority (CCPA)",
            "verified_date": "2026-12-06",
            "content": (
                "Specified dark patterns under the CCPA Guidelines, 2023 include: False Urgency (false limited time/stock claims), "
                "Basket Sneaking (adding unconsented items/charity/fees at checkout), Subscription Trap (making cancellation obscure/complex), "
                "Drip Pricing (revealing mandatory fees late in checkout), and Interface Interference (manipulative UI highlighting)."
            ),
        },
    },
    {
        "id": "NCH-EJAGRITI-GUIDE-U01",
        "text": (
            "Difference between National Consumer Helpline (NCH) and e-Jagriti: NCH (1915 / consumerhelpline.gov.in) "
            "is a Government of India pre-litigation grievance assistance channel. e-Jagriti (e-jagriti.gov.in) is the "
            "official digital filing and case lifecycle portal for District, State, and National Consumer Commissions."
        ),
        "metadata": {
            "act": "Official Consumer Redressal Platforms Guidance",
            "chapter_number": "Platforms",
            "chapter_name": "NCH vs e-Jagriti",
            "section_number": "CPA 2019 Sec 34/47/58",
            "section_title": "NCH Pre-Litigation vs e-Jagriti Commission Filing",
            "unit_label": "Official Platform Role",
            "official_url": "https://e-jagriti.gov.in/",
            "authority": "Department of Consumer Affairs & NCDRC",
            "verified_date": "2026-12-06",
            "content": (
                "NCH helps consumers register pre-litigation grievances against brands/sellers by calling 1915 or using "
                "consumerhelpline.gov.in. e-Jagriti (e-jagriti.gov.in) handles formal quasi-judicial complaints before District, "
                "State, and National Consumer Commissions. NCH is not a mandatory legal prerequisite before approaching a Consumer Commission."
            ),
        },
    },
]
