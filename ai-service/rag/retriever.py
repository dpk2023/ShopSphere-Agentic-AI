
from pathlib import Path
import re
import chromadb

from rank_bm25 import BM25Okapi
from sentence_transformers import SentenceTransformer


BASE_DIR = Path(__file__).resolve().parent.parent
DB_DIR = BASE_DIR / "chroma_db"

# Load embedding model
print("Loading embedding model...")
model = SentenceTransformer("all-MiniLM-L6-v2")

# Initialize ChromaDB
client = chromadb.PersistentClient(
    path=str(DB_DIR)
)

collection = client.get_or_create_collection(
    name="shopsphere_knowledge",
    metadata={"hnsw:space": "cosine"}
)


# ==============================
# TEXT TOKENIZATION
# ==============================

def tokenize(text):
    return re.findall(r"\b\w+\b", text.lower())


# ==============================
# RECIPROCAL RANK FUSION
# ==============================

def reciprocal_rank_fusion(
    dense_results,
    sparse_results,
    k=60
):
    scores = {}
    documents = {}

    for rank, doc in enumerate(dense_results, start=1):
        documents[doc] = doc
        scores[doc] = scores.get(doc, 0) + 1 / (k + rank)

    for rank, doc in enumerate(sparse_results, start=1):
        documents[doc] = doc
        scores[doc] = scores.get(doc, 0) + 1 / (k + rank)

    ranked_documents = sorted(
        scores,
        key=scores.get,
        reverse=True
    )

    return [
        (documents[doc], scores[doc])
        for doc in ranked_documents
    ]


# ==============================
# HYBRID RETRIEVAL
# ==============================

def retrieve_context(query, top_k=3, debug=False):

    total_documents = collection.count()

    if total_documents == 0:
        return ""

    candidate_k = min(
        total_documents,
        max(top_k * 3, 10)
    )

    # 1. DENSE RETRIEVAL

    query_embedding = model.encode(
        query,
        normalize_embeddings=True
    ).tolist()

    dense_results = collection.query(
        query_embeddings=[query_embedding],
        n_results=candidate_k
    )

    dense_documents = (
        dense_results.get("documents", [[]])[0]
    )

    # 2. SPARSE RETRIEVAL - BM25

    stored_data = collection.get(
        include=["documents"]
    )

    all_documents = stored_data.get("documents", [])

    if not all_documents:
        return ""

    tokenized_documents = [
        tokenize(doc)
        for doc in all_documents
    ]

    bm25 = BM25Okapi(tokenized_documents)

    tokenized_query = tokenize(query)

    bm25_scores = bm25.get_scores(tokenized_query)

    sparse_indices = sorted(
        range(len(bm25_scores)),
        key=lambda i: bm25_scores[i],
        reverse=True
    )[:candidate_k]

    sparse_documents = [
        all_documents[i]
        for i in sparse_indices
        if bm25_scores[i] > 0
    ]

    # 3. RECIPROCAL RANK FUSION

    fused_results = reciprocal_rank_fusion(
        dense_documents,
        sparse_documents
    )

    final_documents = [
        doc for doc, score in fused_results
    ]

    # DEBUG OUTPUT

    if debug:

        print("\n========== DENSE RETRIEVAL ==========")

        for i, doc in enumerate(dense_documents, 1):
            print(f"\n{i}. {doc[:200]}")

        print("\n========== BM25 RETRIEVAL ==========")

        for i, doc in enumerate(sparse_documents, 1):
            print(f"\n{i}. {doc[:200]}")

        print("\n========== RRF FUSED RESULTS ==========")

        for i, (doc, score) in enumerate(fused_results, 1):
            print(f"\n{i}. RRF Score: {score:.5f}")
            print(doc[:200])

    # 4. FINAL CONTEXT

    final_documents = final_documents[:top_k]

    return "\n\n".join(final_documents)


# ==============================
# TESTING
# ==============================

if __name__ == "__main__":

    question = "Which order statuses are eligible for cancellation?"

    print("\nCustomer Question:", question)

    context = retrieve_context(
        question,
        top_k=3,
        debug=True
    )

    print("\n========== FINAL CONTEXT ==========")
    print(context)
