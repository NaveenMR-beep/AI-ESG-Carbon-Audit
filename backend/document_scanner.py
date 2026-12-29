import io
import json
import os
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List

import cv2
import fitz  # PyMuPDF
import numpy as np
import pandas as pd
import pytesseract
from google import genai
from google.genai import types
from PIL import Image

from backend.copilot import _load_env_file

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".xlsx", ".xls", ".csv"}

EXTRACTION_PROMPT = """You are an ESG document extraction engine.
Analyze the provided document text and return ONLY valid JSON (no markdown fences) with this exact structure:
{
  "document_type": "<one of: Electricity bill, Fuel consumption report, Carbon emission report, Environmental report, Employee/HR report, Health and safety report, Training report, Governance and compliance report, Supplier sustainability report, Maintenance report, Other>",
  "esg_category": "<one of: Environmental, Social, Governance, Supplier, Maintenance, Other>",
  "reporting_period": "<period found in document or 'Not specified'>",
  "fields": [
    {
      "field_name": "<metric or field name>",
      "value": "<numeric or string value actually present in document>",
      "unit": "<unit such as kWh, L, tons, %, USD, hrs, or empty string>",
      "source_location": "<e.g. Page 1, Sheet 1, Row 2>",
      "confidence": "<High, Medium, or Low>"
    }
  ]
}
Rules:
- Only extract fields actually present in the document.
- Never invent or guess missing values.
- Preserve units and reporting periods exactly."""


def _preprocess_image_for_ocr(image_bytes: bytes) -> Image.Image:
    arr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return Image.open(io.BytesIO(image_bytes))
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1]
    return Image.fromarray(thresh)


def extract_text_from_file(filename: str, content: bytes) -> Dict[str, Any]:
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"Unsupported file format '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}")

    pages_text: List[str] = []
    method = "text"

    if ext == ".pdf":
        doc = fitz.open(stream=content, filetype="pdf")
        for idx, page in enumerate(doc, start=1):
            txt = page.get_text("text").strip()
            if txt:
                pages_text.append(f"[Page {idx}]\n{txt}")
            else:
                method = "ocr"
                pix = page.get_pixmap(dpi=200)
                img = _preprocess_image_for_ocr(pix.tobytes("png"))
                ocr_txt = pytesseract.image_to_string(img).strip()
                pages_text.append(f"[Page {idx} (OCR)]\n{ocr_txt}")
    elif ext in {".jpg", ".jpeg", ".png"}:
        method = "ocr"
        img = _preprocess_image_for_ocr(content)
        ocr_txt = pytesseract.image_to_string(img).strip()
        pages_text.append(f"[Image (OCR)]\n{ocr_txt}")
    elif ext in {".xlsx", ".xls"}:
        method = "tabular"
        xl = pd.ExcelFile(io.BytesIO(content))
        for sheet in xl.sheet_names:
            df = xl.parse(sheet)
            pages_text.append(f"[Sheet: {sheet}]\n{df.to_csv(index=False)}")
    elif ext == ".csv":
        method = "tabular"
        df = pd.read_csv(io.BytesIO(content))
        pages_text.append(f"[CSV]\n{df.to_csv(index=False)}")

    combined = "\n\n".join(pages_text).strip()
    if not combined:
        raise ValueError("No readable text could be extracted from the uploaded document.")

    return {"text": combined[:15000], "extraction_method": method}


def analyze_document_with_gemini(filename: str, extracted_text: str) -> Dict[str, Any]:
    _load_env_file()
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env.")

    model_name = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
    client = genai.Client(api_key=api_key)

    models_to_try = [model_name, "gemini-3.5-flash-lite", "gemini-3.8-flash"]
    seen = set()
    models_to_try = [m for m in models_to_try if not (m in seen or seen.add(m))]

    last_err = None
    response = None
    for m in models_to_try:
        try:
            response = client.models.generate_content(
                model=m,
                contents=f"Filename: {filename}\n\nDocument Content:\n{extracted_text}",
                config=types.GenerateContentConfig(
                    system_instruction=EXTRACTION_PROMPT,
                    temperature=0.1,
                ),
            )
            break
        except Exception as e:
            last_err = e
            if "503" in str(e) or "UNAVAILABLE" in str(e) or "404" in str(e):
                continue
            raise

    if response is None:
        raise RuntimeError(f"Gemini extraction failed: {last_err}")

    raw = (response.text or "").strip()
    if raw.startswith("```"):
        raw = raw.strip("`")
        if raw.startswith("json"):
            raw = raw[4:].strip()

    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        parsed = {
            "document_type": "Other",
            "esg_category": "Other",
            "reporting_period": "Not specified",
            "fields": [],
            "raw_summary": raw,
        }

    parsed["filename"] = filename
    return parsed


def save_approved_extraction(
    data_dir: Path,
    filename: str,
    esg_category: str,
    reporting_period: str,
    fields: List[Dict[str, Any]],
) -> Dict[str, Any]:
    audit_path = data_dir / "document_audit_log.json"
    logs: List[Dict[str, Any]] = []
    if audit_path.exists():
        try:
            logs = json.loads(audit_path.read_text(encoding="utf-8"))
        except Exception:
            logs = []

    # Duplicate detection by filename + reporting_period + field values
    sig = f"{filename}|{reporting_period}|{json.dumps(fields, sort_keys=True)}"
    if any(entry.get("signature") == sig for entry in logs):
        return {"status": "duplicate", "message": "This exact approved record has already been saved."}

    record = {
        "id": f"DOC-{len(logs) + 101}",
        "filename": filename,
        "esg_category": esg_category,
        "reporting_period": reporting_period,
        "fields": fields,
        "approval_status": "Approved",
        "uploaded_at": datetime.now().isoformat(timespec="seconds"),
        "signature": sig,
    }
    logs.append(record)
    audit_path.write_text(json.dumps(logs, indent=2), encoding="utf-8")

    return {"status": "saved", "record": record}
