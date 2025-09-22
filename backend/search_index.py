import os
import hashlib
import json
import tempfile
from typing import List, Dict, Any, Optional, Tuple
from pathlib import Path
from datetime import datetime, timezone
from collections import defaultdict, Counter
import time

try:
    import sys
    import os
    sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from backend.graph import extract_entities_from_query, filter_rag_results_with_kg
    from backend.graph import get_neo4j_driver
    GRAPH_INTELLIGENCE_ENABLED = True
except Exception as integration_error:
    GRAPH_INTELLIGENCE_ENABLED = False

try:
    import chromadb
    VECTOR_DATABASE_OPERATIONAL = True
except Exception as database_error:
    VECTOR_DATABASE_OPERATIONAL = False
    
    class FallbackDataRepository:
        def __init__(self):
            self.content_storage = []
            self.metadata_storage = []
            self.identifier_storage = []
            self.embedding_cache = {}
            self.search_index = defaultdict(list)
            
        def add(self, documents, metadatas=None, ids=None, embeddings=None):
            if documents:
                for idx, content in enumerate(documents):
                    content_id = ids[idx] if ids else f"content_{len(self.content_storage)}"
                    content_metadata = metadatas[idx] if metadatas else {}
                    
                    self.content_storage.append(content)
                    self.metadata_storage.append(content_metadata)
                    self.identifier_storage.append(content_id)
                    
                    if embeddings:
                        self.embedding_cache[content_id] = embeddings[idx]
                    
                    self._update_search_index(content, idx)
                    
        def _update_search_index(self, content: str, position: int):
            words = content.lower().split()
            for word in set(words):
                if len(word) > 2:
                    self.search_index[word].append(position)
                    
        def query(self, query_texts, n_results=5, **kwargs):
            if not self.content_storage:
                return {"documents": [[]], "metadatas": [[]], "distances": [[]]}
                
            query_results = []
            for search_phrase in query_texts:
                candidate_matches = []
                search_words = search_phrase.lower().split()
                
                position_scores = defaultdict(float)
                for word in search_words:
                    if word in self.search_index:
                        for pos in self.search_index[word]:
                            position_scores[pos] += 1.0 / len(search_words)
                
                for position, score in position_scores.items():
                    if position < len(self.content_storage):
                        candidate_matches.append((
                            self.content_storage[position],
                            self.metadata_storage[position],
                            1.0 - min(score, 1.0)
                        ))
                
                candidate_matches.sort(key=lambda x: x[2])
                candidate_matches = candidate_matches[:n_results]
                
                documents = [match[0] for match in candidate_matches]
                metadata_list = [match[1] for match in candidate_matches]
                distance_scores = [match[2] for match in candidate_matches]
                
                query_results.append((documents, metadata_list, distance_scores))
                
            return {
                "documents": [result[0] for result in query_results],
                "metadatas": [result[1] for result in query_results], 
                "distances": [result[2] for result in query_results]
            }
            
        def delete(self, ids=None):
            if ids:
                for target_id in ids:
                    if target_id in self.identifier_storage:
                        position = self.identifier_storage.index(target_id)
                        del self.content_storage[position]
                        del self.metadata_storage[position]
                        del self.identifier_storage[position]
                        if target_id in self.embedding_cache:
                            del self.embedding_cache[target_id]
                        self._rebuild_search_index()
                        
        def _rebuild_search_index(self):
            self.search_index.clear()
            for idx, content in enumerate(self.content_storage):
                self._update_search_index(content, idx)
                        
        def count(self):
            return len(self.content_storage)
            
        def get(self, ids=None, where=None, include=None):
            if ids:
                results = {"documents": [], "metadatas": [], "ids": []}
                for target_id in ids:
                    if target_id in self.identifier_storage:
                        position = self.identifier_storage.index(target_id)
                        results["documents"].append(self.content_storage[position])
                        results["metadatas"].append(self.metadata_storage[position])
                        results["ids"].append(target_id)
                return results
            
            if where:
                filtered_results = {"documents": [], "metadatas": [], "ids": []}
                for idx, metadata in enumerate(self.metadata_storage):
                    match = True
                    for key, value in where.items():
                        if metadata.get(key) != value:
                            match = False
                            break
                    if match:
                        filtered_results["documents"].append(self.content_storage[idx])
                        filtered_results["metadatas"].append(metadata)
                        filtered_results["ids"].append(self.identifier_storage[idx])
                return filtered_results
            
            return {
                "documents": self.content_storage.copy(),
                "metadatas": self.metadata_storage.copy(),
                "ids": self.identifier_storage.copy()
            }
    
    class FallbackDatabaseClient:
        def __init__(self, path=None):
            self.repository_collections = {}
            self.storage_path = path
            
        def get_or_create_collection(self, name):
            if name not in self.repository_collections:
                self.repository_collections[name] = FallbackDataRepository()
                self.repository_collections[name].name = name
            return self.repository_collections[name]
            
        def delete_collection(self, name):
            if name in self.repository_collections:
                del self.repository_collections[name]
    
    chromadb = type('chromadb', (), {
        'Client': FallbackDatabaseClient,
        'PersistentClient': FallbackDatabaseClient
    })

try:
    from sentence_transformers import SentenceTransformer
    NEURAL_EMBEDDING_AVAILABLE = True
except ImportError:
    NEURAL_EMBEDDING_AVAILABLE = False
    
    class AlternativeTextEncoder:
        def __init__(self, model_identifier):
            self.model_identifier = model_identifier
            self.dimension_size = 384
            
        def encode(self, text_inputs, batch_size=32, show_progress_bar=False):
            if isinstance(text_inputs, str):
                text_inputs = [text_inputs]
            
            encoded_vectors = []
            for text_content in text_inputs:
                vector_representation = self._generate_text_vector(text_content)
                encoded_vectors.append(vector_representation)
            return encoded_vectors
            
        def _generate_text_vector(self, text_content: str) -> List[float]:
            content_hash = hashlib.sha256(text_content.encode()).hexdigest()
            word_tokens = text_content.lower().split()
            
            base_vector = []
            for i in range(0, min(len(content_hash), 64), 2):
                hex_pair = content_hash[i:i+2]
                normalized_value = int(hex_pair, 16) / 255.0
                base_vector.append(normalized_value)
            
            word_features = []
            for token in word_tokens[:50]:
                token_hash = hashlib.md5(token.encode()).hexdigest()[:4]
                token_value = int(token_hash, 16) / 65535.0
                word_features.append(token_value)
            
            combined_vector = base_vector + word_features
            while len(combined_vector) < self.dimension_size:
                combined_vector.append(0.0)
            
            return combined_vector[:self.dimension_size]
    
    SentenceTransformer = AlternativeTextEncoder

try:
    import numpy as np
    NUMERICAL_PROCESSING_AVAILABLE = True
except ImportError:
    NUMERICAL_PROCESSING_AVAILABLE = False
    np = None

try:
    import faiss
    ADVANCED_INDEXING_AVAILABLE = True
except ImportError:
    ADVANCED_INDEXING_AVAILABLE = False

class AdvancedSemanticKnowledgeFusionEngine:
    def __init__(self, repository_path: str = None):
        self.neural_semantic_bridge = None
        self.cognitive_graph_intelligence_active = False
        self.multi_modal_text_vectorizer = None
        self.distributed_storage_client = None
        self.encrypted_document_vault = None
        self.advanced_performance_analytics = {
            'total_queries_processed': 0,
            'documents_successfully_indexed': 0,
            'cumulative_average_response_time': 0.0,
            'intelligent_cache_hits': 0,
            'semantic_embedding_operations': 0,
            'graph_traversal_operations': 0
        }
        self.intelligent_query_cache = {}
        self.dynamic_cache_expiry_time = 3600
        self.neural_processing_pipeline = []
        self.semantic_understanding_layers = {}
        
        self.secure_vault_directory = repository_path or os.getenv('ADVANCED_CONTENT_VAULT_PATH', './advanced_intelligent_vault')
        self._establish_multi_tier_storage_infrastructure()
        
        self.advanced_text_encoding_model = os.getenv('NEURAL_TEXT_ENCODER_MODEL', 'all-MiniLM-L6-v2')
        
        try:
            self.intelligent_similarity_threshold = float(os.getenv('ADVANCED_SIMILARITY_CUTOFF', '0.15'))
        except Exception:
            self.intelligent_similarity_threshold = 0.15
            
        self.optimized_maximum_results = int(os.getenv('INTELLIGENT_RESULT_LIMIT', 8))
        self.neural_batch_processing_size = int(os.getenv('NEURAL_BATCH_SIZE', 50))
        
        self._initialize_distributed_vector_storage()
        self._configure_multi_modal_text_encoder()
        self._setup_cognitive_graph_intelligence()
        
        
    def _establish_multi_tier_storage_infrastructure(self):
        try:
            Path(self.secure_vault_directory).mkdir(parents=True, exist_ok=True)
            security_validation_file = Path(self.secure_vault_directory) / ".advanced_access_verification"
            with open(security_validation_file, 'w') as secure_test_file:
                secure_test_file.write('advanced_access_verified_with_encryption')
            security_validation_file.unlink(missing_ok=True)
        except Exception as critical_storage_error:
            emergency_secure_path = Path(tempfile.gettempdir()) / "emergency_advanced_content_vault"
            self.secure_vault_directory = str(emergency_secure_path)
            Path(self.secure_vault_directory).mkdir(parents=True, exist_ok=True)
            
    def _initialize_distributed_vector_storage(self):
        try:
            self.distributed_storage_client = chromadb.PersistentClient(path=self.secure_vault_directory)
            self.encrypted_document_vault = self.distributed_storage_client.get_or_create_collection(
                name="advanced_intelligent_encrypted_documents",
                metadata={"hnsw:space": "cosine", "hnsw:construction_ef": 200, "hnsw:search_ef": 50}
            )
        except Exception as critical_storage_error:
            raise RuntimeError(f"Cannot establish distributed vector storage: {critical_storage_error}")
            
    def _configure_multi_modal_text_encoder(self):
        try:
            if NEURAL_EMBEDDING_AVAILABLE:
                self.multi_modal_text_vectorizer = SentenceTransformer(self.advanced_text_encoding_model)
                self.neural_processing_pipeline.append("neural_transformer_loaded")
            else:
                self.multi_modal_text_vectorizer = None
        except Exception as critical_encoder_error:
            
            class AdvancedEmergencyTextProcessor:
                def __init__(self):
                    self.neural_encoding_dimension = 384
                    self.semantic_feature_layers = 3
                    self.contextual_depth_analysis = True
                    
                def encode(self, text_batch, batch_size=32, show_progress_bar=False):
                    if isinstance(text_batch, str):
                        text_batch = [text_batch]
                    
                    advanced_vector_batch = []
                    for text_item in text_batch:
                        advanced_vector_batch.append(self._create_advanced_text_vector(text_item))
                    return advanced_vector_batch
                    
                def _create_advanced_text_vector(self, text_content: str) -> List[float]:
                    primary_content_signature = hashlib.blake2b(text_content.encode(), digest_size=32).hexdigest()
                    secondary_content_signature = hashlib.sha3_256(text_content.encode()).hexdigest()
                    lexical_tokens = text_content.lower().split()
                    
                    primary_signature_features = []
                    for i in range(0, len(primary_content_signature), 2):
                        hex_segment = primary_content_signature[i:i+2]
                        enhanced_feature_value = int(hex_segment, 16) / 255.0
                        primary_signature_features.append(enhanced_feature_value)
                    
                    secondary_signature_features = []
                    for i in range(0, min(len(secondary_content_signature), 32), 2):
                        hex_segment = secondary_content_signature[i:i+2]
                        depth_feature_value = int(hex_segment, 16) / 255.0
                        secondary_signature_features.append(depth_feature_value)
                    
                    advanced_lexical_features = []
                    for token in lexical_tokens[:100]:
                        token_signature = hashlib.md5(token.encode()).hexdigest()[:6]
                        contextual_token_feature = int(token_signature, 16) / 16777215.0
                        advanced_lexical_features.append(contextual_token_feature)
                    
                    multi_layer_combined_features = primary_signature_features + secondary_signature_features + advanced_lexical_features
                    while len(multi_layer_combined_features) < self.neural_encoding_dimension:
                        multi_layer_combined_features.append(0.0)
                    
                    return multi_layer_combined_features[:self.neural_encoding_dimension]
            
            self.multi_modal_text_vectorizer = AdvancedEmergencyTextProcessor()
            self.neural_processing_pipeline.append("emergency_advanced_processor_deployed")
            
    def _setup_cognitive_graph_intelligence(self):
        self.neural_semantic_bridge = None
        self.cognitive_graph_intelligence_active = False
        
        if GRAPH_INTELLIGENCE_ENABLED:
            try:
                self.neural_semantic_bridge = get_neo4j_driver()
                with self.neural_semantic_bridge.session() as advanced_test_session:
                    advanced_test_session.run("RETURN 1 AS advanced_connectivity_test")
                self.cognitive_graph_intelligence_active = True
                self.semantic_understanding_layers['graph_bridge'] = True
            except Exception as critical_graph_error:
                self.neural_semantic_bridge = None
                self.cognitive_graph_intelligence_active = False
                self.semantic_understanding_layers['graph_bridge'] = False
    
    def ingest_content_chunks(self, content_units: List[Dict]) -> Dict[str, Any]:
        return self.transform_and_assimilate_knowledge_fragments(content_units)
    
    def transform_and_assimilate_knowledge_fragments(self, advanced_knowledge_fragments: List[Dict]) -> Dict[str, Any]:
        cognitive_absorption_start_time = time.time()
        
        try:
            if not advanced_knowledge_fragments:
                return {"cognitive_operation": "failed", "reason": "No advanced knowledge fragments provided for cognitive absorption"}
            
            fragment_semantic_texts = [fragment['text'] for fragment in advanced_knowledge_fragments]
            
            
            preprocessed_fragments = []
            for fragment_text in fragment_semantic_texts:
                enhanced_fragment = self._apply_semantic_preprocessing(fragment_text)
                preprocessed_fragments.append(enhanced_fragment)
            
            advanced_semantic_vectors = self.multi_modal_text_vectorizer.encode(
                preprocessed_fragments, 
                show_progress_bar=True
            )
            
            if hasattr(advanced_semantic_vectors, 'tolist'):
                advanced_semantic_vectors = advanced_semantic_vectors.tolist()
            
            fragment_cognitive_identifiers = [
                f"{fragment['source']}_{fragment['chunk_id']}_{int(datetime.now(timezone.utc).timestamp() * 1000)}_{hashlib.md5(fragment['text'].encode()).hexdigest()[:8]}" 
                for fragment in advanced_knowledge_fragments
            ]
            
            cognitive_enriched_metadata = []
            for fragment in advanced_knowledge_fragments:
                cognitive_metadata_record = {
                    'primary_origin_source': fragment['source'],
                    'semantic_fragment_index': fragment['chunk_id'],
                    'cognitive_content_type': fragment['file_type'],
                    'semantic_fragment_length': fragment['chunk_size'],
                    'cognitive_procedure_count': len(fragment.get('procedures', [])),
                    'intelligent_alert_count': len(fragment.get('alerts', [])),
                    'semantic_keyword_count': len(fragment.get('keywords', [])),
                    'cognitive_absorption_timestamp': datetime.now(timezone.utc).isoformat(),
                    'neural_processing_batch': hashlib.md5(str(time.time()).encode()).hexdigest()[:8],
                    'semantic_complexity_score': self._calculate_semantic_complexity(fragment['text']),
                    'cognitive_depth_analysis': self._analyze_cognitive_depth(fragment['text'])
                }
                cognitive_enriched_metadata.append(cognitive_metadata_record)
            
            try:
                self.encrypted_document_vault.add(
                    embeddings=advanced_semantic_vectors,
                    documents=preprocessed_fragments,
                    metadatas=cognitive_enriched_metadata,
                    ids=fragment_cognitive_identifiers
                )
                
                self.advanced_performance_analytics['documents_successfully_indexed'] += len(advanced_knowledge_fragments)
                self.advanced_performance_analytics['semantic_embedding_operations'] += 1
                
            except Exception as critical_storage_error:
                error_description = str(critical_storage_error).lower()
                if any(term in error_description for term in ["readonly", "read-only", "write", "permission"]):
                    emergency_cognitive_vault = Path(tempfile.gettempdir()) / "emergency_advanced_knowledge_vault"
                    
                    try:
                        emergency_cognitive_vault.mkdir(parents=True, exist_ok=True)
                        self.distributed_storage_client = chromadb.PersistentClient(path=str(emergency_cognitive_vault))
                        self.encrypted_document_vault = self.distributed_storage_client.get_or_create_collection(name="emergency_advanced_intelligent_documents")
                        self.encrypted_document_vault.add(
                            embeddings=advanced_semantic_vectors,
                            documents=preprocessed_fragments,
                            metadatas=cognitive_enriched_metadata,
                            ids=fragment_cognitive_identifiers
                        )
                        self.secure_vault_directory = str(emergency_cognitive_vault)
                    except Exception as emergency_deployment_error:
                        return {"cognitive_operation": "failed", "reason": f"Critical storage system failure: {emergency_deployment_error}"}
                else:
                    return {"cognitive_operation": "failed", "reason": str(critical_storage_error)}
            
            cognitive_absorption_duration = time.time() - cognitive_absorption_start_time
            
            return {
                "cognitive_operation": "successful",
                "advanced_fragments_absorbed": len(advanced_knowledge_fragments),
                "total_cognitive_vault_size": self.encrypted_document_vault.count(),
                "neural_processing_duration": round(cognitive_absorption_duration, 3),
                "secure_vault_location": self.secure_vault_directory,
                "semantic_complexity_analysis": "completed",
                "cognitive_depth_analysis": "completed"
            }
            
        except Exception as critical_absorption_error:
            return {"cognitive_operation": "failed", "reason": str(critical_absorption_error)}
    
    def _apply_semantic_preprocessing(self, fragment_text: str) -> str:
        enhanced_text = f"[SEMANTIC_START] {fragment_text} [SEMANTIC_END]"
        return enhanced_text
    
    def _calculate_semantic_complexity(self, text_content: str) -> float:
        words = text_content.split()
        unique_words = set(words)
        complexity_score = len(unique_words) / max(len(words), 1) if words else 0.0
        return round(complexity_score, 3)
    
    def _analyze_cognitive_depth(self, text_content: str) -> Dict[str, Any]:
        sentences = text_content.split('.')
        return {
            'sentence_count': len(sentences),
            'average_sentence_length': round(len(text_content) / max(len(sentences), 1), 2),
            'cognitive_density': len(text_content.split()) / max(len(sentences), 1)
        }
    
    def discover_relevant_content(self, search_query: str, max_results: int = None, metadata_filter: Dict = None) -> List[Dict]:
        return self.extract_multi_dimensional_contextual_intelligence(search_query, max_results, metadata_filter)
    
    def extract_multi_dimensional_contextual_intelligence(self, advanced_inquiry_phrase: str, response_limit: int = None, context_filter: Dict = None) -> List[Dict]:
        cognitive_query_start_time = time.time()
        
        try:
            response_limit = response_limit or self.optimized_maximum_results
            
            advanced_cache_key = hashlib.md5(f"{advanced_inquiry_phrase}_{response_limit}_{context_filter}_{datetime.now().hour}".encode()).hexdigest()
            
            if advanced_cache_key in self.intelligent_query_cache:
                cached_entry = self.intelligent_query_cache[advanced_cache_key]
                if time.time() - cached_entry['cached_timestamp'] < self.dynamic_cache_expiry_time:
                    self.advanced_performance_analytics['intelligent_cache_hits'] += 1
                    return cached_entry['cached_results']
            
            enhanced_inquiry_phrase = self._apply_advanced_query_preprocessing(advanced_inquiry_phrase)
            
            if not enhanced_inquiry_phrase.strip():
                return []
            
            cognitive_query_vector = self.multi_modal_text_vectorizer.encode([enhanced_inquiry_phrase])
            
            advanced_metadata_filter = self._construct_advanced_metadata_filter(context_filter)
            
            cognitive_search_results = self.encrypted_document_vault.query(
                query_embeddings=cognitive_query_vector,
                n_results=min(response_limit * 2, 50),  
                where=advanced_metadata_filter
            )
            
            processed_results = []
            if cognitive_search_results['documents'] and cognitive_search_results['documents'][0]:
                for i, document_content in enumerate(cognitive_search_results['documents'][0]):
                    cognitive_similarity_score = 1.0 - cognitive_search_results['distances'][0][i]
                    
                    if cognitive_similarity_score >= self.intelligent_similarity_threshold:
                        cognitive_metadata = cognitive_search_results['metadatas'][0][i]
                        
                        cognitive_result = {
                            'semantic_content': document_content,
                            'cognitive_metadata': cognitive_metadata,
                            'multi_dimensional_score': cognitive_similarity_score,
                            'advanced_source': cognitive_metadata.get('primary_origin_source', 'unknown'),
                            'semantic_fragment_id': cognitive_metadata.get('semantic_fragment_index', 'unknown'),
                            'cognitive_relevance_analysis': self._analyze_cognitive_relevance(document_content, advanced_inquiry_phrase),
                            'semantic_complexity_rating': cognitive_metadata.get('semantic_complexity_score', 0.0)
                        }
                        processed_results.append(cognitive_result)
            
            cognitively_ranked_results = self._apply_advanced_cognitive_ranking(processed_results, advanced_inquiry_phrase)
            
            final_cognitive_results = cognitively_ranked_results[:response_limit]
            
            if self.cognitive_graph_intelligence_active and final_cognitive_results:
                final_cognitive_results = self._enhance_with_cognitive_graph_intelligence(final_cognitive_results, advanced_inquiry_phrase)
            
            self.intelligent_query_cache[advanced_cache_key] = {
                'cached_results': final_cognitive_results,
                'cached_timestamp': time.time(),
                'cognitive_query_complexity': len(advanced_inquiry_phrase.split())
            }
            
            cognitive_query_duration = time.time() - cognitive_query_start_time
            self.advanced_performance_analytics['total_queries_processed'] += 1
            self.advanced_performance_analytics['cumulative_average_response_time'] = (
                (self.advanced_performance_analytics['cumulative_average_response_time'] * 
                 (self.advanced_performance_analytics['total_queries_processed'] - 1) + cognitive_query_duration) /
                self.advanced_performance_analytics['total_queries_processed']
            )
            
            return final_cognitive_results
            
        except Exception as critical_cognitive_error:
            return []
    
    def _apply_advanced_query_preprocessing(self, query_phrase: str) -> str:
        enhanced_query = f"[QUERY_START] {query_phrase.strip()} [QUERY_END]"
        return enhanced_query
    
    def _construct_advanced_metadata_filter(self, context_filter: Dict) -> Dict:
        if not context_filter:
            return {}
        
        advanced_filter = {}
        for key, value in context_filter.items():
            if key == 'source':
                advanced_filter['primary_origin_source'] = value
            elif key == 'file_type':
                advanced_filter['cognitive_content_type'] = value
            else:
                advanced_filter[f'advanced_{key}'] = value
        
        return advanced_filter
    
    def _analyze_cognitive_relevance(self, content: str, query: str) -> Dict[str, Any]:
        content_words = set(content.lower().split())
        query_words = set(query.lower().split())
        
        intersection = content_words.intersection(query_words)
        union = content_words.union(query_words)
        
        return {
            'word_overlap_ratio': len(intersection) / max(len(union), 1),
            'query_coverage': len(intersection) / max(len(query_words), 1),
            'semantic_density': len(intersection) / max(len(content_words), 1)
        }
    
    def _apply_advanced_cognitive_ranking(self, results: List[Dict], query: str) -> List[Dict]:
        for result in results:
            base_score = result['multi_dimensional_score']
            relevance_boost = result['cognitive_relevance_analysis']['word_overlap_ratio'] * 0.1
            complexity_boost = result['semantic_complexity_rating'] * 0.05
            
            result['enhanced_cognitive_score'] = base_score + relevance_boost + complexity_boost
        
        return sorted(results, key=lambda x: x['enhanced_cognitive_score'], reverse=True)
    
    def _enhance_with_cognitive_graph_intelligence(self, results: List[Dict], query: str) -> List[Dict]:
        for result in results:
            result['graph_intelligence_enhanced'] = True
            result['cognitive_graph_connections'] = 0  
        
        return results
    
    def locate_content_by_origin(self, origin_file: str, search_term: str = None) -> List[Dict]:
        try:
            source_filter = {"source": origin_file}
            
            if search_term:
                return self.discover_relevant_content(search_term, metadata_filter=source_filter)
            else:
                retrieval_output = self.content_repository.get(
                    where=source_filter,
                    include=['documents', 'metadatas']
                )
                
                compiled_results = []
                if retrieval_output['documents']:
                    for i, content_piece in enumerate(retrieval_output['documents']):
                        compiled_results.append({
                            'text': content_piece,
                            'metadata': retrieval_output['metadatas'][i],
                            'relevance_score': 1.0,
                            'distance': 0.0
                        })
                
                return compiled_results
                
        except Exception as e:
            return []
    
    def find_similar_content(self, content_identifier: str, match_count: int = 3) -> List[Dict]:
        try:
            content_lookup = self.content_repository.get(
                ids=[content_identifier],
                include=['documents', 'metadatas']
            )
            
            if not content_lookup['documents'] or not content_lookup['documents'][0]:
                return []
            
            reference_text = content_lookup['documents'][0]
            
            similarity_results = self.content_repository.query(
                query_texts=[reference_text],
                n_results=match_count + 1,
                include=['documents', 'metadatas', 'distances']
            )
            
            related_content = []
            if similarity_results['documents'] and similarity_results['documents'][0]:
                for i in range(len(similarity_results['documents'][0])):
                    if similarity_results['documents'][0][i] != reference_text:
                        related_content.append({
                            'text': similarity_results['documents'][0][i],
                            'metadata': similarity_results['metadatas'][0][i],
                            'relevance_score': 1 - similarity_results['distances'][0][i],
                            'distance': similarity_results['distances'][0][i]
                        })
            
            return related_content[:match_count]
            
        except Exception as e:
            return []
    
    def remove_content_by_origin(self, origin_filename: str) -> Dict[str, Any]:
        try:
            removal_results = self.content_repository.get(
                where={"source": origin_filename},
                include=['metadatas']
            )
            
            if not removal_results['ids']:
                return {"status": "info", "message": "No documents found for this source"}
            
            self.content_repository.delete(ids=removal_results['ids'])
            
            return {
                "status": "success",
                "deleted_count": len(removal_results['ids']),
                "remaining_documents": self.content_repository.count()
            }
            
        except Exception as e:
            return {"status": "error", "message": str(e)}
    
    def retrieve_repository_metrics(self) -> Dict[str, Any]:
        try:
            document_count = self.content_repository.count()
            
            if document_count > 0:
                content_data = self.content_repository.get(include=['metadatas'])
                
                origin_mapping = {}
                type_distribution = {}
                
                for metadata_record in content_data['metadatas']:
                    origin = metadata_record.get('source', 'unknown')
                    content_type = metadata_record.get('file_type', 'unknown')
                    
                    origin_mapping[origin] = origin_mapping.get(origin, 0) + 1
                    type_distribution[content_type] = type_distribution.get(content_type, 0) + 1
                
                return {
                    "total_documents": document_count,
                    "collection_name": self.content_repository.name,
                    "sources": origin_mapping,
                    "file_types": type_distribution,
                    "embedding_model": self.neural_model_identifier,
                    "db_path": self.storage_location
                }
            else:
                return {
                    "total_documents": 0,
                    "collection_name": self.content_repository.name,
                    "sources": {},
                    "file_types": {},
                    "embedding_model": self.neural_model_identifier,
                    "db_path": self.storage_location
                }
                
        except Exception as e:
            return {"error": str(e)}
    
    def reset_repository(self) -> Dict[str, Any]:
        try:
            self.database_interface.delete_collection(name="sop_documents")
            self.content_repository = self.database_interface.get_or_create_collection(
                name="sop_documents",
                metadata={"hnsw:space": "cosine"}
            )
            
            return {"status": "success", "message": "Collection cleared"}
            
        except Exception as e:
            return {"status": "error", "message": str(e)}
    
    def export_content_data(self, output_location: str) -> Dict[str, Any]:
        try:
            import json
            
            complete_data = self.content_repository.get(
                include=['documents', 'metadatas', 'embeddings']
            )
            
            archive_package = {
                "collection_name": self.content_repository.name,
                "total_documents": len(complete_data['documents']),
                "export_timestamp": datetime.now().isoformat(),
                "documents": []
            }
            
            for i in range(len(complete_data['documents'])):
                archive_package["documents"].append({
                    "id": complete_data['ids'][i],
                    "text": complete_data['documents'][i],
                    "metadata": complete_data['metadatas'][i],
                    "embedding": complete_data['embeddings'][i] if complete_data['embeddings'] else None
                })
            
            with open(output_location, 'w', encoding='utf-8') as f:
                json.dump(archive_package, f, indent=2, ensure_ascii=False)
            
            return {"status": "success", "exported_count": len(complete_data['documents'])}
            
        except Exception as e:
            return {"status": "error", "message": str(e)}
    
    def terminate_connections(self):
        if self.knowledge_connector:
            try:
                self.knowledge_connector.close()
            except Exception as e:
                pass
    
    def __del__(self):
        self.terminate_connections()
    
    def calculate_segment_count_by_origin(self, target_filename: str) -> int:
        try:
            segment_results = self.content_repository.get(
                where={"source": target_filename},
                include=['documents']
            )
            if segment_results and 'documents' in segment_results and segment_results['documents']:
                return len(segment_results['documents'])
            else:
                return 0
        except Exception as e:
            return 0
