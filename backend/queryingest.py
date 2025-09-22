import os
import logging
import re
import hashlib
import json
import time
from datetime import datetime
from collections import Counter
from langchain.text_splitter import RecursiveCharacterTextSplitter
from pathlib import Path
import PyPDF2
from docx import Document
from typing import List, Dict, Tuple, Set, Optional
import magic
import mimetypes

try:
    import spacy
    import textstat
    import nltk
    from nltk.corpus import stopwords
    from nltk.tokenize import word_tokenize, sent_tokenize
    nlp_processor = spacy.load('en_core_web_sm')
    nltk_available = True
except Exception:
    nlp_processor = None
    nltk_available = False

try:
    import pdfplumber
    import fitz
    advanced_pdf_available = True
except Exception:
    advanced_pdf_available = False

logging.basicConfig(level=logging.INFO)
activity_logger = logging.getLogger(__name__)

class DocumentAnalyzer:
    def __init__(self):
        self.content_divider = RecursiveCharacterTextSplitter(
            chunk_size=int(os.getenv('CHUNK_SIZE', 1000)),
            chunk_overlap=int(os.getenv('CHUNK_OVERLAP', 220)),
            separators=["\n\n", "\n", ".", "!", "?", ",", " ", ""]
        )
        self.compatible_formats = os.getenv('ALLOWED_EXTENSIONS', '.pdf,.docx,.md,.txt').split(',')
        self.processing_cache = {}
        self.content_fingerprints = {}
        self.quality_thresholds = {
            'min_readability': 30,
            'max_complexity': 80,
            'min_content_length': 50
        }
        self.extraction_modes = ['standard', 'enhanced', 'deep_analysis']
        self.language_detection_enabled = True
        self.metadata_enrichment = True
    
    def validate_file_compatibility(self, file_path: str) -> Dict[str, any]:
        try:
            file_extension = Path(file_path).suffix.lower()
            file_size = os.path.getsize(file_path)
            
            validation_result = {
                'is_valid': True,
                'file_extension': file_extension,
                'file_size_mb': round(file_size / (1024 * 1024), 2),
                'mime_type': self._detect_mime_type(file_path),
                'encoding': self._detect_encoding(file_path),
                'content_hash': self._generate_content_hash(file_path),
                'security_scan': self._perform_security_scan(file_path),
                'issues': []
            }
            
            if file_extension not in self.compatible_formats:
                validation_result['is_valid'] = False
                validation_result['issues'].append(f"Unsupported format: {file_extension}")
            
            size_limit = 50 * 1024 * 1024
            if file_size > size_limit:
                validation_result['is_valid'] = False
                validation_result['issues'].append("File exceeds size limit")
            
            if not validation_result['security_scan']['is_safe']:
                validation_result['is_valid'] = False
                validation_result['issues'].extend(validation_result['security_scan']['threats'])
            
            return validation_result
        except Exception as error:
            activity_logger.error(f"File validation failed: {str(error)}")
            return {'is_valid': False, 'error': str(error)}
    
    def process_document_content(self, file_path: str, processing_mode: str = 'enhanced') -> List[Dict]:
        try:
            start_time = time.time()
            
            validation_result = self.validate_file_compatibility(file_path)
            if not validation_result['is_valid']:
                raise ValueError(f"File validation failed: {validation_result.get('issues', [])}")
            
            content_hash = validation_result['content_hash']
            if content_hash in self.processing_cache:
                activity_logger.info(f"Using cached result for {Path(file_path).name}")
                return self.processing_cache[content_hash]
            
            file_extension = Path(file_path).suffix.lower()
            extraction_method = self._select_extraction_method(file_extension, processing_mode)
            
            raw_content = extraction_method(file_path)
            
            if processing_mode == 'deep_analysis':
                content_analysis = self._perform_deep_content_analysis(raw_content)
            else:
                content_analysis = {}
            
            cleaned_content = self._clean_text_content(raw_content)
            if not cleaned_content.strip():
                raise ValueError("No extractable content found in document")
            
            document_structure = self._parse_document_structure(cleaned_content, file_extension)
            content_quality = self._assess_content_quality(cleaned_content)
            
            if nlp_processor and processing_mode in ['enhanced', 'deep_analysis']:
                nlp_doc = nlp_processor(cleaned_content)
                sentence_list = [sent.text for sent in nlp_doc.sents]
                content_chunks = self._create_semantic_chunks(sentence_list)
                linguistic_features = self._extract_linguistic_features(nlp_doc)
            else:
                content_chunks = self.content_divider.split_text(cleaned_content)
                linguistic_features = {}
            
            processed_chunks = []
            for chunk_idx, content_chunk in enumerate(content_chunks):
                section_context = self._find_chunk_section(content_chunk, document_structure)
                
                chunk_data = {
                    'text': self._clean_text_content(content_chunk),
                    'chunk_id': chunk_idx,
                    'source': Path(file_path).name,
                    'file_type': file_extension,
                    'file_path': file_path,
                    'chunk_size': len(content_chunk),
                    'processing_timestamp': datetime.now().isoformat(),
                    'processing_mode': processing_mode,
                    'content_hash': hashlib.md5(content_chunk.encode()).hexdigest(),
                    'section': section_context,
                    'procedures': self._extract_procedure_steps(content_chunk),
                    'alerts': self._extract_alert_messages(content_chunk),
                    'keywords': self._extract_domain_terms(content_chunk),
                    'metrics': self._extract_numeric_values(content_chunk),
                    'references': self._extract_figure_references(content_chunk),
                    'glossary': self._extract_term_definitions(content_chunk),
                    'equipment': self._extract_tool_mentions(content_chunk),
                    'components': self._extract_material_mentions(content_chunk),
                    'readability_score': self._calculate_readability(content_chunk),
                    'sentiment_analysis': self._analyze_sentiment(content_chunk),
                    'entity_extraction': self._extract_named_entities(content_chunk),
                    'topic_classification': self._classify_content_topic(content_chunk),
                    'embedding': None
                }
                
                if processing_mode == 'deep_analysis':
                    chunk_data.update({
                        'complexity_metrics': self._calculate_text_complexity(content_chunk),
                        'semantic_density': self._calculate_semantic_density(content_chunk),
                        'information_entropy': self._calculate_information_entropy(content_chunk)
                    })
                
                processed_chunks.append(chunk_data)
            
            processing_time = time.time() - start_time
            
            result = {
                'chunks': processed_chunks,
                'document_metadata': {
                    'total_chunks': len(processed_chunks),
                    'processing_time_seconds': round(processing_time, 2),
                    'content_quality': content_quality,
                    'linguistic_features': linguistic_features,
                    'document_structure': document_structure,
                    'content_analysis': content_analysis
                }
            }
            
            self.processing_cache[content_hash] = result
            
            activity_logger.info(f"Document processing complete: {Path(file_path).name} produced {len(content_chunks)} chunks in {processing_time:.2f}s")
            return result
        except Exception as error:
            activity_logger.error(f"Document processing failed for {file_path}: {str(error)}")
            raise

    def _select_extraction_method(self, file_extension: str, processing_mode: str):
        if file_extension == '.pdf':
            if processing_mode == 'deep_analysis' and advanced_pdf_available:
                return self._extract_pdf_content_advanced
            return self._extract_pdf_content
        elif file_extension == '.docx':
            return self._extract_docx_content
        elif file_extension in ['.md', '.markdown']:
            return self._extract_markdown_content
        elif file_extension == '.txt':
            return self._extract_text_content
        else:
            raise ValueError(f"Unsupported file type: {file_extension}")

    def _perform_deep_content_analysis(self, content: str) -> Dict:
        analysis = {}
        try:
            if nltk_available:
                tokens = word_tokenize(content.lower())
                analysis['word_frequency'] = dict(Counter(tokens).most_common(20))
                analysis['vocabulary_richness'] = len(set(tokens)) / len(tokens) if tokens else 0
            
            analysis['content_patterns'] = self._identify_content_patterns(content)
            analysis['structural_elements'] = self._analyze_document_structure(content)
            
        except Exception as e:
            activity_logger.warning(f"Deep content analysis failed: {str(e)}")
        
        return analysis

    def _assess_content_quality(self, content: str) -> Dict:
        quality_metrics = {
            'length_score': min(len(content) / 1000, 10),
            'readability_score': self._calculate_readability(content),
            'coherence_score': self._calculate_coherence(content),
            'information_density': self._calculate_information_density(content)
        }
        
        overall_score = sum(quality_metrics.values()) / len(quality_metrics)
        quality_metrics['overall_quality'] = round(overall_score, 2)
        
        return quality_metrics

    def _extract_linguistic_features(self, nlp_doc) -> Dict:
        features = {}
        try:
            features['sentence_count'] = len(list(nlp_doc.sents))
            features['token_count'] = len(nlp_doc)
            features['entity_count'] = len(nlp_doc.ents)
            features['pos_distribution'] = dict(Counter([token.pos_ for token in nlp_doc]))
            features['dependency_patterns'] = self._extract_dependency_patterns(nlp_doc)
        except Exception as e:
            activity_logger.warning(f"Linguistic feature extraction failed: {str(e)}")
        
        return features

    def _calculate_readability(self, text: str) -> float:
        try:
            if textstat:
                return textstat.flesch_reading_ease(text)
        except Exception:
            pass
        return 50.0

    def _analyze_sentiment(self, text: str) -> Dict:
        try:
            if nlp_processor:
                doc = nlp_processor(text)
                sentiment_scores = {'positive': 0, 'negative': 0, 'neutral': 0}
                for sent in doc.sents:
                    if hasattr(sent, 'sentiment'):
                        if sent.sentiment > 0.1:
                            sentiment_scores['positive'] += 1
                        elif sent.sentiment < -0.1:
                            sentiment_scores['negative'] += 1
                        else:
                            sentiment_scores['neutral'] += 1
                return sentiment_scores
        except Exception:
            pass
        return {'neutral': 1}

    def _extract_named_entities(self, text: str) -> List[Dict]:
        entities = []
        try:
            if nlp_processor:
                doc = nlp_processor(text)
                for ent in doc.ents:
                    entities.append({
                        'text': ent.text,
                        'label': ent.label_,
                        'start': ent.start_char,
                        'end': ent.end_char
                    })
        except Exception:
            pass
        return entities

    def _classify_content_topic(self, text: str) -> List[str]:
        topics = []
        try:
            topic_keywords = {
                'technical': ['algorithm', 'system', 'process', 'method', 'technology'],
                'procedural': ['step', 'procedure', 'instruction', 'guide', 'manual'],
                'analytical': ['analysis', 'data', 'result', 'conclusion', 'finding'],
                'descriptive': ['description', 'overview', 'summary', 'introduction']
            }
            
            text_lower = text.lower()
            for topic, keywords in topic_keywords.items():
                if any(keyword in text_lower for keyword in keywords):
                    topics.append(topic)
        except Exception:
            pass
        return topics or ['general']

    def _calculate_text_complexity(self, text: str) -> Dict:
        complexity = {}
        try:
            sentences = sent_tokenize(text) if nltk_available else text.split('.')
            words = word_tokenize(text) if nltk_available else text.split()
            
            complexity['sentence_count'] = len(sentences)
            complexity['word_count'] = len(words)
            complexity['avg_sentence_length'] = len(words) / len(sentences) if sentences else 0
            complexity['unique_word_ratio'] = len(set(words)) / len(words) if words else 0
        except Exception:
            pass
        return complexity

    def _calculate_semantic_density(self, text: str) -> float:
        try:
            if nlp_processor:
                doc = nlp_processor(text)
                content_words = [token for token in doc if not token.is_stop and not token.is_punct]
                return len(content_words) / len(doc) if doc else 0
        except Exception:
            pass
        return 0.5

    def _calculate_information_entropy(self, text: str) -> float:
        try:
            import math
            words = text.lower().split()
            word_freq = Counter(words)
            total_words = len(words)
            
            entropy = 0
            for count in word_freq.values():
                probability = count / total_words
                entropy -= probability * math.log2(probability)
            
            return entropy
        except Exception:
            pass
        return 0.0

    def _identify_content_patterns(self, content: str) -> List[str]:
        patterns = []
        try:
            if re.search(r'\d+\.\s+', content):
                patterns.append('numbered_list')
            if re.search(r'[-*•]\s+', content):
                patterns.append('bullet_points')
            if re.search(r'#{1,6}\s+', content):
                patterns.append('markdown_headers')
            if re.search(r'\b(Figure|Table|Chart)\s+\d+', content, re.IGNORECASE):
                patterns.append('references')
        except Exception:
            pass
        return patterns

    def _analyze_document_structure(self, content: str) -> Dict:
        structure = {}
        try:
            structure['has_headers'] = bool(re.search(r'^#{1,6}\s+', content, re.MULTILINE))
            structure['has_lists'] = bool(re.search(r'^\s*[-*•]\s+', content, re.MULTILINE))
            structure['has_numbered_items'] = bool(re.search(r'^\s*\d+\.\s+', content, re.MULTILINE))
            structure['paragraph_count'] = len(re.split(r'\n\s*\n', content))
        except Exception:
            pass
        return structure

    def _calculate_coherence(self, text: str) -> float:
        try:
            sentences = sent_tokenize(text) if nltk_available else text.split('.')
            if len(sentences) < 2:
                return 5.0
            
            coherence_score = 0
            for i in range(len(sentences) - 1):
                current_words = set(word_tokenize(sentences[i].lower()) if nltk_available else sentences[i].lower().split())
                next_words = set(word_tokenize(sentences[i + 1].lower()) if nltk_available else sentences[i + 1].lower().split())
                
                if current_words and next_words:
                    overlap = len(current_words.intersection(next_words))
                    coherence_score += overlap / max(len(current_words), len(next_words))
            
            return (coherence_score / (len(sentences) - 1)) * 10
        except Exception:
            pass
        return 5.0

    def _calculate_information_density(self, text: str) -> float:
        try:
            words = word_tokenize(text.lower()) if nltk_available else text.lower().split()
            if not words:
                return 0
            
            stop_words_set = set(stopwords.words('english')) if nltk_available else set()
            content_words = [word for word in words if word not in stop_words_set and word.isalpha()]
            
            return len(content_words) / len(words)
        except Exception:
            pass
        return 0.5

    def _extract_dependency_patterns(self, nlp_doc) -> List[str]:
        patterns = []
        try:
            for token in nlp_doc:
                if token.dep_ in ['nsubj', 'dobj', 'pobj']:
                    patterns.append(f"{token.dep_}:{token.pos_}")
        except Exception:
            pass
        return list(set(patterns))

    def _extract_pdf_content_advanced(self, file_path: str) -> str:
        content = ""
        try:
            if advanced_pdf_available:
                with pdfplumber.open(file_path) as pdf:
                    for page_num, page in enumerate(pdf.pages):
                        page_text = page.extract_text()
                        if page_text:
                            content += f"\n--- Page {page_num + 1} ---\n" + page_text + "\n"
                        
                        tables = page.extract_tables()
                        for table in tables:
                            content += "\n[TABLE]\n"
                            for row in table:
                                content += " | ".join(str(cell) if cell else "" for cell in row) + "\n"
                            content += "[/TABLE]\n"
            else:
                content = self._extract_pdf_content(file_path)
        except Exception as error:
            raise ValueError(f"Advanced PDF extraction failed: {str(error)}")
        return content

    def _clean_text_content(self, raw_text: str) -> str:
        try:
            import re
            if not raw_text:
                return raw_text
            cleaned = re.sub(r"^\s*---\s*Page\s*\d+\s*---\s*$", "\n", raw_text, flags=re.MULTILINE)
            cleaned = re.sub(r"(\w)-\n(\w)", r"\1\2", cleaned)
            cleaned = re.sub(r"\n{2,}", "\n\n", cleaned)
            cleaned = re.sub(r"[ \t]+\n", "\n", cleaned)
            cleaned = re.sub(r"\s{3,}", "  ", cleaned)
            cleaned = re.sub(r"\b([A-Za-z])(\s[A-Za-z]){1,5}\b", lambda m: m.group(0).replace(" ", ""), cleaned)
            return cleaned.strip()
        except Exception:
            return raw_text
    
    def _extract_pdf_content(self, file_path: str) -> str:
        content_buffer = ""
        try:
            with open(file_path, 'rb') as pdf_stream:
                pdf_reader = PyPDF2.PdfReader(pdf_stream)
                for page_idx, page in enumerate(pdf_reader.pages):
                    page_text = page.extract_text()
                    if page_text:
                        content_buffer += f"\n--- Page {page_idx + 1} ---\n" + page_text + "\n"
        except Exception as error:
            raise ValueError(f"PDF content extraction failed: {str(error)}")
        return content_buffer
    
    def _extract_docx_content(self, file_path: str) -> str:
        content_builder = ""
        try:
            doc = Document(file_path)
            for paragraph in doc.paragraphs:
                if paragraph.text.strip():
                    content_builder += paragraph.text + "\n"
            
            for table in doc.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if cell.text.strip():
                            content_builder += cell.text + "\n"
        except Exception as error:
            raise ValueError(f"DOCX content extraction failed: {str(error)}")
        return content_builder
    
    def _extract_markdown_content(self, file_path: str) -> str:
        try:
            with open(file_path, 'r', encoding='utf-8') as md_file:
                content = md_file.read()
            return content
        except Exception as error:
            raise ValueError(f"Markdown content extraction failed: {str(error)}")
    
    def _extract_text_content(self, file_path: str) -> str:
        try:
            with open(file_path, 'r', encoding='utf-8') as txt_file:
                content = txt_file.read()
            return content
        except Exception as error:
            raise ValueError(f"Text content extraction failed: {str(error)}")
    
    def _extract_procedure_steps(self, content: str) -> List[str]:
        import re
        
        numeric_steps = re.findall(r'(?:^|\n)(\d+\.\s+.*?)(?=\n\d+\.|\n\n|\Z)', content, re.MULTILINE | re.DOTALL)
        letter_steps = re.findall(r'(?:^|\n)([a-z]\.\s+.*?)(?=\n[a-z]\.|\n\n|\Z)', content, re.MULTILINE | re.DOTALL)
        bullet_steps = re.findall(r'(?:^|\n)([-*•]\s+.*?)(?=\n[-*•]|\n\n|\Z)', content, re.MULTILINE | re.DOTALL)
        
        all_steps = numeric_steps + letter_steps + bullet_steps
        return [step.strip() for step in all_steps if step.strip()]
    
    def _extract_alert_messages(self, content: str) -> List[str]:
        import re
        
        notification_patterns = [
            r'(?i)(?:notice|alert|attention|note|reminder|observe)[:\s]+(.*?)(?=\n|$)',
            r'(?i)(?:📢|🔔|💡|⭐|🎯)\s*(.*?)(?=\n|$)',
            r'(?i)(?:significant|key|vital|crucial)[:\s]+(.*?)(?=\n|$)'
        ]
        
        alert_items = []
        for pattern in notification_patterns:
            matches = re.findall(pattern, content, re.MULTILINE | re.DOTALL)
            alert_items.extend([match.strip() for match in matches if match.strip()])
        
        return alert_items
    
    def _extract_domain_terms(self, content: str) -> List[str]:
        import re
        domain_lexicon = [
            r'methodology', r'process', r'system', r'protocol', r'structure',
            r'integration', r'data integration', r'analysis', r'strategy', r'management',
            r'machine learning', r'RNN', r'GRU', r'VAE', r'statistical', r'filtering',
            r'pattern recognition', r'monitoring', r'positioning', r'navigation', r'GNSS'
        ]
        found_terms = set()
        for term in domain_lexicon:
            term_matches = re.findall(r'\b' + term + r'\b', content, re.IGNORECASE)
            found_terms.update([match for match in term_matches])
        return list(found_terms)

    def _extract_numeric_values(self, content: str) -> List[str]:
        import re
        value_patterns = [
            r'\b\d+\.\d+%\b',
            r'\b\d+%\b',
            r'\b\d+,\d+\b',
            r'\b\d+\.\d+\b',
            r'\b\d+\b',
            r'\b(one|two|three|four|five|six|seven|eight|nine|ten)\b (ratio|rate|frequency|occurrences|iterations|cycles|measurements|observations|records|entries)'
        ]
        numeric_results = []
        for pattern in value_patterns:
            numeric_results.extend(re.findall(pattern, content, re.IGNORECASE))
        
        unique_values = set()
        for value in numeric_results:
            if isinstance(value, tuple):
                unique_values.add(' '.join(value))
            else:
                unique_values.add(value)
        return list(unique_values)

    def _extract_figure_references(self, content: str) -> List[str]:
        import re
        reference_patterns = [
            r'(Table|Tbl\.|Image|Illustration|Schematic)\s*\d+',
            r'(view|check) (Table|Tbl\.|Image|Illustration|Schematic)\s*\d+',
            r'(as depicted in|shown by) (Table|Tbl\.|Image|Illustration|Schematic)\s*\d+'
        ]
        figure_refs = []
        for pattern in reference_patterns:
            figure_refs.extend([match[0] if isinstance(match, tuple) else match for match in re.findall(pattern, content, re.IGNORECASE)])
        return list(set(figure_refs))
    
    def _parse_document_structure(self, content: str, file_type: str) -> list:
        headers = []
        if file_type in ['.md', '.markdown', '.txt']:
            for match in re.finditer(r'^(#+|\d+\.|[A-Z][A-Za-z0-9\s]+:)\s+(.+)$', content, re.MULTILINE):
                headers.append({'title': match.group(0).strip(), 'start': match.start()})
        return headers
    
    def _find_chunk_section(self, chunk: str, headers: list) -> str:
        for header in reversed(headers):
            if header['start'] <= 0:
                return header['title']
        return headers[0]['title'] if headers else ''
    
    def _create_semantic_chunks(self, sentences: list, max_length: int = 1000) -> list:
        chunks = []
        current_chunk = ''
        for sentence in sentences:
            if len(current_chunk) + len(sentence) > max_length and current_chunk:
                chunks.append(current_chunk)
                current_chunk = ''
            current_chunk += sentence + ' '
        if current_chunk:
            chunks.append(current_chunk.strip())
        return chunks
    
    def _extract_term_definitions(self, content: str) -> list:
        definition_pattern = r'(\b[A-Z][A-Za-z0-9\s\-]+\b)\s+(represents|indicates|signifies|denotes)\s+(.+?)(\.|$)'
        matches = re.findall(definition_pattern, content)
        return [{'term': match[0].strip(), 'definition': match[2].strip()} for match in matches]
    
    def _extract_tool_mentions(self, content: str) -> list:
        tool_vocabulary = ['spanner', 'driver', 'meter', 'scope', 'iron', 'bore', 'grips', 'mallet', 'forceps', 'dropper', 'vessel', 'container', 'spinner', 'dispenser', 'gauge', 'sensor']
        found_tools = set()
        for tool in tool_vocabulary:
            if re.search(r'\b' + re.escape(tool) + r'\b', content, re.IGNORECASE):
                found_tools.add(tool)
        return list(found_tools)
    
    def _extract_material_mentions(self, content: str) -> list:
        material_vocabulary = ['solvent', 'alcohol', 'alloy', 'cable', 'component', 'element', 'solution', 'compound', 'liquid', 'fluid', 'coating', 'adhesive', 'strip', 'screen', 'barrier', 'medium', 'polymer', 'matrix']
        found_materials = set()
        for material in material_vocabulary:
            if re.search(r'\b' + re.escape(material) + r'\b', content, re.IGNORECASE):
                found_materials.add(material)
        return list(found_materials)
    
    def extract_file_properties(self, document_path: str) -> Dict:
        try:
            path_statistics = os.stat(document_path)
            format_extension = Path(document_path).suffix.lower()
            
            properties = {
                'filename': Path(document_path).name,
                'file_type': format_extension,
                'file_size_mb': round(path_statistics.st_size / (1024 * 1024), 2),
                'last_modified': path_statistics.st_mtime,
                'creation_time': path_statistics.st_ctime,
                'access_time': path_statistics.st_atime,
                'is_supported': format_extension in self.compatible_formats,
                'content_fingerprint': self._generate_content_hash(document_path),
                'estimated_processing_time': self._estimate_processing_duration(path_statistics.st_size),
                'complexity_score': self._calculate_file_complexity(document_path),
                'language_hints': self._detect_document_language(document_path)
            }
            
            if self.metadata_enrichment:
                properties.update(self._extract_extended_metadata(document_path))
            
            return properties
        except Exception as processing_error:
            activity_logger.error(f"Property extraction failed: {str(processing_error)}")
            return {}

    def _detect_mime_type(self, file_path: str) -> str:
        try:
            mime_type, _ = mimetypes.guess_type(file_path)
            if not mime_type and magic:
                mime_type = magic.from_file(file_path, mime=True)
            return mime_type or 'unknown'
        except Exception:
            return 'unknown'

    def _detect_encoding(self, file_path: str) -> str:
        try:
            import chardet
            with open(file_path, 'rb') as f:
                raw_data = f.read(10000)
                result = chardet.detect(raw_data)
                return result.get('encoding', 'utf-8')
        except Exception:
            return 'utf-8'

    def _generate_content_hash(self, file_path: str) -> str:
        try:
            hash_md5 = hashlib.md5()
            with open(file_path, "rb") as f:
                for chunk in iter(lambda: f.read(4096), b""):
                    hash_md5.update(chunk)
            return hash_md5.hexdigest()
        except Exception:
            return 'unknown'

    def _perform_security_scan(self, file_path: str) -> Dict:
        security_result = {
            'is_safe': True,
            'threats': [],
            'scan_timestamp': datetime.now().isoformat()
        }
        
        try:
            file_size = os.path.getsize(file_path)
            if file_size > 100 * 1024 * 1024:
                security_result['threats'].append('File size unusually large')
            
            with open(file_path, 'rb') as f:
                header = f.read(1024)
                suspicious_patterns = [b'<script', b'javascript:', b'eval(', b'exec(']
                for pattern in suspicious_patterns:
                    if pattern in header.lower():
                        security_result['threats'].append(f'Suspicious pattern detected: {pattern.decode()}')
            
            if security_result['threats']:
                security_result['is_safe'] = False
                
        except Exception as e:
            security_result['threats'].append(f'Security scan failed: {str(e)}')
            security_result['is_safe'] = False
        
        return security_result

    def _estimate_processing_duration(self, file_size_bytes: int) -> float:
        base_time = 0.5
        size_factor = file_size_bytes / (1024 * 1024)
        return base_time + (size_factor * 0.1)

    def _calculate_file_complexity(self, file_path: str) -> int:
        try:
            file_size = os.path.getsize(file_path)
            extension = Path(file_path).suffix.lower()
            
            complexity_score = 1
            if extension == '.pdf':
                complexity_score += 3
            elif extension == '.docx':
                complexity_score += 2
            
            if file_size > 5 * 1024 * 1024:
                complexity_score += 2
            elif file_size > 1024 * 1024:
                complexity_score += 1
            
            return min(complexity_score, 10)
        except Exception:
            return 5

    def _detect_document_language(self, file_path: str) -> List[str]:
        try:
            from langdetect import detect_langs
            sample_text = self._extract_text_sample(file_path, 1000)
            if sample_text:
                detected = detect_langs(sample_text)
                return [lang.lang for lang in detected[:3]]
        except Exception:
            pass
        return ['en']

    def _extract_text_sample(self, file_path: str, max_chars: int = 1000) -> str:
        try:
            extension = Path(file_path).suffix.lower()
            if extension == '.txt':
                with open(file_path, 'r', encoding='utf-8') as f:
                    return f.read(max_chars)
            elif extension == '.pdf':
                return self._extract_pdf_content(file_path)[:max_chars]
            elif extension == '.docx':
                return self._extract_docx_content(file_path)[:max_chars]
        except Exception:
            pass
        return ''

    def _extract_extended_metadata(self, file_path: str) -> Dict:
        metadata = {}
        try:
            extension = Path(file_path).suffix.lower()
            if extension == '.pdf' and advanced_pdf_available:
                metadata.update(self._extract_pdf_metadata(file_path))
            elif extension == '.docx':
                metadata.update(self._extract_docx_metadata(file_path))
        except Exception as e:
            activity_logger.warning(f"Extended metadata extraction failed: {str(e)}")
        return metadata

    def _extract_pdf_metadata(self, file_path: str) -> Dict:
        metadata = {}
        try:
            if advanced_pdf_available:
                doc = fitz.open(file_path)
                metadata.update({
                    'page_count': doc.page_count,
                    'pdf_version': doc.pdf_version(),
                    'is_encrypted': doc.is_encrypted,
                    'has_links': any(page.get_links() for page in doc),
                    'has_images': any(page.get_images() for page in doc)
                })
                doc.close()
        except Exception:
            pass
        return metadata

    def _extract_docx_metadata(self, file_path: str) -> Dict:
        metadata = {}
        try:
            doc = Document(file_path)
            core_props = doc.core_properties
            metadata.update({
                'author': core_props.author or 'unknown',
                'title': core_props.title or '',
                'subject': core_props.subject or '',
                'created': core_props.created.isoformat() if core_props.created else None,
                'modified': core_props.modified.isoformat() if core_props.modified else None,
                'word_count': self._count_docx_words(doc),
                'paragraph_count': len(doc.paragraphs),
                'table_count': len(doc.tables)
            })
        except Exception:
            pass
        return metadata

    def _count_docx_words(self, doc) -> int:
        word_count = 0
        for paragraph in doc.paragraphs:
            word_count += len(paragraph.text.split())
        return word_count
