
from pathlib import Path
import chromadb
from sentence_transformers import SentenceTransformer

BASE_DIR = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = BASE_DIR / "knowledge_base"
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


def create_chunks(text, max_length=600):
    paragraphs = [
        p.strip()
        for p in text.split("\n\n")
        if p.strip()
    ]

    chunks = []
    current_chunk = ""

    for paragraph in paragraphs:
        if len(current_chunk) + len(paragraph) <= max_length:
            current_chunk += "\n" + paragraph
        else:
            if current_chunk:
                chunks.append(current_chunk.strip())

            current_chunk = paragraph

    if current_chunk:
        chunks.append(current_chunk.strip())

    return chunks


def ingest_documents():

    if not KNOWLEDGE_DIR.exists():
        raise FileNotFoundError("Knowledge base folder not found.")

    files = list(KNOWLEDGE_DIR.glob("*.txt"))

    if not files:
        raise ValueError("No text documents found in knowledge_base.")

    total_chunks = 0

    for file_path in files:

        print(f"\nProcessing: {file_path.name}")

        text = file_path.read_text(encoding="utf-8")
        chunks = create_chunks(text)

        if not chunks:
            continue

        # Remove old chunks from this file before re-ingesting
        collection.delete(
            where={"source": file_path.name}
        )

        embeddings = model.encode(
            chunks,
            normalize_embeddings=True
        ).tolist()

        ids = [
            f"{file_path.stem}_{i}"
            for i in range(len(chunks))
        ]

        metadatas = [
            {"source": file_path.name}
            for _ in chunks
        ]

        collection.add(
            ids=ids,
            documents=chunks,
            embeddings=embeddings,
            metadatas=metadatas
        )

        total_chunks += len(chunks)

        print(f"Stored {len(chunks)} chunks.")

    print("\nKnowledge base ingestion completed!")
    print("Total chunks stored:", total_chunks)
    print("Total documents in database:", collection.count())


if __name__ == "__main__":
    ingest_documents()
