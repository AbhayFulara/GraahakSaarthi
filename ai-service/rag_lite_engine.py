import json
import os
import re
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
from rank_bm25 import BM25Okapi
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from facts import compute_deterministic_facts
from knowledge_base import HINGLISH_LEGAL_EXPANSIONS

BASE_DIR = Path(__file__).resolve().parent
RAG_LITE_DIR = BASE_DIR / "data" / "rag_lite"


def _tokenize(text: str) -> List[str]:
    return re.findall(r"[a-z0-9]+", (text or "").lower())


def _expand_hinglish(query: str) -> str:
    tokens = _tokenize(query)
    extras = [HINGLISH_LEGAL_EXPANSIONS[t] for t in tokens if t in HINGLISH_LEGAL_EXPANSIONS]
    return f"{query} {' '.join(extras)}".strip() if extras else (query or "")


class GrahakLiteRAG:
    """
    Dual-corpus Hybrid RRF retriever from `grahak_rag_lite_handoff`:
      - 134 statutory & CCPA guideline provisions (CPA 2019, E-Commerce Rules 2020,
        Dark Patterns Guidelines 2023, Misleading Ads Guidelines 2022)
      - 188 Supreme Court of India consumer protection precedents
      - Deterministic statutory calculation layer (`facts.py`) for jurisdiction forum,
        Rule 7 filing fee, and Section 69 limitation period.

    Uses Gemini 768-d embeddings + BM25 RRF when GEMINI_API_KEY is configured and reachable,
    and automatically runs dual BM25 + sublinear TF-IDF RRF offline without throwing errors.
    """

    def __init__(self, build_dir: Path = RAG_LITE_DIR):
        self.build_dir = build_dir
        self.ready: bool = False
        self.statutes: List[Dict[str, Any]] = []
        self.cases: List[Dict[str, Any]] = []
        self.statute_vecs: Optional[np.ndarray] = None
        self.case_vecs: Optional[np.ndarray] = None
        self.statute_bm25: Optional[BM25Okapi] = None
        self.case_bm25: Optional[BM25Okapi] = None
        self.statute_vectorizer: Optional[TfidfVectorizer] = None
        self.case_vectorizer: Optional[TfidfVectorizer] = None
        self.statute_tfidf = None
        self.case_tfidf = None
        self._load()

    def _load(self) -> None:
        statutes_path = self.build_dir / "statutes.json"
        cases_path = self.build_dir / "cases.json"
        if not statutes_path.exists() or not cases_path.exists():
            self.ready = False
            return

        self.statutes = json.loads(statutes_path.read_text(encoding="utf-8"))
        self.cases = json.loads(cases_path.read_text(encoding="utf-8"))

        s_vec_path = self.build_dir / "statutes.npy"
        c_vec_path = self.build_dir / "cases.npy"
        if s_vec_path.exists() and c_vec_path.exists():
            self.statute_vecs = np.load(s_vec_path)
            self.case_vecs = np.load(c_vec_path)

        bm25_path = self.build_dir / "bm25_tokens.json"
        if bm25_path.exists():
            bm25_data = json.loads(bm25_path.read_text(encoding="utf-8"))
            self.statute_bm25 = BM25Okapi(bm25_data["statute_tokens"])
            self.case_bm25 = BM25Okapi(bm25_data["case_tokens"])
        else:
            self.statute_bm25 = BM25Okapi([_tokenize(f"{s.get('title', '')} {s.get('text', '')}") for s in self.statutes])
            self.case_bm25 = BM25Okapi([_tokenize(f"{c.get('case_name', '')} {c.get('issue', '')} {c.get('holding', '')}") for c in self.cases])

        statute_texts = [f"{s.get('source', '')} {s.get('title', '')} {s.get('text', '')}" for s in self.statutes]
        case_texts = [
            f"{c.get('case_name', '')} {c.get('issue', '')} {c.get('holding', '')} {' '.join(map(str, c.get('sections_cited', [])))}"
            for c in self.cases
        ]

        self.statute_vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True)
        self.statute_tfidf = self.statute_vectorizer.fit_transform(statute_texts)

        self.case_vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english", sublinear_tf=True)
        self.case_tfidf = self.case_vectorizer.fit_transform(case_texts)
        self.ready = True

    def _try_gemini_embed(self, query: str) -> Optional[np.ndarray]:
        api_key = (os.getenv("GEMINI_API_KEY") or "").strip()
        if not api_key or self.statute_vecs is None:
            return None
        embed_model = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-001")
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)
            target_dim = int(self.statute_vecs.shape[1])
            res = client.models.embed_content(
                model=embed_model,
                contents=[query],
                config=types.EmbedContentConfig(output_dimensionality=target_dim),
            )
            vec = np.array(res.embeddings[0].values, dtype=np.float32)
            norm = float(np.linalg.norm(vec))
            return vec / norm if norm > 0 else vec
        except Exception:
            return None

    @staticmethod
    def _rrf_fuse(primary_scores: np.ndarray, secondary_scores: np.ndarray, top_k: int = 8, k: int = 60) -> List[int]:
        p_order = np.argsort(-primary_scores)
        s_order = np.argsort(-secondary_scores)

        rrf = np.zeros(len(primary_scores), dtype=np.float64)
        for rank, idx in enumerate(p_order):
            rrf[idx] += 1.0 / (k + rank + 1)
        for rank, idx in enumerate(s_order):
            rrf[idx] += 1.0 / (k + rank + 1)

        return np.argsort(-rrf)[:top_k].tolist()

    def retrieve(
        self,
        query: str,
        top_statutes: int = 5,
        top_cases: int = 4,
        explicit_amount_inr: Optional[float] = None,
    ) -> Dict[str, Any]:
        if not self.ready or not (query or "").strip():
            return {
                "statutes": [],
                "cases": [],
                "deterministic_facts": compute_deterministic_facts(query or "", explicit_amount_inr),
                "retrieval_channel": "UNAVAILABLE",
            }

        expanded = _expand_hinglish(query)
        q_tokens = _tokenize(expanded)
        q_vec = self._try_gemini_embed(expanded)

        # Statutes retrieval
        s_bm25 = np.array(self.statute_bm25.get_scores(q_tokens), dtype=np.float32)
        if q_vec is not None and self.statute_vecs is not None:
            s_dense = self.statute_vecs @ q_vec
            channel = "GEMINI_DENSE_PLUS_BM25_RRF"
        else:
            s_tfidf_q = self.statute_vectorizer.transform([expanded])
            s_dense = cosine_similarity(s_tfidf_q, self.statute_tfidf).flatten().astype(np.float32)
            channel = "BM25_PLUS_TFIDF_RRF"
        s_indices = self._rrf_fuse(s_dense, s_bm25, top_k=top_statutes)

        # SC Cases retrieval
        c_bm25 = np.array(self.case_bm25.get_scores(q_tokens), dtype=np.float32)
        if q_vec is not None and self.case_vecs is not None:
            c_dense = self.case_vecs @ q_vec
        else:
            c_tfidf_q = self.case_vectorizer.transform([expanded])
            c_dense = cosine_similarity(c_tfidf_q, self.case_tfidf).flatten().astype(np.float32)
        c_indices = self._rrf_fuse(c_dense, c_bm25, top_k=top_cases)

        statutes_out = []
        for rank, idx in enumerate(s_indices, start=1):
            item = dict(self.statutes[idx])
            item["rank_score"] = round(float(s_dense[idx]) + float(s_bm25[idx]) * 0.01, 6)
            item["retrieval_rank"] = rank
            statutes_out.append(item)

        cases_out = []
        for rank, idx in enumerate(c_indices, start=1):
            item = dict(self.cases[idx])
            item["rank_score"] = round(float(c_dense[idx]) + float(c_bm25[idx]) * 0.01, 6)
            item["retrieval_rank"] = rank
            cases_out.append(item)

        deterministic_facts = compute_deterministic_facts(query, explicit_amount_inr)

        return {
            "statutes": statutes_out,
            "cases": cases_out,
            "deterministic_facts": deterministic_facts,
            "retrieval_channel": channel,
        }
