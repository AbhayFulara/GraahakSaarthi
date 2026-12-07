import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import pymupdf
from PIL import Image

AMOUNT_REGEX = re.compile(r"(?:INR|Rs\.?|₹)\s*([0-9][0-9,]*(?:\.[0-9]{1,2})?)", re.IGNORECASE)
DATE_REGEX = re.compile(
    r"\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{2,4})\b",
    re.IGNORECASE,
)
GSTIN_REGEX = re.compile(r"\b\d{2}[A-Z]{5}\d{4}[A-Z]{1}[A-Z\d]{1}Z[A-Z\d]{1}\b")
ORDER_REGEX = re.compile(r"\b(?:OD|ORD|INV|TXN|UTR|TKT|REF)[-#:\s]?[A-Z0-9-]{4,28}\b", re.IGNORECASE)
EMAIL_REGEX = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
SELLER_LINE_RE = re.compile(r"(?:sold by|seller|merchant|billed by|vendor|from)\s*[:\-]\s*([A-Za-z0-9 &.,'-]{2,60})", re.IGNORECASE)
PRODUCT_LINE_RE = re.compile(r"(?:product|item|model|description)\s*[:\-]\s*([A-Za-z0-9 &.,'()-]{2,80})", re.IGNORECASE)

_RAPIDOCR_ENGINE = None
_RAPIDOCR_CHECKED = False


def get_ocr_engine():
    """Lazily initialize RapidOCR ONNX Runtime engine if installed."""
    global _RAPIDOCR_ENGINE, _RAPIDOCR_CHECKED
    if _RAPIDOCR_CHECKED:
        return _RAPIDOCR_ENGINE
    _RAPIDOCR_CHECKED = True
    try:
        from rapidocr_onnxruntime import RapidOCR
        _RAPIDOCR_ENGINE = RapidOCR()
    except Exception:
        _RAPIDOCR_ENGINE = None
    return _RAPIDOCR_ENGINE


def is_ocr_ready() -> bool:
    return get_ocr_engine() is not None


def extract_entities_from_text(text: str) -> Dict[str, List[str]]:
    if not text:
        return {
            "amounts": [],
            "dates": [],
            "gstins": [],
            "order_or_invoice_ids": [],
            "emails": [],
            "seller_names": [],
            "product_mentions": [],
        }

    return {
        "amounts": list(dict.fromkeys(AMOUNT_REGEX.findall(text)))[:12],
        "dates": list(dict.fromkeys(DATE_REGEX.findall(text)))[:12],
        "gstins": list(dict.fromkeys(GSTIN_REGEX.findall(text)))[:6],
        "order_or_invoice_ids": list(dict.fromkeys(ORDER_REGEX.findall(text)))[:12],
        "emails": list(dict.fromkeys(EMAIL_REGEX.findall(text)))[:6],
        "seller_names": list(dict.fromkeys(m.strip() for m in SELLER_LINE_RE.findall(text)))[:5],
        "product_mentions": list(dict.fromkeys(m.strip() for m in PRODUCT_LINE_RE.findall(text)))[:5],
    }


def _run_rapidocr_bytes(image_bytes: bytes) -> Dict[str, Any]:
    ocr = get_ocr_engine()
    if ocr is None:
        return {"available": False, "text": "", "lines": 0, "avg_confidence": 0.0}
    try:
        result, _ = ocr(image_bytes)
        if not result:
            return {"available": True, "text": "", "lines": 0, "avg_confidence": 0.0}
        lines = []
        confs = []
        for row in result:
            if len(row) >= 2 and isinstance(row[1], str) and row[1].strip():
                lines.append(row[1].strip())
                if len(row) >= 3 and isinstance(row[2], (int, float)):
                    confs.append(float(row[2]))
        avg_conf = round(sum(confs) / len(confs), 3) if confs else 0.0
        return {
            "available": True,
            "text": "\n".join(lines).strip(),
            "lines": len(lines),
            "avg_confidence": avg_conf,
        }
    except Exception as exc:
        return {"available": True, "text": "", "lines": 0, "avg_confidence": 0.0, "error": str(exc)}


def _try_gemini_vision(file_bytes: bytes, mime_type: str, document_type: str) -> Dict[str, Any]:
    api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not api_key:
        return {"used": False}

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        model_name = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
        prompt = (
            f"Inspect this consumer dispute document (declared category: {document_type}).\n"
            "Extract ONLY factual text and identifiers visible in the document. Do NOT guess missing values.\n"
            "Summarize: 1) Visible merchant/seller name, 2) Dates, 3) Amounts/currency, 4) Order/Invoice/UTR IDs, "
            "5) Key consumer-relevant text excerpt."
        )
        resp = client.models.generate_content(
            model=model_name,
            contents=[
                types.Part.from_bytes(data=file_bytes, mime_type=mime_type),
                prompt,
            ],
        )
        text = (getattr(resp, "text", None) or "").strip()
        if text:
            return {"used": True, "text": text, "model": model_name}
    except Exception as exc:
        return {"used": False, "error": str(exc)}
    return {"used": False}


def inspect_document_file(file_path: str, mime_type: str = "", document_type: str = "OTHER") -> Dict[str, Any]:
    path_obj = Path(file_path)
    if not path_obj.exists() or not path_obj.is_file():
        return {
            "extraction_status": "FILE_NOT_FOUND",
            "extraction_method": "NONE",
            "extracted_text": "",
            "entities": extract_entities_from_text(""),
            "observations": ["Uploaded file could not be located on disk for inspection."],
            "ai_mode": "UNAVAILABLE",
        }

    ext = path_obj.suffix.lower()
    detected_mime = mime_type or (
        "application/pdf" if ext == ".pdf" else
        "image/png" if ext == ".png" else
        "image/webp" if ext == ".webp" else
        "image/jpeg"
    )

    if detected_mime == "application/pdf" or ext == ".pdf":
        doc = pymupdf.open(str(path_obj))
        pages_text = []
        for page_num, page in enumerate(doc, start=1):
            t = page.get_text("text").strip()
            if t:
                pages_text.append(f"[Page {page_num}]\n{t}")
        page_count = len(doc)

        combined = "\n\n".join(pages_text).strip()
        if combined:
            doc.close()
            entities = extract_entities_from_text(combined)
            return {
                "extraction_status": "EXTRACTED_FROM_PDF",
                "extraction_method": "PYMUPDF_TEXT_LAYER",
                "page_count": page_count,
                "extracted_text": combined[:6000],
                "entities": entities,
                "observations": [
                    f"Extracted text layer from {page_count} PDF page(s) using PyMuPDF.",
                    f"Detected {len(entities['amounts'])} INR amount(s), {len(entities['dates'])} date(s), and {len(entities['order_or_invoice_ids'])} reference ID(s).",
                ],
                "ai_mode": "PYMUPDF_TEXT_EXTRACTION",
            }

        # Scanned PDF fallback -> RapidOCR over rendered PDF pages (up to 6 pages)
        ocr_pages = []
        confs = []
        for page_num in range(min(page_count, 6)):
            pix = doc[page_num].get_pixmap(dpi=180)
            ocr_res = _run_rapidocr_bytes(pix.tobytes("png"))
            if ocr_res.get("text"):
                ocr_pages.append(f"[Page {page_num + 1} OCR]\n{ocr_res['text']}")
                if ocr_res.get("avg_confidence"):
                    confs.append(ocr_res["avg_confidence"])
        doc.close()

        ocr_combined = "\n\n".join(ocr_pages).strip()
        if len(ocr_combined) >= 8:
            entities = extract_entities_from_text(ocr_combined)
            avg_c = round(sum(confs) / len(confs), 3) if confs else 0.0
            return {
                "extraction_status": "EXTRACTED_VIA_OCR",
                "extraction_method": "RAPIDOCR_ONNXRUNTIME",
                "ocr_confidence": avg_c,
                "page_count": page_count,
                "extracted_text": ocr_combined[:6000],
                "entities": entities,
                "observations": [
                    f"Scanned PDF ({page_count} page(s)) processed with offline RapidOCR (mean confidence {avg_c}).",
                    f"Detected {len(entities['amounts'])} amount(s), {len(entities['dates'])} date(s), and {len(entities['order_or_invoice_ids'])} ID(s).",
                ],
                "ai_mode": "OCR_ONLY",
            }

        # Optional Gemini Vision fallback
        raw_bytes = path_obj.read_bytes()
        vision = _try_gemini_vision(raw_bytes, "application/pdf", document_type)
        if vision.get("used"):
            entities = extract_entities_from_text(vision["text"])
            return {
                "extraction_status": "EXTRACTED_VIA_GEMINI_VISION",
                "extraction_method": "GEMINI_VISION",
                "page_count": page_count,
                "extracted_text": vision["text"][:6000],
                "entities": entities,
                "observations": [f"Scanned PDF ({page_count} page(s)) analyzed via Gemini Vision."],
                "ai_mode": "GEMINI_VISION",
            }

        return {
            "extraction_status": "UNREADABLE_OR_SCANNED_PDF",
            "extraction_method": "RAPIDOCR_ONNXRUNTIME",
            "page_count": page_count,
            "extracted_text": "",
            "entities": extract_entities_from_text(""),
            "observations": [
                f"PDF has {page_count} page(s) with no selectable text layer and no legible text detected via OCR.",
                "Upload a clearer scan/PDF or configure GEMINI_API_KEY for multimodal OCR.",
            ],
            "ai_mode": "UNREADABLE_WARNING",
        }

    # Image inspection (PNG / JPEG / WEBP)
    try:
        with Image.open(path_obj) as img:
            width, height = img.size
            img_format = img.format
    except Exception as exc:
        return {
            "extraction_status": "IMAGE_READ_ERROR",
            "extraction_method": "NONE",
            "extracted_text": "",
            "entities": extract_entities_from_text(""),
            "observations": [f"Unable to read image metadata: {exc}"],
            "ai_mode": "UNAVAILABLE",
        }

    raw_bytes = path_obj.read_bytes()

    # 1. Offline RapidOCR first (fast, factual, never hallucinates)
    ocr_res = _run_rapidocr_bytes(raw_bytes)
    if ocr_res.get("text") and len(ocr_res["text"].strip()) >= 6:
        entities = extract_entities_from_text(ocr_res["text"])
        return {
            "extraction_status": "EXTRACTED_VIA_OCR",
            "extraction_method": "RAPIDOCR_ONNXRUNTIME",
            "ocr_confidence": ocr_res.get("avg_confidence", 0.0),
            "image_dimensions": f"{width}x{height}",
            "image_format": img_format,
            "extracted_text": ocr_res["text"][:6000],
            "entities": entities,
            "observations": [
                f"Extracted {ocr_res['lines']} text line(s) from {width}x{height} {img_format} image via RapidOCR (confidence {ocr_res.get('avg_confidence', 0.0)}).",
                f"Detected {len(entities['amounts'])} amount(s), {len(entities['dates'])} date(s), and {len(entities['order_or_invoice_ids'])} reference ID(s).",
            ],
            "ai_mode": "OCR_ONLY",
        }

    # 2. Optional Gemini Vision fallback if configured
    vision = _try_gemini_vision(raw_bytes, detected_mime, document_type)
    if vision.get("used"):
        entities = extract_entities_from_text(vision["text"])
        return {
            "extraction_status": "EXTRACTED_VIA_GEMINI_VISION",
            "extraction_method": "GEMINI_VISION",
            "image_dimensions": f"{width}x{height}",
            "image_format": img_format,
            "extracted_text": vision["text"][:6000],
            "entities": entities,
            "observations": [f"Image ({width}x{height} {img_format}) analyzed via Gemini Vision OCR."],
            "ai_mode": "GEMINI_VISION",
        }

    # 3. Never fabricate OCR text from blurred/blank images
    return {
        "extraction_status": "UNREADABLE_OR_BLANK_IMAGE",
        "extraction_method": "RAPIDOCR_ONNXRUNTIME" if ocr_res.get("available") else "NONE",
        "image_dimensions": f"{width}x{height}",
        "image_format": img_format,
        "extracted_text": "",
        "entities": extract_entities_from_text(""),
        "observations": [
            f"Verified valid {img_format} image ({width}x{height} px), but OCR could not extract legible text (image may be blank, blurred, or purely photographic).",
            "No synthetic OCR text generated. Add a clearer screenshot/invoice or review manually.",
        ],
        "ai_mode": "OCR_NO_TEXT_WARNING",
    }
