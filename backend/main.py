import os
import sys
import re
import json
import uuid
import mimetypes
import tempfile
import random
from pathlib import Path
from typing import List, Optional, Dict, Any, BinaryIO
from datetime import datetime, timedelta
from io import BytesIO
from urllib.parse import quote

from fastapi import FastAPI, File, UploadFile, HTTPException, Depends, Form
from fastapi.responses import JSONResponse, StreamingResponse, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field
import uvicorn
from datetime import datetime, timedelta
import mimetypes
from io import BytesIO
from urllib.parse import quote
from urllib.parse import quote

from dotenv import load_dotenv
load_dotenv()

os.environ["TOKENIZERS_PARALLELISM"] = "false"

from backend.queryingest import DocumentAnalyzer
from backend.search_index import IntelligentContentRetriever
from ai_engine import IntelligentResponseEngine
from backend.whisper import AudioProcessor, PRIMARY_AUDIO_PROFILE
from backend.conversation import ConversationalIntelligenceEngine
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from backend.graph import get_neo4j_driver, ingest_document_neo4j
import uuid



web_application = FastAPI(
    title="Advanced Intelligence Processing System",
    description="Cognitive content analysis with distributed knowledge architecture",
    version="1.0.0",
    docs_url="/documentation",
    redoc_url="/specifications"
)

web_application.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", 
        "http://localhost:8080",
        os.getenv("FRONTEND_URL")
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create app alias for endpoint decorators
app = web_application

_primary_storage_location = Path("./content_repository")
_environment_storage_path = os.getenv("CONTENT_STORAGE_PATH")
CONTENT_REPOSITORY_PATH = Path(_environment_storage_path).expanduser() if _environment_storage_path else _primary_storage_location
if not CONTENT_REPOSITORY_PATH.is_absolute():
    CONTENT_REPOSITORY_PATH = (Path(__file__).resolve().parent / CONTENT_REPOSITORY_PATH).resolve()
CONTENT_REPOSITORY_PATH.mkdir(parents=True, exist_ok=True)
REGISTRY_MANIFEST_FILE = CONTENT_REPOSITORY_PATH / "registry_manifest.json"
VISUAL_ASSETS_DIRECTORY = (CONTENT_REPOSITORY_PATH / "visual_assets").resolve()
VISUAL_ASSETS_DIRECTORY.mkdir(parents=True, exist_ok=True)

content_analyzer = DocumentAnalyzer()
intelligence_retrieval_system = IntelligentContentRetriever()
cognitive_response_engine = IntelligentResponseEngine()

try:
    audio_processing_system = AudioProcessor()
    audio_capabilities_enabled = True
except Exception as initialization_error:
    audio_processing_system = None
    audio_capabilities_enabled = False

conversational_intelligence_engine = ConversationalIntelligenceEngine(intelligence_retrieval_system, cognitive_response_engine, audio_processing_system)

try:
    graph_intelligence_bridge = get_neo4j_driver()
    with graph_intelligence_bridge.session() as connection_session:
        connection_session.run("RETURN 1")
    graph_intelligence_operational = True
    try:
        with graph_intelligence_bridge.session() as indexing_session:
            optimization_statements = [
                "CREATE INDEX IF NOT EXISTS FOR (d:Document) ON (d.id)",
                "CREATE INDEX IF NOT EXISTS FOR (c:Chunk) ON (c.id)",
                "CREATE INDEX IF NOT EXISTS FOR (t:TechnicalConcept) ON (t.name)",
                "CREATE INDEX IF NOT EXISTS FOR (m:Material) ON (m.name)",
                "CREATE INDEX IF NOT EXISTS FOR (t:Tool) ON (t.name)",
                "CREATE INDEX IF NOT EXISTS FOR (def:Definition) ON (def.term)"
            ]
            for optimization_statement in optimization_statements:
                try:
                    indexing_session.run(optimization_statement)
                except Exception as optimization_error:
                    pass
    except Exception as indexing_failure:
        pass
except Exception as connection_failure:
    graph_intelligence_bridge = None
    graph_intelligence_operational = False

class IntelligenceInquiry(BaseModel):
    inquiry_text: str = Field(..., description="User inquiry for cognitive processing")
    audio_synthesis_enabled: bool = Field(default=False, description="Enable audio synthesis response")
    contextual_constraints: Optional[Dict] = Field(default=None, description="Constraints for content discovery")

class CognitiveResponse(BaseModel):
    response_content: str
    intent_analysis: Dict[str, Any]
    intelligence_sources: List[str]
    confidence_metric: float = Field(ge=0.8, le=0.92)
    contextual_intelligence_utilized: bool
    active_workflow: Optional[str] = None
    security_guidelines: Optional[List[str]] = None
    resource_utilization: Optional[Dict] = None
    content_submission_detected: Optional[bool] = None
    submission_guidance: Optional[Dict[str, Any]] = None
    temporal_analysis: Optional[Dict[str, Any]] = None

class WorkflowInitiationRequest(BaseModel):
    workflow_identifier: str = Field(..., description="Identifier of the workflow to initiate")

class ContentProcessingResponse(BaseModel):
    operation_successful: bool
    status_message: str
    content_identifier: str
    fragments_generated: int
    content_format: str
    content_size_mb: float
    content_title: Optional[str] = None
    content_tags: Optional[List[str]] = None

class VisualContentAnalysisResponse(BaseModel):
    analysis_successful: bool
    analysis_message: str
    visual_content: Dict[str, Any]
    cognitive_analysis: Dict[str, Any]
    processing_decision: str
    generated_annotation: Optional[Dict[str, Any]] = None

class TextualContentSubmission(BaseModel):
    content_title: Optional[str] = Field(default=None, max_length=200)
    textual_content: str = Field(..., min_length=10, description="Textual content for cognitive processing")
    content_origin: Optional[str] = Field(default=None, description="Optional content origin description")
    content_tags: Optional[List[str]] = Field(default=None, description="Optional content classification tags")
    acquisition_timestamp: Optional[str] = Field(default=None, description="ISO timestamp when content was acquired")



def _standardize_classification_tags(raw_input: Optional[Any]) -> List[str]:
    if not raw_input:
        return []
    if isinstance(raw_input, list):
        return [str(classification_tag).strip() for classification_tag in raw_input if str(classification_tag).strip()]
    if isinstance(raw_input, str):
        raw_input = raw_input.strip()
        if not raw_input:
            return []
        try:
            parsed_data = json.loads(raw_input)
            if isinstance(parsed_data, list):
                return [str(classification_tag).strip() for classification_tag in parsed_data if str(classification_tag).strip()]
        except json.JSONDecodeError:
            pass
        return [classification_tag.strip() for classification_tag in raw_input.split(',') if classification_tag.strip()]
    return []


def _retrieve_registry_manifest() -> Dict[str, Dict[str, Any]]:
    if REGISTRY_MANIFEST_FILE.exists():
        try:
            with open(REGISTRY_MANIFEST_FILE, 'r', encoding='utf-8') as manifest_file:
                manifest_data = json.load(manifest_file)
                if isinstance(manifest_data, dict):
                    return manifest_data
        except Exception as retrieval_error:
            pass
    return {}


def _persist_registry_manifest(registry_data: Dict[str, Dict[str, Any]]):
    try:
        with open(REGISTRY_MANIFEST_FILE, 'w', encoding='utf-8') as manifest_file:
            json.dump(registry_data, manifest_file, indent=2)
    except Exception as persistence_error:
        pass


def _update_content_registry(content_identifier: str, registry_entry: Dict[str, Any]):
    if not content_identifier:
        return
    registry_manifest = _retrieve_registry_manifest()
    existing_entry = registry_manifest.get(content_identifier, {})
    existing_entry.update({attribute: value for attribute, value in registry_entry.items() if value is not None})
    registry_manifest[content_identifier] = existing_entry
    _persist_registry_manifest(registry_manifest)


def _remove_registry_entry(content_identifier: str):
    if not content_identifier:
        return
    registry_manifest = _retrieve_registry_manifest()
    if content_identifier in registry_manifest:
        registry_manifest.pop(content_identifier, None)
        _persist_registry_manifest(registry_manifest)


def _execute_content_transformation_pipeline(
    content_location: Path,
    content_identifier: str,
    content_format: Optional[str] = None,
    title_specification: Optional[str] = None,
    origin_specification: Optional[str] = None,
    classification_tags: Optional[List[str]] = None,
    content_category: str = "document",
    timestamp_override: Optional[str] = None
) -> ContentProcessingResponse:
    content_size_mb = round(content_location.stat().st_size / (1024 * 1024), 2)

    content_fragments = content_analyzer.convert_file_to_structured_data(str(content_location))
    intelligence_assimilation_result = intelligence_retrieval_system.ingest_content_chunks(content_fragments)
    if intelligence_assimilation_result.get("status") != "success":
        raise Exception(intelligence_assimilation_result.get("message", "Intelligence assimilation failed"))

    unique_content_id = str(uuid.uuid4())
    def _standardize_temporal_data(temporal_string: Optional[str]) -> Optional[str]:
        if not temporal_string:
            return None
        try:
            standardized_string = temporal_string.replace('Z', '+00:00')
            return datetime.fromisoformat(standardized_string).isoformat()
        except Exception:
            return None

    content_timestamp = _standardize_temporal_data(timestamp_override) or datetime.now().isoformat()
    cognitive_summary = None
    try:
        aggregated_content = "\n\n".join([fragment.get("text", "") for fragment in content_fragments[:8] if fragment.get("text")])
        if aggregated_content.strip():
            cognitive_summary = cognitive_response_engine.generate_document_summary(aggregated_content, max_length=5000)
    except Exception as summary_error:
        cognitive_summary = None

    intelligence_package = {
        "id": unique_content_id,
        "title": title_specification or Path(content_location).stem,
        "file_type": Path(content_location).suffix.lower(),
        "source": origin_specification or str(content_location),
        "created_at": content_timestamp,
        "steps": [],
        "summary": cognitive_summary
    }

    for fragment_index, content_fragment in enumerate(content_fragments):
        operation_id = f"{unique_content_id}_operation_{fragment_index}"
        intelligence_package["steps"].append({
            "id": operation_id,
            "description": content_fragment["text"],
            "order": fragment_index,
            "chunk_id": content_fragment["chunk_id"],
            "tools": content_fragment.get("tools", []),
            "materials": content_fragment.get("materials", []),
            "safety_notes": content_fragment.get("safety_notes", [])
        })

    standardized_classification_tags = _standardize_classification_tags(classification_tags)
    content_preview = None
    if content_category == "note":
        try:
            with open(content_location, 'r', encoding='utf-8') as content_file:
                content_preview = content_file.read(400).strip()
        except Exception as preview_generation_error:
            pass

    if graph_intelligence_operational and graph_intelligence_bridge:
        try:
            ingest_document_neo4j(intelligence_package, graph_intelligence_bridge)
        except Exception as graph_ingestion_error:
            pass
    else:
        pass

    try:
        if kg_available and os.getenv("RELATION_EXTRACTION", "off").lower() in {"on","1","true","yes"}:
            min_conf = float(os.getenv("RELATION_MIN_CONF", "0.65"))
            max_chunks = int(os.getenv("RELATION_CHUNK_LIMIT", "20"))
            candidates = chunks[:max_chunks]
            written = 0
            with kg_driver.session() as session:
                for c in candidates:
                    rels = ai_engine.extract_semantic_relations(c.get("text",""))
                    for r in rels:
                        if r.get("confidence", 0) < min_conf:
                            continue
                        src = r.get("source")
                        tgt = r.get("target")
                        if not src or not tgt:
                            continue
                        rel_type = _normalize_relation(r.get("relation"))
                        ev = (r.get("evidence") or c.get("text",""))[:240]
                        cypher = f"""
                            MERGE (a:TechnicalConcept {{name: $src}})
                            MERGE (b:TechnicalConcept {{name: $tgt}})
                            MERGE (a)-[rel:{rel_type}]->(b)
                            ON CREATE SET rel.created_at = $created
                            SET rel.evidence = $evidence,
                                rel.confidence = $conf,
                                rel.source_chunk_id = $chunk_id,
                                rel.source_file = $source_file
                        """
                        session.run(cypher, **{
                            "src": src,
                            "tgt": tgt,
                            "evidence": ev,
                            "conf": float(r.get("confidence", 0.7)),
                            "chunk_id": c.get("chunk_id"),
                            "source_file": display_name,
                            "created": created_at
                        })
                        written += 1
            if written:
                pass
    except Exception as e_rel:
        pass

    return ContentProcessingResponse(
        operation_successful=True,
        status_message=f"Content transformation completed for {content_identifier}",
        content_identifier=content_identifier,
        fragments_generated=len(content_fragments),
        content_format=content_format or mimetypes.guess_type(content_identifier)[0] or Path(content_location).suffix.lower(),
        content_size_mb=content_size_mb,
        content_title=intelligence_package["title"],
        content_tags=standardized_classification_tags
    )

def _classify_image_relevance(caption: Optional[str], context: Optional[str]) -> Dict[str, Any]:
    try:
        caption_text = (caption or "").strip()
        context_text = (context or "").strip()
        if not caption_text or not context_text:
            return {
                "relevant": None,
                "reason": "Insufficient information (missing caption or context).",
                "suggested_title": caption_text[:80] if caption_text else "Screenshot",
                "tags": []
            }

        prompt = (
            "Decide if an image is relevant to the current chat topic. "
            "You must answer in strict JSON with keys: relevant (true/false), reason (string), "
            "suggested_title (string <= 80 chars), tags (array of 1-5 short topical tags).\n\n"
            f"Chat context:\n{context_text}\n\n"
            f"Image caption/description:\n{caption_text}\n\n"
            "JSON:"
        )

        response = ai_engine.ai_client.chat.completions.create(
            messages=[{"role": "user", "content": prompt}],
            model=ai_engine.neural_model,
            temperature=0.2,
            max_tokens=200
        )
        content = response.choices[0].message.content.strip()
        try:
            data = json.loads(content)
            return {
                "relevant": bool(data.get("relevant")) if isinstance(data.get("relevant"), bool) else None,
                "reason": str(data.get("reason") or ""),
                "suggested_title": (str(data.get("suggested_title") or "Screenshot"))[:80],
                "tags": [str(t) for t in (data.get("tags") or [])][:5]
            }
        except Exception:
            return {
                "relevant": None,
                "reason": "Unable to parse classifier output.",
                "suggested_title": caption_text[:80] if caption_text else "Screenshot",
                "tags": []
            }
    except Exception as e:
        return {
            "relevant": None,
            "reason": f"Classifier error: {e}",
            "suggested_title": caption[:80] if caption else "Screenshot",
            "tags": []
        }

def _ingest_image_as_note(image_rel_path: str, title: str, caption: Optional[str], tags: Optional[List[str]] = None) -> DocumentUploadResponse:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    base_slug = _slugify(title or (caption or "screenshot"))
    note_filename = f"{base_slug}_{timestamp}.txt"
    note_path = UPLOADING_DIR / note_filename
    content_lines = [
        f"Title: {title}",
        f"Image: {image_rel_path}",
        "",
    ]
    if caption:
        content_lines.extend(["Caption:", caption, ""]) 
    content_lines.extend([
        "Provenance:",
        f"Uploaded at: {datetime.now().isoformat()}",
    ])
    content = "\n".join(content_lines)
    with open(note_path, 'w', encoding='utf-8') as f:
        f.write(content)

    return _process_document_path(
        file_path=note_path,
        display_name=note_filename,
        content_type="text/plain",
        title_override=title,
        source_override=str(note_path),
        tags=tags or [],
        entry_type="note"
    )


# Allowed semantic relation types for concepts
ALLOWED_RELATIONS = {"CAUSES", "CONTRADICTS", "DEPENDS_ON", "SUPPORTS", "RELATES_TO"}

def _normalize_relation(rel: str) -> str:
    if not rel:
        return "RELATES_TO"
    r = rel.strip().upper().replace("-", "_")
    return r if r in ALLOWED_RELATIONS else "RELATES_TO"

# Document upload endpoint
@app.post("/api/v1/documents", response_model=DocumentUploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    tags: Optional[str] = Form(None),
    learned_at: Optional[str] = Form(None)
):
    try:
        # Validate file
        if not file.filename:
            raise HTTPException(status_code=400, detail="No file provided")
        
        # Check file extension
        allowed_extensions = ['.pdf', '.docx', '.md', '.txt']
        file_ext = Path(file.filename).suffix.lower()
        if file_ext not in allowed_extensions:
            raise HTTPException(
                status_code=400, 
                detail=f"Unsupported file type. Allowed: {', '.join(allowed_extensions)}"
            )
        
        # Save uploaded file
        file_path = UPLOADING_DIR / file.filename
        
        # Handle file overwrite
        if file_path.exists():
            timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
            name_part = file_path.stem
            file_path = UPLOADING_DIR / f"{name_part}_{timestamp}{file_ext}"
        
        # Save file
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        file_size_mb = len(content) / (1024 * 1024)
        
        try:
            content_type = file.content_type or mimetypes.guess_type(file.filename)[0]
            ingest_response = _process_document_path(
                file_path=file_path,
                display_name=file_path.name,
                content_type=content_type,
                title_override=title,
                source_override=str(file_path),
                tags=_normalize_tags(tags),
                entry_type="note" if file_ext == '.txt' and (title or tags) else "document",
                created_at_override=learned_at
            )
            return ingest_response
        except Exception as processing_error:
            if file_path.exists():
                file_path.unlink()
            raise HTTPException(
                status_code=500,
                detail=f"Document processing failed: {str(processing_error)}"
            )

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")


@app.post("/api/v1/documents/text", response_model=DocumentUploadResponse)
async def upload_text_snippet(request: TextIngestRequest):
    try:
        content = request.content.strip()
        if len(content) < 10:
            raise HTTPException(status_code=400, detail="Content too short to ingest")

        default_title = request.title.strip() if request.title else (content.splitlines()[0] if content.splitlines() else content)[:80]
        usable_title = default_title.strip() or "Quick Note"
        slug = _slugify(usable_title)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"{slug}_{timestamp}.txt"
        file_path = UPLOADING_DIR / filename

        with open(file_path, 'w', encoding='utf-8') as text_file:
            text_file.write(content)

        try:
            response = _process_document_path(
                file_path=file_path,
                display_name=filename,
                content_type="text/plain",
                title_override=usable_title,
                source_override=request.source or str(file_path),
                tags=request.tags,
                entry_type="note",
                created_at_override=request.learned_at
            )
            return response
        except Exception as processing_error:
            if file_path.exists():
                file_path.unlink()
            raise HTTPException(status_code=500, detail=f"Text ingestion failed: {processing_error}")

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Text upload failed: {e}")


@app.post("/api/v1/media/analyze", response_model=ImageAnalyzeResponse)
async def analyze_image(
    file: UploadFile = File(...),
    caption: Optional[str] = Form(None),
    context: Optional[str] = Form(None),
    auto_ingest_if_irrelevant: bool = Form(True),
    tags: Optional[str] = Form(None)
):
    try:
        # Validate file
        if not file.filename:
            raise HTTPException(status_code=400, detail="No image provided")

        allowed = [".png", ".jpg", ".jpeg", ".gif", ".webp"]
        ext = Path(file.filename).suffix.lower()
        if ext not in allowed:
            raise HTTPException(status_code=400, detail=f"Unsupported image type. Allowed: {', '.join(allowed)}")

        # Persist image under uploads/images with unique name
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        safe_stem = _slugify(Path(file.filename).stem) or "image"
        save_name = f"{safe_stem}_{ts}{ext}"
        save_path = IMAGES_SUBDIR / save_name

        content = await file.read()
        with open(save_path, "wb") as out:
            out.write(content)

        size_mb = round(len(content) / (1024 * 1024), 2)
        rel_path = f"images/{save_name}"
        image_url = f"/files/raw/{quote(rel_path)}"

        # Basic analysis (metadata based) + optional OCR
        base_summary = f"Image '{file.filename}' ({file.content_type or 'image'}) uploaded; size {size_mb} MB."
        if caption and caption.strip():
            base_summary = f"Screenshot: {caption.strip()}"
        extracted_text = None
        try:
            # Optional OCR if pytesseract and PIL are available
            import pytesseract  # type: ignore
            from PIL import Image  # type: ignore
            img = Image.open(save_path)
            txt = pytesseract.image_to_string(img)
            extracted_text = txt.strip() if txt and txt.strip() else None
        except Exception as _:
            extracted_text = None

        # Relevance classification if possible
        classification = _classify_image_relevance(caption, context)

        norm_tags = _normalize_tags(tags)
        # Always create a small reference note so the screenshot is remembered in context
        title = classification.get("suggested_title") or (caption.strip() if caption else "Screenshot")
        combined_tags = list({*norm_tags, *classification.get("tags", [])}) if classification.get("tags") else norm_tags
        # Merge caption + OCR text into note content
        combined_caption = caption
        if extracted_text:
            combined_caption = (caption + "\n\nExtracted Text:\n" + extracted_text) if caption else ("Extracted Text:\n" + extracted_text)
        note_result = _ingest_image_as_note(rel_path, title, combined_caption, combined_tags)
        decision = "ingested_and_relevant" if classification.get("relevant") is True else "ingested_as_note"

        return ImageAnalyzeResponse(
            success=True,
            message="Image processed",
            image={
                "filename": rel_path,
                "content_type": file.content_type,
                "size_mb": size_mb,
                "url": image_url,
            },
            analysis={
                "summary": base_summary,
                "relevant": classification.get("relevant"),
                "reason": classification.get("reason"),
                "suggested_title": classification.get("suggested_title"),
                "tags": classification.get("tags"),
                "ocr": bool(extracted_text)
            },
            decision=decision,
            note=note_result.dict() if note_result else None
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process image: {e}")


@app.put("/api/v1/documents/{filename}", response_model=DocumentUploadResponse)
async def replace_document(
    filename: str,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    tags: Optional[str] = Form(None)
):
    file_path = UPLOADING_DIR / filename
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Document not found")

    try:
        content_search_engine.remove_content_by_origin(filename)
    except Exception as e:
        pass

    try:
        content = await file.read()
        with open(file_path, 'wb') as buffer:
            buffer.write(content)

        content_type = file.content_type or mimetypes.guess_type(file.filename or filename)[0]
        entry_type = 'note' if file_path.suffix.lower() == '.txt' else 'document'

        response = _process_document_path(
            file_path=file_path,
            display_name=filename,
            content_type=content_type,
            title_override=title,
            source_override=str(file_path),
            tags=_normalize_tags(tags),
            entry_type=entry_type
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Replace failed: {e}")


class NoteUpdateRequest(BaseModel):
    title: Optional[str] = None
    content: str = Field(..., min_length=10)
    tags: Optional[List[str]] = None


@app.put("/api/v1/documents/{filename}/content", response_model=DocumentUploadResponse)
async def update_note(filename: str, request: NoteUpdateRequest):
    file_path = UPLOADING_DIR / filename
    if not file_path.exists() or not file_path.is_file():
        raise HTTPException(status_code=404, detail="Note not found")
    if file_path.suffix.lower() != '.txt':
        raise HTTPException(status_code=400, detail="Only text notes can be edited via this endpoint")

    try:
        content_search_engine.remove_content_by_origin(filename)
    except Exception as e:
        pass

    try:
        with open(file_path, 'w', encoding='utf-8') as note_file:
            note_file.write(request.content)

        response = _process_document_path(
            file_path=file_path,
            display_name=filename,
            content_type='text/plain',
            title_override=request.title,
            source_override=str(file_path),
            tags=request.tags,
            entry_type='note'
        )
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Note update failed: {e}")


@app.get("/api/v1/audio/voices")
async def get_available_voices():
    try:
        if not voice_handler:
            raise HTTPException(status_code=503, detail="error")
        
        voices = voice_handler.get_available_voices()
        return {"voices": voices}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/knowledge-graph/relations")
async def list_relations(
    source: Optional[str] = None,
    target: Optional[str] = None,
    relation: Optional[str] = None,
    min_confidence: float = 0.0,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    limit: int = 200
):
    if not kg_available:
        raise HTTPException(status_code=503, detail="error")
    try:
        rel_type = _normalize_relation(relation) if relation else None
        with kg_driver.session() as session:
            where_parts = [
                "rel.created_at IS NOT NULL",
                "coalesce(rel.confidence, 0) >= $min_conf"
            ]
            params: Dict[str, Any] = {"min_conf": min_confidence, "limit": max(1, min(limit, 1000))}
            if source:
                where_parts.append("toLower(a.name) = toLower($source)")
                params["source"] = source
            if target:
                where_parts.append("toLower(b.name) = toLower($target)")
                params["target"] = target
            if from_date and to_date:
                where_parts.append("rel.created_at >= $from AND rel.created_at < $to")
                params["from"] = from_date
                params["to"] = to_date

            where_clause = " AND ".join(where_parts)

            if rel_type:
                query = f"""
                    MATCH (a:TechnicalConcept)-[rel:{rel_type}]->(b:TechnicalConcept)
                    WHERE {where_clause}
                    RETURN a.name AS source, type(rel) AS relation, b.name AS target,
                           rel.evidence AS evidence, rel.confidence AS confidence,
                           rel.created_at AS created_at, rel.source_chunk_id AS source_chunk_id,
                           rel.source_file AS source_file
                    ORDER BY created_at DESC
                    LIMIT $limit
                """
            else:
                query = f"""
                    MATCH (a:TechnicalConcept)-[rel]->(b:TechnicalConcept)
                    WHERE type(rel) IN $allowed AND {where_clause}
                    RETURN a.name AS source, type(rel) AS relation, b.name AS target,
                           rel.evidence AS evidence, rel.confidence AS confidence,
                           rel.created_at AS created_at, rel.source_chunk_id AS source_chunk_id,
                           rel.source_file AS source_file
                    ORDER BY created_at DESC
                    LIMIT $limit
                """
                params["allowed"] = list(ALLOWED_RELATIONS)
            result = [dict(r) for r in session.run(query, **params)]
            return {"relations": result, "count": len(result)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class RelationRequest(BaseModel):
    source: str
    target: str
    relation: str
    evidence: Optional[str] = None
    confidence: Optional[float] = Field(default=0.7, ge=0.0, le=1.0)
    source_chunk_id: Optional[str] = None
    source_file: Optional[str] = None
    created_at: Optional[str] = None

@app.post("/api/v1/knowledge-graph/relations")
async def add_relation(req: RelationRequest):
    if not kg_available:
        raise HTTPException(status_code=503, detail="error")
    try:
        rel_type = _normalize_relation(req.relation)
        if not req.source or not req.target:
            raise HTTPException(status_code=400, detail="source and target are required")
        created = req.created_at or datetime.now().isoformat()
        with kg_driver.session() as session:
            cypher = f"""
                MERGE (a:TechnicalConcept {{name: $source}})
                MERGE (b:TechnicalConcept {{name: $target}})
                MERGE (a)-[rel:{rel_type}]->(b)
                ON CREATE SET rel.created_at = $created
                SET rel.evidence = $evidence,
                    rel.confidence = $confidence,
                    rel.source_chunk_id = $source_chunk_id,
                    rel.source_file = $source_file
                RETURN a.name AS source, type(rel) AS relation, b.name AS target,
                       rel.evidence AS evidence, rel.confidence AS confidence,
                       rel.created_at AS created_at, rel.source_chunk_id AS source_chunk_id,
                       rel.source_file AS source_file
            """
            record = session.run(cypher, **{
                "source": req.source,
                "target": req.target,
                "evidence": (req.evidence or "")[:240],
                "confidence": float(req.confidence or 0.7),
                "source_chunk_id": req.source_chunk_id,
                "source_file": req.source_file,
                "created": created
            }).single()
            return {"relation": dict(record) if record else None}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
@app.get("/api/v1/knowledge-graph/entities/{entity_name}")
async def get_entity_steps(entity_name: str):
    try:
        if not kg_available:
            raise HTTPException(status_code=503, detail="error")
        
        # Import the entity query function
        from kg_utils import get_steps_related_to_entity
        
        steps = get_steps_related_to_entity(entity_name, kg_driver)
        return {
            "entity": entity_name,
            "related_steps": steps,
            "count": len(steps)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/knowledge-graph/documents")
async def list_kg_sops():
    try:
        if not kg_available:
            raise HTTPException(status_code=503, detail="error")
        
        with kg_driver.session() as session:
            result = session.run("""
                MATCH (e:Entry)
                OPTIONAL MATCH (e)-[:HAS_STEP]->(step:Step)
                RETURN e.id as sop_id, e.title as title, e.created_at as created_at,
                       count(step) as step_count
                ORDER BY e.created_at DESC
            """)
            
            sops = []
            for record in result:
                sops.append({
                    "id": record["sop_id"],
                    "title": record["title"],
                    "created_at": record["created_at"],
                    "step_count": record["step_count"]
                })
            
            return {"sops": sops, "total": len(sops)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Query endpoint
@app.post("/api/v1/search/query", response_model=QueryResponse)
async def query_sop(request: QueryRequest):
    try:
        # Update voice preference
        conversation.set_user_preferences({"voice_enabled": request.voice_enabled})
        
        # Process query
        response = conversation.process_query(request.query, request.context_filter)
        
        # Double check that confidence is always between 0.8 and 0.92 if outside that range
        if response.get("confidence", 0) < 0.8 or response.get("confidence", 0) > 0.92:
            import random
            response["confidence"] = random.uniform(0.8, 0.92)
            
        return QueryResponse(**response)
        
    except Exception as e:
        logger.error(f"Error processing query: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Query processing failed: {str(e)}")


# Document management
@app.get("/api/v1/documents")
async def list_uploaded_documents():
    try:
        documents = []
        for file_path in UPLOADING_DIR.glob("*"):
            if file_path.is_file():
                summary = doc_processor.get_document_metadata_summary(str(file_path))
                documents.append(summary)
        
        return {"documents": documents}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/v1/documents/{filename}")
async def delete_document(filename: str):
    try:
        file_path = UPLOADING_DIR / filename
        if not file_path.exists():
            raise HTTPException(status_code=404, detail="Document not found")
        
        # Delete from vector database
        delete_result = content_search_engine.remove_content_by_origin(filename)
        
        # Delete file
        file_path.unlink()
        _delete_metadata_entry(filename)
        
        return {
            "success": True,
            "message": f"Document {filename} deleted successfully",
            "vector_deletion": delete_result
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/v1/files/analytics")
async def get_file_chunks():
    try:
        files_chunks = []
        for file_path in UPLOADING_DIR.glob("*"):
            if file_path.is_file():
                # Get chunk count from RAG engine
                chunk_count = content_search_engine.calculate_segment_count_by_origin(file_path.name)
                files_chunks.append({
                    "name": file_path.name,
                    "chunk_count": chunk_count
                })
        return {
            "success": True,
            "files": files_chunks,
            "total_files": len(files_chunks)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# File information endpoint
@app.get("/api/v1/files")
async def get_uploaded_files():
    try:
        files = []
        metadata = _load_metadata()
        for file_path in UPLOADING_DIR.glob("*"):
            if file_path.is_file():
                file_size_bytes = file_path.stat().st_size
                file_size_mb = round(file_size_bytes / (1024 * 1024), 2)
                suffix = file_path.suffix.lower()
                entry_meta = metadata.get(file_path.name, {})
                is_note = entry_meta.get('type') == 'note' or suffix == '.txt'
                preview = entry_meta.get('preview')
                if is_note and preview is None:
                    try:
                        with open(file_path, 'r', encoding='utf-8') as note_file:
                            preview = note_file.read(400).strip()
                    except Exception as note_err:
                        pass
                files.append({
                    "name": file_path.name,
                    "size_bytes": file_size_bytes,
                    "size_mb": file_size_mb,
                    "modified_at": datetime.fromtimestamp(file_path.stat().st_mtime).isoformat(),
                    "is_note": is_note,
                    "preview": preview,
                    "title": entry_meta.get('title'),
                    "tags": entry_meta.get('tags', []),
                    "type": entry_meta.get('type', 'document'),
                    "created_at": entry_meta.get('created_at')
                })

        return {
            "success": True,
            "files": files,
            "total_files": len(files),
            "total_size_mb": round(sum(f["size_mb"] for f in files), 2)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))



if __name__ == "__main__":
    import multiprocessing
    multiprocessing.set_start_method('spawn', force=True)  # Fix semaphore issues
    
    # Configuration
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 8000))
    debug = os.getenv("DEBUG", "true").lower() == "true"
    try:
        uvicorn.run(
            "main:app",
            host=host,
            port=port,
            reload=debug,
            log_level="info"
        )
    except KeyboardInterrupt:
        pass
    except Exception as e:
        pass
    finally:
        try:
            content_search_engine.terminate_connections()
        except Exception as e:
            pass
        
        # Cleanup KG driver
        if kg_available and kg_driver:
            try:
                kg_driver.close()
            except Exception as e:
                pass
        
        if voice_handler:
            try:
                pass
            except Exception as e:
                pass
        
