# GraahakSaarthi — Official RAG Source Registry (`RAG_SOURCE_REGISTRY.md`)

All retrieval outputs are grounded strictly in verified Indian government statutes, rules, regulatory guidelines, and official consumer grievance portals tracked in the MySQL `rag_sources` table and `ai-service/`.

| Source ID | Title | Authority | Official URL | Verified Date | Chunks |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `CPA_2019` | Consumer Protection Act, 2019 (Act No. 35 of 2019) | Dept. of Consumer Affairs, Govt. of India | `https://consumeraffairs.gov.in/pages/consumer-protection-acts` | `2026-12-06` | `374` |
| `ECOMMERCE_RULES_2020` | Consumer Protection (E-Commerce) Rules, 2020 | Dept. of Consumer Affairs | `https://consumeraffairs.gov.in/pages/consumer-protection-acts` | `2026-12-06` | `1` |
| `CCPA_DARK_PATTERNS_2023` | Guidelines for Prevention & Regulation of Dark Patterns, 2023 | CCPA | `https://consumeraffairs.gov.in/` | `2026-12-06` | `1` |
| `NCH_PORTAL` | National Consumer Helpline (1915) | Dept. of Consumer Affairs | `https://consumerhelpline.gov.in/` | `2026-12-06` | `1` |
| `E_JAGRITI_PORTAL` | e-Jagriti Consumer Commission Portal | Dept. of Consumer Affairs / NCDRC | `https://e-jagriti.gov.in/` | `2026-12-06` | `1` |
| `RBI_RBIOS_2026` | Reserve Bank - Integrated Ombudsman Scheme, 2026 | Reserve Bank of India | `https://cms.rbi.org.in/` | `2026-12-06` | `1` |
| `IRDAI_BIMA_BHAROSA` | IRDAI Bima Bharosa & Policyholders' Regulations, 2024 | IRDAI | `https://bimabharosa.irdai.gov.in/` | `2026-12-06` | `1` |
| `TRAI_GRIEVANCE` | TRAI Consumer Complaint Centre & Appellate Mechanism | TRAI | `https://trai.gov.in/consumer-info/telecom/grievance-redressal-mechanism` | `2026-12-06` | `1` |
| `FSSAI_FOOD_GRIEVANCE` | FSSAI FoSCoS Consumer Food Safety Portal | FSSAI | `https://foscos.fssai.gov.in/consumergrievance/` | `2026-12-06` | `1` |
| `CYBERCRIME_1930` | National Cyber Crime Reporting Portal & Helpline 1930 | MHA / I4C | `https://www.cybercrime.gov.in/` | `2026-12-06` | `1` |

**Total Indexed Vector & Lexical Chunks:** **377** (`374` CPA 2019 PDF chunks + `3` verified regulatory summary chunks).  
Searchable live via `GET /api/sources/search` and the [Legal Knowledge Base](/legal) UI.
