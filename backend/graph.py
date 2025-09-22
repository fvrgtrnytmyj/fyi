from neo4j import GraphDatabase
import os

NEO4J_URI = os.getenv("NEO4J_URI", "bolt://localhost:7687")
NEO4J_USER = os.getenv("NEO4J_USER", "neo4j")
NEO4J_PASS = os.getenv("NEO4J_PASS", "qwerty123")

def get_neo4j_driver():
    return GraphDatabase.driver(NEO4J_URI, auth=(NEO4J_USER, NEO4J_PASS))

def ingest_document_neo4j(document, driver):

    with driver.session() as session:
        session.run(
            """
            MERGE (doc:Entry:Document {id: $id})
            SET doc.title = $title,
                doc.file_type = $file_type,
                doc.source = $source,
                doc.created_at = $created_at,
                doc.summary = $summary
            """,
            document
        )
        for step in document['steps']:
            with session.begin_transaction() as tx:
                step_created_at = document.get('created_at')
                evidence = (step.get('description') or '')[:200]
                tx.run(
                    """
                    MERGE (c:Chunk {id: $chunk_id})
                    SET c.text = $chunk_text,
                        c.size = $chunk_size,
                        c.source = $source,
                        c.embedding = $embedding,
                        c.created_at = $created_at
                    """,
                    {
                        "chunk_id": step['chunk_id'],
                        "chunk_text": step['description'],
                        "chunk_size": step.get('chunk_size', len(step['description'])),
                        "source": document['source'],
                        "embedding": step.get('embedding'),
                        "created_at": step_created_at
                    }
                )
                section_title = step.get('section', '')
                if section_title:
                    tx.run(
                        """
                        MERGE (h:Section {title: $section})
                        SET h:Topic
                        MERGE (doc:Entry {id: $doc_id})
                        MERGE (h)-[r1:CONTAINS_CHUNK]->(c:Chunk {id: $chunk_id})
                        SET r1.source_chunk_id = $chunk_id, r1.timestamp = $timestamp
                        MERGE (doc)-[r2:HAS_SECTION]->(h)
                        SET r2.timestamp = $timestamp
                        """,
                        {
                            "section": section_title,
                            "doc_id": document['id'],
                            "chunk_id": step['chunk_id'],
                            "timestamp": step_created_at
                        }
                    )
                tx.run(
                    """
                    MERGE (step:Step {id: $id})
                    SET step:Section, step:Snippet,
                        step.description = $description,
                        step.order = $order,
                        step.chunk_id = $chunk_id,
                        step.created_at = $created_at
                    MERGE (doc:Entry {id: $doc_id})
                    MERGE (doc)-[r3:HAS_STEP]->(step)
                    SET r3.timestamp = $created_at
                    MERGE (step)-[r4:LOCATED_IN]->(c:Chunk {id: $chunk_id})
                    SET r4.timestamp = $created_at
                    """,
                    {
                        "id": step['id'],
                        "description": step['description'],
                        "order": step['order'],
                        "chunk_id": step['chunk_id'],
                        "doc_id": document['id'],
                        "created_at": step_created_at
                    }
                )
                for tool in step.get('tools', []):
                    tx.run(
                        """
                        MERGE (tool:Tool {name: $tool})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:REQUIRES_TOOL]->(tool)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"tool": tool, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for material in step.get('materials', []):
                    tx.run(
                        """
                        MERGE (mat:Material {name: $material})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:USES_MATERIAL]->(mat)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"material": material, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for note in step.get('safety_notes', []):
                    tx.run(
                        """
                        MERGE (annotation:Annotation {text: $note})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:HAS_ANNOTATION]->(annotation)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"note": note, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for concept in step.get('technical_concepts', []):
                    tx.run(
                        """
                        MERGE (tc:TechnicalConcept:Entity:Concept {name: $concept})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:MENTIONS_TECHNICAL_CONCEPT]->(tc)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"concept": concept, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for figure in step.get('statistical_figures', []):
                    tx.run(
                        """
                        MERGE (sf:StatisticalFigure {value: $figure})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:CITES_STATISTICAL_FIGURE]->(sf)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"figure": figure, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for graph_ref in step.get('graph_references', []):
                    tx.run(
                        """
                        MERGE (gr:GraphReference {reference: $graph_ref})
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:REFERS_TO_GRAPH]->(gr)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"graph_ref": graph_ref, "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                for definition in step.get('definitions', []):
                    tx.run(
                        """
                        MERGE (def:Definition {term: $term})
                        SET def.text = $definition
                        MERGE (step:Step {id: $step_id})
                        MERGE (step)-[rel:DEFINES]->(def)
                        SET rel.evidence = $evidence,
                            rel.source_chunk_id = $chunk_id,
                            rel.timestamp = $timestamp
                        """,
                        {"term": definition['term'], "definition": definition['definition'], "step_id": step['id'], "evidence": evidence, "chunk_id": step['chunk_id'], "timestamp": step_created_at}
                    )
                tx.commit()
