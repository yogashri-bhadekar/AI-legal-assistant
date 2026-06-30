import PyPDF2
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_groq import ChatGroq
from langchain_community.embeddings import FakeEmbeddings
import os

GROQ_API_KEY = os.environ.get("GROQ_API_KEY")

vector_store = None
vector_store_2 = None
doc_text = ""
doc_text_2 = ""


def extract_text(file_path):
    reader = PyPDF2.PdfReader(file_path)
    text = ""
    for page in reader.pages:
        text += page.extract_text() or ""
    return text


def load_pdf(file_path: str):
    global vector_store, doc_text
    doc_text = extract_text(file_path)
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=100)
    chunks = splitter.create_documents([doc_text])
    embeddings = FakeEmbeddings(size=384)
    vector_store = FAISS.from_documents(chunks, embeddings)
    return len(chunks)


def load_pdf_2(file_path: str):
    global vector_store_2, doc_text_2
    doc_text_2 = extract_text(file_path)
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=100)
    chunks = splitter.create_documents([doc_text_2])
    embeddings = FakeEmbeddings(size=384)
    vector_store_2 = FAISS.from_documents(chunks, embeddings)
    return len(chunks)


def reset_doc(doc_num: int):
    """Clear out a previously loaded document so a new one can replace it."""
    global vector_store, vector_store_2, doc_text, doc_text_2
    if doc_num == 1:
        vector_store = None
        doc_text = ""
    elif doc_num == 2:
        vector_store_2 = None
        doc_text_2 = ""


def get_analytics(model_name="llama-3.3-70b-versatile"):
    global doc_text
    if not doc_text:
        return None
    word_count = len(doc_text.split())
    char_count = len(doc_text)
    llm = ChatGroq(api_key=GROQ_API_KEY, model_name=model_name)
    prompt = f"""Analyze this document excerpt and return ONLY a JSON object with these exact keys:
{{
  "topics": ["topic1", "topic2", "topic3"],
  "risk_score": <number 1-10>,
  "risk_level": "Low/Medium/High",
  "key_entities": ["entity1", "entity2", "entity3"],
  "document_type": "type of document",
  "summary_one_line": "one line summary"
}}

Document excerpt (first 2000 chars):
{doc_text[:2000]}

Return ONLY the JSON, nothing else."""
    response = llm.invoke(prompt)
    import json
    try:
        text = response.content.strip()
        text = text.replace("```json", "").replace("```", "").strip()
        data = json.loads(text)
        data["word_count"] = word_count
        data["char_count"] = char_count
        return data
    except:
        return {
            "word_count": word_count,
            "char_count": char_count,
            "topics": ["Unable to extract"],
            "risk_score": 0,
            "risk_level": "Unknown",
            "key_entities": [],
            "document_type": "Unknown",
            "summary_one_line": "Analytics unavailable"
        }


def compare_documents(question: str, model_name="llama-3.3-70b-versatile"):
    global doc_text, doc_text_2
    if not doc_text or not doc_text_2:
        return {"answer": "Please upload both documents first.", "sources": []}
    llm = ChatGroq(api_key=GROQ_API_KEY, model_name=model_name)
    prompt = f"""You are an AI Legal and Tax Research Assistant comparing two documents.
Compare these two documents based on the user's question.
Be specific, cite differences and similarities clearly.
Format your response with clear sections for Document 1, Document 2, and Key Differences.

Document 1 (first 1500 chars):
{doc_text[:1500]}

Document 2 (first 1500 chars):
{doc_text_2[:1500]}

Question/Comparison request: {question}

Provide a detailed comparison:"""
    response = llm.invoke(prompt)
    return {"answer": response.content, "sources": []}


def ask_question(question: str, model_name="llama-3.3-70b-versatile"):
    global vector_store
    if vector_store is None:
        return {"answer": "Please upload a document first.", "sources": []}
    llm = ChatGroq(api_key=GROQ_API_KEY, model_name=model_name)
    retriever = vector_store.as_retriever(search_kwargs={"k": 4})
    docs = retriever.invoke(question)
    context = "\n\n".join([doc.page_content for doc in docs])
    prompt = f"""You are an AI Legal and Tax Research Assistant.
Use the following context from the uploaded document to answer the question.
Always cite the relevant section or clause if visible.
Clearly state this is for research support only, not a final legal/tax opinion.

Context:
{context}

Question: {question}

Answer with references:"""
    response = llm.invoke(prompt)
    sources = [doc.page_content[:200] for doc in docs]
    return {"answer": response.content, "sources": sources}