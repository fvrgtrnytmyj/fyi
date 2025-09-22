import os
import logging
from typing import List, Dict, Any
from groq import Groq
import json

logging.basicConfig(level=logging.INFO)
system_monitor = logging.getLogger(__name__)

class IntelligentResponseEngine:
    def __init__(self, api_key: str = None):
        self.service_token = api_key or os.getenv('AI_API_KEY')
        if not self.service_token:
            raise ValueError("AI_API_KEY is required")
        
        self.ai_client = Groq(api_key=self.service_token)
        self.neural_model = os.getenv('LLM_MODEL', 'llama-3.1-8b-instant')
        self.token_limit = int(os.getenv('MAX_TOKENS', 1000))
        self.creativity_factor = float(os.getenv('TEMPERATURE', 0.3))
        
        system_monitor.info(f"IntelligentResponseEngine initialized with model: {self.neural_model}")
    
    def produce_intelligent_answer(self, 
                        user_question: str, 
                        knowledge_context: List[Dict], 
                        chat_history: List[Dict] = None,
                        behavior_instructions: str = None) -> Dict[str, Any]:
        
        try:
            formatted_knowledge = self._organize_context_information(knowledge_context)
            
            instruction_content = behavior_instructions or self._build_default_instructions()
            
            message_sequence = [{"role": "system", "content": instruction_content}]
            
            if chat_history:
                cleaned_history = []
                for message in chat_history[-6:]:
                    cleaned_history.append({
                        "role": message["role"],
                        "content": message["content"]
                    })
                message_sequence.extend(cleaned_history)
            
            enhanced_query = self._create_enriched_user_query(user_question, formatted_knowledge)
            message_sequence.append({"role": "user", "content": enhanced_query})
            
            completion_result = self.ai_client.chat.completions.create(
                messages=message_sequence,
                model=self.neural_model,
                temperature=self.creativity_factor,
                max_tokens=self.token_limit,
                top_p=1,
                stream=False
            )
            
            final_answer = completion_result.choices[0].message.content
            
            resource_consumption = {
                "prompt_tokens": completion_result.usage.prompt_tokens if completion_result.usage else 0,
                "completion_tokens": completion_result.usage.completion_tokens if completion_result.usage else 0,
                "total_tokens": completion_result.usage.total_tokens if completion_result.usage else 0
            }
            
            system_monitor.info(f"Generated response for query: {user_question[:50]}... (Tokens: {resource_consumption['total_tokens']})")
            
            return {
                "response": final_answer,
                "usage": resource_consumption,
                "model": self.neural_model,
                "context_used": len(knowledge_context) > 0,
                "sources": [doc['metadata']['source'] for doc in knowledge_context] if knowledge_context else []
            }
            
        except Exception as processing_failure:
            system_monitor.error(f"Error generating response: {str(processing_failure)}")
            return {
                "response": f"I apologize, but I encountered an error while processing your request: {str(processing_failure)}",
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
                "model": self.neural_model,
                "context_used": False,
                "sources": [],
                "error": str(processing_failure)
            }
    
    def _organize_context_information(self, knowledge_context: List[Dict]) -> str:
        if not knowledge_context:
            return "No relevant context found."
        
        structured_content = []
        for doc_index, document in enumerate(knowledge_context, 1):
            source_file = document['metadata'].get('source', 'Unknown')
            section_id = document['metadata'].get('chunk_id', 'N/A')
            similarity_score = document.get('relevance_score', 0)
            
            structured_content.append(
                f"[Document {doc_index}] Source: {source_file} (Section {section_id}, Similarity: {similarity_score:.2f})\n"
                f"{document['text']}\n"
            )
        
        return "\n".join(structured_content)
    
    def _create_enriched_user_query(self, user_question: str, knowledge_content: str) -> str:
        return f"""Retrieved information from your personal knowledge repository:
{knowledge_content}

Your inquiry: {user_question}

Please respond using the information provided above. Focus on extracting and referencing key concepts, entities, and their relationships. If the requested information is not available in the context, please indicate this clearly and suggest related topics or alternative queries that might be helpful. When appropriate, include brief source citations referencing the most pertinent materials."""
    
    def _build_default_instructions(self) -> str:
        return """You are an intelligent knowledge management assistant designed to help users navigate and understand their personal information ecosystem.

Your primary responsibilities include:
1) Provide answers based exclusively on information retrieved from user documents and notes
2) Identify and highlight important concepts, entities, and interconnections
3) Demonstrate how different ideas link together (for example: concept A influences concept B through mechanism C)
4) Deliver precise, well-sourced responses with appropriate references when available
5) Recommend additional queries to deepen understanding of the knowledge network

Operating principles:
- Rely solely on the provided context material. When information is unavailable, clearly state this limitation
- Organize information using structured formats: bullet points for enumeration; distinct sections for complex topics
- Focus on entities (individuals, tools, subjects) and relationships (influences, dependencies, components)
- When encountering conflicting information, acknowledge the discrepancies without making assumptions
- Maintain clarity, accuracy, and usefulness in all communications
"""

    def analyze_query_purpose(self, user_question: str) -> Dict[str, Any]:
        try:
            purpose_analysis_prompt = f"""Examine the following user inquiry and classify its underlying intent. Return only the appropriate category label.

User inquiry: "{user_question}"

Classification options:
- concept_inquiry: seeking information about a specific concept, entity, or definition
- connection_analysis: exploring how different ideas are linked or their dependencies
- knowledge_overview: requesting a comprehensive summary or conceptual map of related subjects
- temporal_analysis: investigating changes, developments, or learning progression over time
- procedural_step: inquiring about a particular step or process component
- safety_inquiry: asking about safety measures, warnings, or precautionary information
- process_summary: wanting a general overview or synopsis of a procedure
- content_navigation: seeking to move between steps or navigate through procedural content
- detail_request: requiring clarification or additional information about something specific
- problem_resolution: addressing issues or seeking solutions for encountered problems
- content_submission: expressing desire to upload, share, or contribute documents/knowledge
- system_general: general questions about the knowledge management platform

Classification:"""
            
            classification_result = self.ai_client.chat.completions.create(
                messages=[{"role": "user", "content": purpose_analysis_prompt}],
                model=self.neural_model,
                temperature=0.1,
                max_tokens=50
            )
            
            detected_purpose = classification_result.choices[0].message.content.strip().lower()
            
            recognized_purposes = [
                'concept_inquiry', 'connection_analysis', 'knowledge_overview', 'temporal_analysis',
                'procedural_step', 'safety_inquiry', 'process_summary', 'content_navigation',
                'detail_request', 'problem_resolution', 'content_submission', 'system_general'
            ]
            
            if detected_purpose not in recognized_purposes:
                detected_purpose = 'system_general'
            
            return {
                "intent": detected_purpose,
                "confidence": 0.8,
                "query": user_question
            }
            
        except Exception as analysis_error:
            system_monitor.error(f"Error extracting intent: {str(analysis_error)}")
            return {
                "intent": "system_general",
                "confidence": 0.5,
                "query": user_question,
                "error": str(analysis_error)
            }

    def create_content_synopsis(self, content_text: str, word_limit: int = 200) -> str:
        try:
            synopsis_instruction = f"""Create a comprehensive summary of the provided knowledge document, limiting the output to {word_limit} words maximum. Concentrate on core themes, essential concepts/entities, and significant relationships.

Content to summarize:
{content_text}

Condensed summary:"""
            
            synopsis_response = self.ai_client.chat.completions.create(
                messages=[{"role": "user", "content": synopsis_instruction}],
                model=self.neural_model,
                temperature=0.3,
                max_tokens=word_limit + 50
            )
            
            return synopsis_response.choices[0].message.content.strip()
            
        except Exception as synopsis_error:
            system_monitor.error(f"Error summarizing document: {str(synopsis_error)}")
            return "Unable to generate summary."
    
    def identify_safety_protocols(self, content_text: str) -> List[str]:
        try:
            safety_extraction_instruction = f"""Identify and extract all safety-related content from the provided text. This includes warnings, precautions, safety protocols, and any critical safety considerations. Format the output as a JSON array of strings.

Source material:
{content_text}

Safety information (structured JSON format):"""
            
            safety_analysis_result = self.ai_client.chat.completions.create(
                messages=[{"role": "user", "content": safety_extraction_instruction}],
                model=self.neural_model,
                temperature=0.1,
                max_tokens=500
            )
            
            try:
                safety_data = json.loads(safety_analysis_result.choices[0].message.content.strip())
                if isinstance(safety_data, list):
                    return safety_data
            except json.JSONDecodeError:
                pass
            
            return [safety_analysis_result.choices[0].message.content.strip()]
            
        except Exception as safety_parsing_error:
            system_monitor.error(f"Error extracting safety info: {str(safety_parsing_error)}")
            return []
    
    def assess_task_completion(self, task_description: str, user_feedback: str) -> Dict[str, Any]:
        try:
            assessment_instruction = f"""Evaluate whether the reported action successfully completes the specified task based on the task description and user feedback provided.

Task specification:
{task_description}

User's completion report:
{user_feedback}

Provide assessment in JSON structure:
{{
    "completed": true/false,
    "confidence": 0.0-1.0,
    "feedback": "detailed explanation of assessment outcome",
    "next_action": "recommended subsequent action"
}}"""
            
            assessment_result = self.ai_client.chat.completions.create(
                messages=[{"role": "user", "content": assessment_instruction}],
                model=self.neural_model,
                temperature=0.2,
                max_tokens=300
            )
            
            try:
                completion_status = json.loads(assessment_result.choices[0].message.content.strip())
                return completion_status
            except json.JSONDecodeError:
                return {
                    "completed": False,
                    "confidence": 0.5,
                    "feedback": "Assessment could not be completed due to parsing issues.",
                    "next_action": "Please provide additional details regarding the task completion."
                }
                
        except Exception as assessment_error:
            system_monitor.error(f"Error validating step completion: {str(assessment_error)}")
            return {
                "completed": False,
                "confidence": 0.0,
                "feedback": f"Assessment failed due to processing error: {str(assessment_error)}",
                "next_action": "Please attempt the operation again."
            }
    
    def retrieve_engine_specifications(self) -> Dict[str, Any]:
        return {
            "model": self.neural_model,
            "max_tokens": self.token_limit,
            "temperature": self.creativity_factor,
            "provider": "Groq"
        }

    def discover_conceptual_relationships(self, content_text: str) -> List[Dict[str, Any]]:
        try:
            if not content_text or not content_text.strip():
                return []
            relationship_discovery_instruction = (
                "Your task is to analyze technical/security documentation and identify clear relationships between concepts.\n"
                "Return ONLY a JSON array (no additional text) containing objects with these exact keys: \n"
                "source (string), relation (must be one of: CAUSES, CONTRADICTS, DEPENDS_ON, SUPPORTS, RELATES_TO), "
                "target (string), confidence (0.0-1.0), evidence (quote of <=160 characters).\n\n"
                "Document content:\n" + content_text[:2000] + "\n\nJSON output:"
            )
            relationship_analysis = self.ai_client.chat.completions.create(
                messages=[{"role": "user", "content": relationship_discovery_instruction}],
                model=self.neural_model,
                temperature=0.2,
                max_tokens=400
            )
            analysis_output = relationship_analysis.choices[0].message.content.strip()
            
            json_start = analysis_output.find('[')
            json_end = analysis_output.rfind(']')
            if json_start != -1 and json_end != -1 and json_end > json_start:
                analysis_output = analysis_output[json_start:json_end+1]
            relationship_data = json.loads(analysis_output)
            discovered_relationships = []
            for relationship_entry in relationship_data if isinstance(relationship_data, list) else []:
                try:
                    source_concept = str(relationship_entry.get('source', '')).strip()
                    target_concept = str(relationship_entry.get('target', '')).strip()
                    connection_type = str(relationship_entry.get('relation', 'RELATES_TO')).strip().upper().replace('-', '_')
                    if connection_type not in {"CAUSES","CONTRADICTS","DEPENDS_ON","SUPPORTS","RELATES_TO"}:
                        connection_type = "RELATES_TO"
                    confidence_level = float(relationship_entry.get('confidence', 0.7))
                    supporting_evidence = str(relationship_entry.get('evidence', '')).strip()[:160]
                    if source_concept and target_concept and source_concept.lower() != target_concept.lower():
                        discovered_relationships.append({
                            "source": source_concept,
                            "target": target_concept,
                            "relation": connection_type,
                            "confidence": max(0.0, min(1.0, confidence_level)),
                            "evidence": supporting_evidence
                        })
                except Exception:
                    continue
            return discovered_relationships
        except Exception as relationship_discovery_error:
            system_monitor.warning(f"discover_conceptual_relationships failed: {relationship_discovery_error}")
            return []

    def produce_intelligent_answer_alias(self, user_question: str, knowledge_context: List[Dict], chat_history: List[Dict] = None) -> Dict[str, Any]:
        return self.produce_intelligent_answer(
            user_question=user_question,
            knowledge_context=knowledge_context,
            chat_history=chat_history
        )

    def extract_user_intent(self, user_question: str) -> Dict[str, Any]:
        return self.analyze_query_purpose(user_question)

    def generate_contextual_response(self, query: str, context: List[Dict], conversation_history: List[Dict] = None, system_prompt: str = None) -> Dict[str, Any]:
        return self.produce_intelligent_answer(
            user_question=query,
            knowledge_context=context,
            chat_history=conversation_history,
            behavior_instructions=system_prompt
        )

    def generate_response(self, query: str, context: List[Dict], conversation_history: List[Dict] = None) -> Dict[str, Any]:
        return self.produce_intelligent_answer(
            user_question=query,
            knowledge_context=context,
            chat_history=conversation_history
        )

    def generate_document_summary(self, text: str, max_length: int = 200) -> str:
        return self.create_content_synopsis(text, max_length)

    def extract_safety_information(self, text: str) -> List[str]:
        return self.identify_safety_protocols(text)

    def validate_step_completion_status(self, step_description: str, user_input: str) -> Dict[str, Any]:
        return self.assess_task_completion(step_description, user_input)

    def get_language_model_information(self) -> Dict[str, Any]:
        return self.retrieve_engine_specifications()

    def extract_semantic_relations(self, text: str) -> List[Dict[str, Any]]:
        return self.discover_conceptual_relationships(text)
