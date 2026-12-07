import os
from pathlib import Path
from PIL import Image, ImageDraw
import sys
import tempfile
import unittest

AI_DIR = Path(__file__).resolve().parent.parent
if str(AI_DIR) not in sys.path:
    sys.path.insert(0, str(AI_DIR))

from fastapi.testclient import TestClient  # noqa: E402

from document_processor import extract_entities_from_text, inspect_document_file  # noqa: E402
from facts import compute_deterministic_facts, get_fee, get_forum, parse_inr_amounts  # noqa: E402
from main import app  # noqa: E402
from src.prepare_embedding_documents import get_scalar_metadata  # noqa: E402


class TestGrahakAIRAGAndService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_scalar_metadata_filters_non_scalars_and_none(self):
        mock_chunk = {
            "chunk_id": "CPA2019-S002-U012",
            "text": "enriched text here",
            "pdf_pages": [10, 11],
            "chapter": 1,
            "is_active": True,
            "optional_note": None,
        }
        result = get_scalar_metadata(mock_chunk)
        self.assertEqual(result["chunk_id"], "CPA2019-S002-U012")
        self.assertEqual(result["chapter"], 1)
        self.assertIs(result["is_active"], True)
        self.assertNotIn("pdf_pages", result)
        self.assertNotIn("optional_note", result)

    def test_entity_extraction_from_text(self):
        sample = (
            "Tax Invoice #INV-2026-441 dated 14/02/2026. "
            "Amount Paid: Rs. 24,999.00 via UPI Ref 611223344556. Order #ORD-9910."
        )
        extracted = extract_entities_from_text(sample)
        self.assertTrue(len(extracted["amounts"]) >= 1)
        self.assertTrue(len(extracted["dates"]) >= 1)
        self.assertTrue(len(extracted["order_or_invoice_ids"]) >= 1)

    def test_blank_image_ocr_zero_hallucination(self):
        with tempfile.TemporaryDirectory() as tmp:
            blank_path = Path(tmp) / "blank.png"
            Image.new("RGB", (400, 200), color="white").save(blank_path)
            result = inspect_document_file(str(blank_path), "image/png", "INVOICE")
            self.assertEqual(result["extracted_text"].strip(), "")
            self.assertGreaterEqual(len(result["observations"]), 1)

    def test_receipt_image_ocr_pipeline(self):
        with tempfile.TemporaryDirectory() as tmp:
            receipt_path = Path(tmp) / "receipt.png"
            img = Image.new("RGB", (680, 240), color="white")
            draw = ImageDraw.Draw(img)
            draw.text((24, 30), "TAX INVOICE INV-9081", fill="black")
            draw.text((24, 80), "DATE: 15/02/2026", fill="black")
            draw.text((24, 130), "TOTAL PAID: Rs. 15,499", fill="black")
            img.save(receipt_path)
            result = inspect_document_file(str(receipt_path), "image/png", "INVOICE")
            self.assertIn("extraction_method", result)
            self.assertIn("observations", result)
            self.assertIn("15,499", result["entities"]["amounts"])
            self.assertIn("15/02/2026", result["entities"]["dates"])

    def test_health_endpoint(self):
        res = self.client.get("/health")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body["status"], "OK")
        self.assertGreaterEqual(body["rag_corpus_chunks"], 370)
        self.assertTrue(body["rag_lite_ready"])
        self.assertEqual(body["rag_lite_statutes_count"], 134)
        self.assertEqual(body["rag_lite_cases_count"], 188)
        self.assertTrue(body["vector_db_ready"])
        self.assertTrue(body["ocr_ready"])

    def test_deterministic_statutory_facts_and_inr_parser(self):
        self.assertEqual(parse_inr_amounts("Claim of Rs. 45,00,000 and 1.2 Crore"), [12_000_000.0, 4_500_000.0])
        self.assertEqual(get_forum(4_500_000)["forum"], "District Consumer Disputes Redressal Commission")
        self.assertEqual(get_fee(4_500_000)["fee_inr"], 1000)
        self.assertEqual(get_forum(12_000_000)["forum"], "State Consumer Disputes Redressal Commission")
        self.assertEqual(get_fee(25_000)["fee_inr"], 0)
        with self.assertRaises(ValueError):
            get_forum(-1)

        facts = compute_deterministic_facts("Builder delayed flat possession after paying Rs. 45 lakh")
        self.assertEqual(len(facts), 1)
        self.assertEqual(facts[0]["amount_inr"], 4_500_000.0)
        self.assertEqual(facts[0]["fee_inr"], 1000)

    def test_rights_assistant_english_hinglish_and_rag_lite(self):
        res_en = self.client.post(
            "/ai/v1/rights-assistant",
            json={
                "question": "My builder delayed flat possession and wants to forfeit Rs. 45,00,000. Which commission and fee apply?",
                "top_k": 5,
            },
        )
        self.assertEqual(res_en.status_code, 200)
        data_en = res_en.json()
        self.assertTrue(len(data_en.get("citations", [])) >= 1)
        self.assertTrue(len(data_en.get("precedents", [])) >= 1)
        self.assertTrue(len(data_en.get("deterministic_facts", [])) >= 1)
        self.assertEqual(data_en["deterministic_facts"][0]["fee_inr"], 1000)

        res_lite = self.client.post(
            "/api/ask",
            json={"query": "Dark pattern basket sneaking charity added automatically at checkout for Rs. 999"},
        )
        self.assertEqual(res_lite.status_code, 200)
        data_lite = res_lite.json()
        self.assertTrue(len(data_lite.get("statutes", [])) >= 1)
        self.assertTrue(len(data_lite.get("cases", [])) >= 1)
        self.assertTrue(len(data_lite.get("deterministic_facts", [])) >= 1)

        res_hi = self.client.post(
            "/ai/v1/rights-assistant",
            json={"question": "Flipkart order kharab aaya hai aur refund nahi mil raha", "top_k": 4},
        )
        self.assertEqual(res_hi.status_code, 200)
        data_hi = res_hi.json()
        self.assertTrue(len(data_hi.get("citations", [])) >= 1)

    def test_analyze_case_and_contradictions_and_dark_pattern(self):
        case_res = self.client.post(
            "/ai/v1/analyze-case",
            json={
                "case_id": 101,
                "title": "Defective Phone & Hidden Fee",
                "issue_category": "DEFECTIVE_PRODUCT",
                "merchant_name": "ElectroMart",
                "claimed_amount": 32999,
                "user_narrative": "Bought smartphone on 10/01/2026 for Rs. 32,999. Screen failed in 5 days and seller refused refund claiming no return policy.",
                "extracted_documents": [
                    {
                        "document_id": 1,
                        "file_name": "invoice.pdf",
                        "document_type": "INVOICE",
                        "extracted_text": "Invoice INV-551 Total Rs. 32,999 dated 10/01/2026",
                        "ocr_confidence": 0.91,
                    }
                ],
                "timeline_events": [{"event_date": "2026-01-10", "event_type": "PURCHASE", "title": "Bought phone"}],
            },
        )
        self.assertEqual(case_res.status_code, 200)
        case_data = case_res.json()
        self.assertEqual(case_data["status"], "COMPLETED")
        self.assertIn("analysis_id", case_data)
        self.assertIn("extracted_facts", case_data)
        self.assertIn("missing_proof", case_data)
        self.assertTrue(len(case_data.get("precedents", [])) >= 1)
        self.assertTrue(len(case_data.get("deterministic_facts", [])) >= 1)

        dark_res = self.client.post(
            "/ai/v1/analyze-dark-pattern",
            json={
                "description_or_text": "Pre-ticked ₹99 insurance checkbox and Confirmshaming 'No thanks, I hate saving money' with hidden platform fee at checkout.",
                "screen_type": "CHECKOUT",
            },
        )
        self.assertEqual(dark_res.status_code, 200)
        dark_data = dark_res.json()
        self.assertTrue(len(dark_data.get("possible_patterns", [])) >= 1)

        contra_res = self.client.post(
            "/ai/v1/detect-contradictions",
            json={
                "claimed_amount": 40000,
                "user_narrative": "I paid Rs. 40,000 on 15/02/2026.",
                "documents": [{"file_name": "bill.pdf", "extracted_text": "Total Invoice Amount Rs. 25,000 dated 10/02/2026"}],
            },
        )
        self.assertEqual(contra_res.status_code, 200)
        contra_data = contra_res.json()
        self.assertIn("contradictions", contra_data)

    def test_analyze_conversation_transcribe_and_draft_complaint(self):
        conv_res = self.client.post(
            "/ai/v1/analyze-conversation",
            json={
                "transcript_text": "Customer: Order 4421 never arrived.\nSupport: No refund after 7 days as per internal policy.",
                "source_channel": "WHATSAPP_OR_CHAT",
            },
        )
        self.assertEqual(conv_res.status_code, 200)
        conv_data = conv_res.json()
        self.assertEqual(conv_data["source_channel"], "WHATSAPP_OR_CHAT")
        self.assertTrue(len(conv_data["refusals_or_rejections"]) >= 1)
        self.assertTrue(len(conv_data["refund_or_replacement_statements"]) >= 1)

        tr_res = self.client.post(
            "/ai/v1/transcribe",
            json={"transcript_text": "  Mera refund   pending hai Rs 5000 ka  ", "language_hint": "hi-en"},
        )
        self.assertEqual(tr_res.status_code, 200)
        self.assertIn("transcript_text", tr_res.json())
        self.assertIn("suggested_case_fields", tr_res.json())

        draft_res = self.client.post(
            "/ai/v1/draft-complaint",
            json={
                "case_context": {
                    "case_id": 101,
                    "title": "Defective Mixer Grinder",
                    "issue_category": "DEFECTIVE_PRODUCT",
                    "merchant_name": "HomeAppliance Co",
                    "claimed_amount": 6500,
                    "narrative": "Motor burnt out within 3 days; warranty repair refused.",
                },
                "draft_format": "CONSUMER_COMMISSION",
            },
        )
        self.assertEqual(draft_res.status_code, 200)
        draft_data = draft_res.json()
        self.assertIn("draft", draft_data)
        self.assertTrue(len(draft_data["draft"].get("description", "")) > 40)


if __name__ == "__main__":
    unittest.main()
