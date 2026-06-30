from fastapi import FastAPI, UploadFile, File
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel
import shutil
import os
from rag_engine import load_pdf, load_pdf_2, ask_question, compare_documents, get_analytics, reset_doc

os.makedirs("uploads", exist_ok=True)

app = FastAPI()
app.mount("/static", StaticFiles(directory="static"), name="static")

current_model = "llama-3.3-70b-versatile"


@app.get("/")
def root():
    return FileResponse("static/index.html")


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    file_path = f"uploads/{file.filename}"
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    chunks = load_pdf(file_path)
    return {"message": f"✅ Document loaded! {chunks} chunks indexed.", "filename": file.filename}


@app.post("/upload2")
async def upload_pdf_2(file: UploadFile = File(...)):
    file_path = f"uploads/doc2_{file.filename}"
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    chunks = load_pdf_2(file_path)
    return {"message": f"✅ Document 2 loaded! {chunks} chunks indexed.", "filename": file.filename}


@app.post("/remove/{doc_num}")
async def remove_doc(doc_num: int):
    reset_doc(doc_num)
    return {"message": f"Document {doc_num} removed"}


@app.get("/analytics")
async def analytics():
    data = get_analytics(current_model)
    if data is None:
        return {"error": "No document loaded"}
    return data


class QuestionRequest(BaseModel):
    question: str
    model: str = "llama-3.3-70b-versatile"


class CompareRequest(BaseModel):
    question: str
    model: str = "llama-3.3-70b-versatile"


class ModelRequest(BaseModel):
    model: str


@app.post("/ask")
async def ask(req: QuestionRequest):
    result = ask_question(req.question, req.model)
    return result


@app.post("/compare")
async def compare(req: CompareRequest):
    result = compare_documents(req.question, req.model)
    return result


@app.post("/set-model")
async def set_model(req: ModelRequest):
    global current_model
    current_model = req.model
    return {"message": f"Model set to {req.model}"}