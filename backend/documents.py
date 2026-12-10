import io
import re
import uuid
import xml.etree.ElementTree as ET
import zipfile
from collections import OrderedDict
from pathlib import Path
from typing import Any

from pypdf import PdfReader

from rag import bm25_rank

MAX_STORED_DOCS = 30
MAX_DOC_CHARS = 80_000
CHUNK_SIZE = 1200
CHUNK_OVERLAP = 150
SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt", ".md", ".csv", ".json"}


def extract_text_from_bytes(filename: str, raw_bytes: bytes) -> str:
    """Extract clean plain text from PDF, DOCX, or UTF-8/Latin-1 text documents."""
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Formato no soportado ({ext or 'sin extensión'}). Usa PDF, DOCX, TXT, MD o CSV."
        )

    if ext == ".pdf":
        reader = PdfReader(io.BytesIO(raw_bytes))
        pages: list[str] = []
        for page_num, page in enumerate(reader.pages, start=1):
            txt = (page.extract_text() or "").strip()
            if txt:
                pages.append(f"[Página {page_num}]\n{txt}")
        text = "\n\n".join(pages)
        if len(text.strip()) < 35:
            try:
                from forensic_tools import extract_pdf_text_or_ocr
                ocr_txt, _ = extract_pdf_text_or_ocr(filename, raw_bytes)
                if ocr_txt.strip():
                    text = ocr_txt
            except Exception:
                pass
    elif ext == ".docx":
        text = _extract_docx_text(raw_bytes)
    else:
        try:
            text = raw_bytes.decode("utf-8")
        except UnicodeDecodeError:
            text = raw_bytes.decode("latin-1", errors="replace")

    cleaned = re.sub(r"\r\n?", "\n", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    if not cleaned:
        raise ValueError(
            "No se pudo extraer texto legible del documento (si es un PDF escaneado como imagen, requiere OCR previo)."
        )
    return cleaned[:MAX_DOC_CHARS]


def _extract_docx_text(raw_bytes: bytes) -> str:
    """Extract paragraphs from a DOCX archive using Python standard library."""
    with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
        if "word/document.xml" not in zf.namelist():
            raise ValueError("El archivo DOCX no contiene word/document.xml válido.")
        xml_data = zf.read("word/document.xml")

    root = ET.fromstring(xml_data)
    ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
    paragraphs: list[str] = []
    for para in root.findall(".//w:p", ns):
        runs = [t.text for t in para.findall(".//w:t", ns) if t.text]
        line = "".join(runs).strip()
        if line:
            paragraphs.append(line)
    return "\n\n".join(paragraphs)


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    """Split extracted document into overlapping chunks preserving paragraph boundaries when possible."""
    if len(text) <= chunk_size:
        return [text]

    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(start + chunk_size, len(text))
        if end < len(text):
            break_pos = text.rfind("\n", start + chunk_size // 2, end)
            if break_pos != -1:
                end = break_pos
        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)
        if end >= len(text):
            break
        start = max(end - overlap, start + 1)
    return chunks


class DocumentStore:
    """Lightweight in-memory store for uploaded legal documents and BM25 chunk lookup."""

    def __init__(self, max_docs: int = MAX_STORED_DOCS) -> None:
        self.max_docs = max_docs
        self._docs: OrderedDict[str, dict[str, Any]] = OrderedDict()

    def add_document(self, filename: str, raw_bytes: bytes) -> dict[str, Any]:
        text = extract_text_from_bytes(filename, raw_bytes)
        chunks = chunk_text(text)
        doc_id = uuid.uuid4().hex[:12]

        record = {
            "doc_id": doc_id,
            "filename": Path(filename).name,
            "char_count": len(text),
            "chunks_count": len(chunks),
            "preview": text[:280].replace("\n", " "),
            "full_text": text,
            "chunks": chunks,
        }
        self._docs[doc_id] = record
        while len(self._docs) > self.max_docs:
            self._docs.popitem(last=False)

        return {
            "doc_id": doc_id,
            "filename": record["filename"],
            "char_count": record["char_count"],
            "chunks_count": record["chunks_count"],
            "preview": record["preview"],
        }

    def get(self, doc_id: str) -> dict[str, Any] | None:
        return self._docs.get(doc_id)

    def delete(self, doc_id: str) -> bool:
        return self._docs.pop(doc_id, None) is not None

    def retrieve_context(self, doc_id: str, query: str, top_k: int = 4) -> dict[str, Any] | None:
        record = self._docs.get(doc_id)
        if not record:
            return None

        chunks: list[str] = record["chunks"]
        if len(record["full_text"]) <= 3200:
            selected = chunks
        else:
            ranked = bm25_rank(query, chunks, top_k=top_k)
            if not ranked:
                selected = chunks[:top_k]
            else:
                selected_indices = sorted({idx for idx, _ in ranked})
                # Always include opening chunk (header/parties/object) if space permits
                if 0 not in selected_indices and len(selected_indices) < top_k:
                    selected_indices = [0, *selected_indices]
                selected = [chunks[i] for i in selected_indices]

        return {
            "doc_id": doc_id,
            "filename": record["filename"],
            "char_count": record["char_count"],
            "chunks_used": len(selected),
            "chunks_total": len(chunks),
            "excerpt_text": "\n\n---\n\n".join(selected),
        }
