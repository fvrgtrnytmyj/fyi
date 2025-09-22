import React, { useState, useEffect } from 'react';
import { Database, GitBranch, Target, Zap, FileText, Trash2, Eye, Search, Network, Link as LinkIcon, Filter } from 'lucide-react';
import serviceAPI from '../lib/services';

const Neo4jGraph = ({ documents = [] }) => {
  const [knowledgeGraphData, setKnowledgeGraphData] = useState(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [entitySearchResults, setEntitySearchResults] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [relationshipList, setRelationshipList] = useState([]);
  const [isRelationshipLoading, setIsRelationshipLoading] = useState(false);
  const [relationshipFilters, setRelationshipFilters] = useState({
    types: new Set(['CAUSES','CONTRADICTS','DEPENDS_ON','SUPPORTS','RELATES_TO']),
    minConfidence: 0.6,
    fromDate: '',
    toDate: ''
  });
  const [isAddRelationshipOpen, setIsAddRelationshipOpen] = useState(false);
  const [addRelationshipForm, setAddRelationshipForm] = useState({ source: '', relation: 'RELATES_TO', target: '', evidence: '', confidence: 0.7 });

  useEffect(() => {
    fetchKnowledgeGraphData();
  }, []);

  // Fetch knowledge graph status and document information
  const fetchKnowledgeGraphData = async () => {
    try {
      setIsLoading(true);
      const [status, documents] = await Promise.all([
        serviceAPI.KnowledgeStatus(),
        serviceAPI.KBDoc()
      ]);
      setKnowledgeGraphData({ status, documents });
    } catch (error) {
      console.error('Error fetching knowledge graph data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch relationships with applied filters
  const fetchRelationships = async () => {
    try {
      setIsRelationshipLoading(true);
      const params = {
        relation: undefined,
        min_confidence: relationshipFilters.minConfidence,
        from_date: relationshipFilters.fromDate || undefined,
        to_date: relationshipFilters.toDate || undefined,
        limit: 200
      };
      // Query all relationships then filter by selected types client-side
      const response = await serviceAPI.ShowRel(params);
      const allowedTypes = relationshipFilters.types;
      const filteredRelationships = (response.relations || []).filter(rel => allowedTypes.has(rel.relation));
      setRelationshipList(filteredRelationships);
    } catch (error) {
      console.error('Error fetching relationships:', error);
      setRelationshipList([]);
    } finally {
      setIsRelationshipLoading(false);
    }
  };

  useEffect(() => {
    fetchRelationships();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [relationshipFilters.minConfidence, relationshipFilters.fromDate, relationshipFilters.toDate, relationshipFilters.types.size]);

  // Search for entities and get their relationship steps
  const handleEntitySearch = async () => {
    if (!searchQuery.trim()) return;
    
    try {
      setIsLoading(true);
      const results = await serviceAPI.StepGet(searchQuery);
      setEntitySearchResults(results);
    } catch (error) {
      setEntitySearchResults({ error: error.message });
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle document selection for filtering
  const handleDocumentSelect = (document) => {
    setSelectedDocument(selectedDocument?.id === document.id ? null : document);
  };

  // Toggle relationship type filter on/off
  const toggleRelationshipType = (type) => {
    setRelationshipFilters(prev => {
      const next = new Set(prev.types);
      next.has(type) ? next.delete(type) : next.add(type);
      return { ...prev, types: next };
    });
  };

  // Add new relationship to knowledge graph
  const handleAddRelationship = async () => {
    if (!addRelationshipForm.source.trim() || !addRelationshipForm.target.trim()) return;
    try {
      await serviceAPI.RelAdd({
        source: addRelationshipForm.source.trim(),
        target: addRelationshipForm.target.trim(),
        relation: addRelationshipForm.relation,
        evidence: addRelationshipForm.evidence || undefined,
        confidence: addRelationshipForm.confidence
      });
      setIsAddRelationshipOpen(false);
      setAddRelationshipForm({ source: '', relation: 'RELATES_TO', target: '', evidence: '', confidence: 0.7 });
      fetchRelationships();
    } catch (error) {
      console.error('Error adding relationship:', error);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Network className="h-6 w-6 text-blue-500 mr-2" />
            <h2 className="text-xl font-semibold text-gray-900">Graph Visualization</h2>
          </div>
          <button
            onClick={fetchKnowledgeGraphData}
            disabled={isLoading}
            className="p-2 text-gray-500 hover:text-gray-700 rounded-lg hover:bg-gray-100"
          >
            <Database className={`h-5 w-5 ${isLoading ? 'animate-pulse' : ''}`} />
          </button>
        </div>
        
      </div>

      <div className="p-6 space-y-6">
        {/* Graph Filters */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center">
              <Filter className="h-4 w-4 text-gray-500 mr-2" />
              <span className="font-medium text-gray-900">Graph Filters</span>
            </div>
            <button onClick={fetchRelationships} className="text-sm px-3 py-1 bg-white border border-gray-300 rounded hover:bg-gray-100">Refresh</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="flex flex-wrap gap-2">
              {['CAUSES','CONTRADICTS','DEPENDS_ON','SUPPORTS','RELATES_TO'].map(type => (
                <button key={type} onClick={() => toggleRelationshipType(type)} className={`text-xs px-2 py-1 rounded border ${relationshipFilters.types.has(type) ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-700 border-gray-300'}`}>{type}</button>
              ))}
            </div>
            <div>
              <label className="block text-xs text-gray-600 mb-1">Min Confidence: {relationshipFilters.minConfidence.toFixed(2)}</label>
              <input type="range" min="0" max="1" step="0.05" value={relationshipFilters.minConfidence} onChange={e => setRelationshipFilters(prev => ({...prev, minConfidence: parseFloat(e.target.value)}))} className="w-full" />
            </div>
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="block text-xs text-gray-600 mb-1">From</label>
                <input type="date" value={relationshipFilters.fromDate} onChange={e => setRelationshipFilters(prev => ({...prev, fromDate: e.target.value ? e.target.value + 'T00:00:00' : ''}))} className="w-full border border-gray-300 rounded px-2 py-1" />
              </div>
              <div className="flex-1">
                <label className="block text-xs text-gray-600 mb-1">To</label>
                <input type="date" value={relationshipFilters.toDate} onChange={e => setRelationshipFilters(prev => ({...prev, toDate: e.target.value ? e.target.value + 'T23:59:59' : ''}))} className="w-full border border-gray-300 rounded px-2 py-1" />
              </div>
            </div>
          </div>
        </div>

        {/* Add Relation */}
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center">
              <LinkIcon className="h-4 w-4 text-green-600 mr-2" />
              <span className="font-medium text-gray-900">Add Relationship</span>
            </div>
            <button onClick={() => setIsAddRelationshipOpen(!isAddRelationshipOpen)} className="text-sm px-3 py-1 border rounded bg-gray-50 hover:bg-gray-100">{isAddRelationshipOpen ? 'Close' : 'Open'}</button>
          </div>
          {isAddRelationshipOpen && (
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs text-gray-600 mb-1">Source Concept</label>
                <input value={addRelationshipForm.source} onChange={e => setAddRelationshipForm(form => ({...form, source: e.target.value}))} className="w-full border border-gray-300 rounded px-2 py-1" placeholder="e.g., Authentication" />
              </div>
              <div>
                <label className="block text-xs text-gray-600 mb-1">Relation</label>
                <select value={addRelationshipForm.relation} onChange={e => setAddRelationshipForm(form => ({...form, relation: e.target.value}))} className="w-full border border-gray-300 rounded px-2 py-1">
                  {['CAUSES','CONTRADICTS','DEPENDS_ON','SUPPORTS','RELATES_TO'].map(type => <option key={type} value={type}>{type}</option>)}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs text-gray-600 mb-1">Target Concept</label>
                <input value={addRelationshipForm.target} onChange={e => setAddRelationshipForm(form => ({...form, target: e.target.value}))} className="w-full border border-gray-300 rounded px-2 py-1" placeholder="e.g., Access Control" />
              </div>
              <div className="md:col-span-5">
                <label className="block text-xs text-gray-600 mb-1">Evidence (optional)</label>
                <textarea rows={2} value={addRelationshipForm.evidence} onChange={e => setAddRelationshipForm(form => ({...form, evidence: e.target.value}))} className="w-full border border-gray-300 rounded px-2 py-1" placeholder="Short quote or note (<= 240 chars)" />
              </div>
              <div className="md:col-span-5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-600">Confidence</span>
                  <input type="range" min="0" max="1" step="0.05" value={addRelationshipForm.confidence} onChange={e => setAddRelationshipForm(form => ({...form, confidence: parseFloat(e.target.value)}))} />
                  <span className="text-xs text-gray-800">{addRelationshipForm.confidence.toFixed(2)}</span>
                </div>
                <button onClick={handleAddRelationship} className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700">Add</button>
              </div>
            </div>
          )}
        </div>

        {/* Relationships List */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3 flex items-center">
            <GitBranch className="h-5 w-5 mr-2 text-purple-600" />
            Relationships ({isRelationshipLoading ? 'loading…' : relationshipList.length})
          </h3>
          <div className="max-h-64 overflow-y-auto border border-gray-200 rounded">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="text-left p-2">Source</th>
                  <th className="text-left p-2">Type</th>
                  <th className="text-left p-2">Target</th>
                  <th className="text-left p-2">Confidence</th>
                  <th className="text-left p-2">Created</th>
                </tr>
              </thead>
              <tbody>
                {relationshipList.map((relationship, index) => (
                  <tr key={index} className="border-t">
                    <td className="p-2">{relationship.source}</td>
                    <td className="p-2">
                      <span className={`px-2 py-0.5 text-xs rounded-full ${{
                        'CAUSES':'bg-red-100 text-red-700',
                        'CONTRADICTS':'bg-orange-100 text-orange-700',
                        'DEPENDS_ON':'bg-blue-100 text-blue-700',
                        'SUPPORTS':'bg-green-100 text-green-700',
                        'RELATES_TO':'bg-gray-100 text-gray-700'
                      }[relationship.relation]}`}>{relationship.relation}</span>
                    </td>
                    <td className="p-2">{relationship.target}</td>
                    <td className="p-2">{(relationship.confidence ?? 0).toFixed(2)}</td>
                    <td className="p-2">{relationship.created_at ? new Date(relationship.created_at).toLocaleString() : '-'}</td>
                  </tr>
                ))}
                {relationshipList.length === 0 && !isRelationshipLoading && (
                  <tr>
                    <td className="p-3 text-center text-gray-500" colSpan={5}>No relationships found for current filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        {/*  */}
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3 flex items-center">
            Search Bar
          </h3>
          <div className="flex space-x-3">
            <input
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleEntitySearch()}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <button
              onClick={handleEntitySearch}
              disabled={isLoading || !searchQuery.trim()}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              Search
            </button>
          </div>

          {entitySearchResults && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              {entitySearchResults.error ? (
                <div className="text-red-600">Error: {entitySearchResults.error}</div>
              ) : (
                <div>
                  <div className="font-medium text-gray-900 mb-2">
                    Found {entitySearchResults.count} sections related to "{entitySearchResults.entity}"
                  </div>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {entitySearchResults.related_steps?.map((step, index) => (
                      <div key={index} className="bg-white p-3 rounded border">
                        <div className="font-medium text-sm">{step.description}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Document: {step.sop_title} | Section {step.order + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-3 flex items-center">
            Knowledge Base
          </h3>
          
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {(knowledgeGraphData?.documents?.sops ?? []).map((document) => (
              <div key={document.id} className="border border-gray-200 rounded-lg">
                <button
                  onClick={() => handleDocumentSelect(document)}
                  className="w-full p-4 text-left hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-gray-900">{document.title}</div>
                      <div className="text-sm text-gray-600">
                        {document.step_count} steps • Created {new Date(document.created_at).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                        {document.step_count} steps
                      </span>
                      <Eye className="h-4 w-4 text-gray-400" />
                    </div>
                  </div>
                </button>
                
                {selectedDocument?.id === document.id && (
                  <div className="border-t border-gray-200 p-4 bg-gray-50">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="font-medium text-gray-700">ID:</span>
                        <span className="ml-2 text-gray-600 font-mono text-xs">{document.id}</span>
                      </div>
                      <div>
                        <span className="font-medium text-gray-700">Sections:</span>
                        <span className="ml-2 text-gray-600">{document.step_count}</span>
                      </div>
                    </div>
                    
                    <div className="mt-3 flex space-x-2">
                      <button className="px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700">
                        View Details
                      </button>
                      <button className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700">
                        Open Document
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Neo4jGraph;
