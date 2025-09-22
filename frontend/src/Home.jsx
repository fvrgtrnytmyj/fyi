import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Brain, Clock, Database, Mic, Cloud, FileText, Home, MessageSquare, Settings, TrendingUp, Upload } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import QueryInput from './dashboard/QueryInput';
import UploadIngest from './dashboard/UploadIngest';
import Neo4jGraph from './dashboard/Neo4jGraph';
import Sidenav from './dashboard/Sidenav';
import serviceAPI from './lib/services';

const ProductsExplain = () => (
  <div className="my-8">
    <h3 className="text-2xl font-semibold mb-4 text-gray-900 flex items-center">
      <span className="mr-2">💡</span> Platform Capabilities
    </h3>
    
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-blue-100/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <div className="relative z-10">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
            <Brain className="h-6 w-6 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold mb-2 text-gray-900">Advanced AI Models</h3>
          <p className="text-gray-700 text-sm mb-3">
            Leveraging Llama 3.1 and GPT models to understand document context and answer complex queries with precision.
          </p>
          <div className="bg-blue-50 rounded-lg p-2 text-xs text-gray-600">
            <code className="block">Model: llama-3.1-8b-instant</code>
            <code className="block">Context: 8K tokens</code>
            <code className="block">Tuning: Knowledge-optimized</code>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-blue-100/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <div className="relative z-10">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
            <Cloud className="h-6 w-6 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold mb-2 text-gray-900">Azure Cloud Integration</h3>
          <p className="text-gray-700 text-sm mb-3">
            Enterprise-grade vector storage with Azure Cosmos DB for reliable, scalable knowledge management.
          </p>
          <div className="bg-blue-50 rounded-lg p-2 text-xs text-gray-600">
            <code className="block">Cosmos DB: Vector collections</code>
            <code className="block">Storage: Enterprise-scale</code>
            <code className="block">Embeddings: 384-dimensional</code>
          </div>
        </div>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
        <div className="absolute inset-0 bg-gradient-to-br from-blue-50 to-blue-100/50 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        <div className="relative z-10">
          <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4">
            <Mic className="h-6 w-6 text-blue-600" />
          </div>
          <h3 className="text-lg font-semibold mb-2 text-gray-900">Voice Interaction</h3>
          <p className="text-gray-700 text-sm mb-3">
            Natural conversation with your knowledge base using Whisper ASR and text-to-speech technologies.
          </p>
          <div className="bg-blue-50 rounded-lg p-2 text-xs text-gray-600">
            <code className="block">ASR: Whisper technology</code>
            <code className="block">Voice output: Multiple voices</code>
            <code className="block">Interaction: Natural dialogue</code>
          </div>
        </div>
      </div>
    </div>
    
    <h3 className="text-2xl font-semibold mb-4 text-gray-900 flex items-center">
      <span className="mr-2">🔍</span> Knowledge Access Features
    </h3>
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow group">
        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
          <Upload className="h-6 w-6 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold mb-2 text-gray-900">Intelligent Document Processing</h3>
        <p className="text-gray-600 text-sm">
          Automatically analyze and index documents, extracting key concepts and relationships for your Graph Vizualization.
        </p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow group">
        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
          <MessageSquare className="h-6 w-6 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold mb-2 text-gray-900">Conversational Knowledge</h3>
        <p className="text-gray-600 text-sm">
          Ask complex questions in plain language and receive accurate answers with source references and confidence metrics.
        </p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow group">
        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
          <Brain className="h-6 w-6 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold mb-2 text-gray-900">Semantic Understanding</h3>
        <p className="text-gray-600 text-sm">
          Advanced contextual comprehension that understands concepts beyond keyword matching for more relevant results.
        </p>
      </div>
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow group">
        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center mb-4 group-hover:bg-blue-200 transition-colors">
          <Database className="h-6 w-6 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold mb-2 text-gray-900">Connected Knowledge</h3>
        <p className="text-gray-600 text-sm">
          Visualize and navigate connections between concepts, documents, and data points in your personal Graph Vizualization.
        </p>
      </div>
    </div>
  </div>
);

const TopCard = ({ stats }) => (
  <div className="my-8">
    <h3 className="text-2xl font-semibold mb-4 text-gray-900 flex items-center">
      <span className="mr-2">📊</span> System Metrics
    </h3>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {stats.map((stat, index) => (
        <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow relative overflow-hidden group">
          <div className="absolute inset-0 bg-blue-50 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-4">
              <div className="bg-blue-100 p-2 rounded-lg">
                <stat.icon className="h-7 w-7 text-blue-600" />
              </div>
              <span className="text-sm font-medium px-2 py-1 rounded-full bg-blue-50 text-blue-700">
                {stat.change}
              </span>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-1">{stat.value}</h3>
            <p className="text-blue-800 text-sm font-medium mb-1">{stat.title}</p>
            {stat.description && (
              <p className="text-gray-500 text-xs">{stat.description}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  </div>
);

const HomeScreen = () => {
  const [activeTab, setActiveTab] = useState('home');
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [contextFilter, setContextFilter] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [totalFiles, setTotalFiles] = useState(0);
  const fileInputRef = useRef(null);

  const sidenavItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'chat', label: 'Knowledge Query', icon: MessageSquare },
    { id: 'documents', label: 'Knowledge Base', icon: FileText },
    { id: 'knowledge', label: 'Graph', icon: Database },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Logs', icon: Settings },
  ];

  useEffect(() => {
    loadDocuments();
    fetchTotalFiles();
  }, []);

  const loadDocuments = async () => {
    try {
      const docs = await serviceAPI.DocGet();
      setDocuments(docs.documents || []);
    } catch (error) {
    }
  };

  const fetchTotalFiles = async () => {
    try {
      const response = await serviceAPI.FileGet();
      setTotalFiles(response.total_files || response.files.length || 0);
    } catch (error) {
      setTotalFiles(0);
    }
  };


  const handleSendMessage = async (messageText = null) => {
    const textToSend = messageText || inputMessage;
    if (!textToSend.trim()) return;
    const userMessage = {
      id: Date.now(),
      text: textToSend,
      sender: 'user',
      timestamp: new Date().toLocaleTimeString()
    };
    setMessages(prev => [...prev, userMessage]);
    setInputMessage('');
    setIsLoading(true);
    try {
      // Use advanced query with context filter if available
      const response = contextFilter 
        ? await serviceAPI.AdvanceQ(textToSend, { 
            voiceEnabled: isVoiceMode, 
            contextFilter 
          })
        : await serviceAPI.DocQuery(textToSend, isVoiceMode);
        
      const aiMessage = {
        id: Date.now() + 1,
        text: response.response,
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString(),
        sources: response.sources,
        confidence: response.confidence,
        intent: response.intent,
        usage: response.usage,
        uploadDetected: response.upload_detected,
        uploadGuidance: response.upload_guidance
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error) {
      const errorMessage = {
        id: Date.now() + 1,
        text: 'Sorry, I encountered an error processing your request. Please try again.',
        sender: 'ai',
        timestamp: new Date().toLocaleTimeString(),
        isError: true
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const removeUploadedFile = (fileId) => {
    setUploadedFiles(prev => prev.filter(file => file.id !== fileId));
  };

  // Clear messages function
  const clearMessages = () => {
    setMessages([]);
  };

  const pushMessage = (message) => {
    setMessages(prev => [...prev, message]);
  };

  const stats = [
    { 
      title: 'Documents Processed', 
      value: totalFiles.toString(), 
      change: '+12%', 
      icon: FileText, 
      color: 'text-blue-600',
      description: 'Semantic analysis with intelligent chunking'
    },
    { 
      title: 'Vector Database', 
      value: 'Azure Cosmos', 
      change: 'Active', 
      icon: Database, 
      color: 'text-blue-600',
      description: 'Enterprise-grade vector storage with AI indexing'
    },
    { 
      title: 'Average Response', 
      value: '1.2s', 
      change: '-15%', 
      icon: Clock, 
      color: 'text-blue-600',
      description: 'High-performance LLM inference and retrieval'
    },
    { 
      title: 'Graph Structure', 
      value: 'Neo4j', 
      change: 'Connected', 
      icon: Database, 
      color: 'text-blue-600',
      description: 'Relationship mapping for contextual insights'
    },
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return (
          <div className="space-y-6">
            <div className="bg-blue-50 border border-blue-200 rounded-2xl p-8 relative overflow-hidden shadow-sm">
              <div className="relative max-w-3xl">
                <h1 className="text-4xl font-bold mb-2 text-gray-800 leading-tight">🏠 Personal Graph Vizualization Dashboard</h1>
                <h2 className="text-xl font-medium mb-4 text-blue-600">Welcome, Kimberly Tiong</h2>
                <p className="text-lg text-gray-600 mb-6">Your AI-Powered Knowledge Management Platform</p>
                
                <div className="w-full h-px bg-blue-200 my-6"></div>
                
                <div className="mb-6">
                  <h3 className="text-2xl font-semibold mb-3 text-blue-700 flex items-center">
                    <span className="mr-2">🌟</span> Overview
                  </h3>
                  <p className="text-gray-700 text-lg">
                    The Personal Graph Vizualization transforms how you interact with your information.
                    Upload documents, notes, or voice recordings — our AI extracts key concepts, links related ideas, 
                    and stores them in a graph for fast, intelligent retrieval.
                  </p>
                </div>
                
                <div className="w-full h-px bg-blue-200 my-6"></div>
                
                <div className="mb-6">
                  <h3 className="text-2xl font-semibold mb-3 text-blue-700 flex items-center">
                    <span className="mr-2">⚙️</span> Intelligent Technology Stack
                  </h3>
                  <ul className="space-y-2 text-gray-700">
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Llama 3.1 8B Instant and gpt-4o-mini</span> – high-performance LLM for text understanding</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">OpenAI Whisper ASR</span> – accurate speech-to-text</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Embedding ada-large3 Sentence Transformers</span> – embeddings for semantic search</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Azure Cosmos DB</span> – enterprise vector storage</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Neo4j</span> – relationship graph for deep insights</span>
                    </li>
                  </ul>
                </div>
                
                <div className="w-full h-px bg-blue-200 my-6"></div>
                
                <div className="mb-6">
                  <h3 className="text-2xl font-semibold mb-3 text-blue-700 flex items-center">
                    <span className="mr-2">🚀</span> What You Can Do
                  </h3>
                  <ul className="space-y-2 text-gray-700">
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Upload Content</span> – PDF, DOCX, Markdown, or text, speech</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Ask Questions</span> – natural language queries with citations</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Explore the Graph</span> – see how knowledge is connected</span>
                    </li>
                    <li className="flex items-start">
                      <span className="mr-2">•</span>
                      <span><span className="font-medium text-blue-800">Voice Interaction</span> – hands-free queries and answers</span>
                    </li>
                  </ul>
                </div>
                
                <div className="w-full h-px bg-blue-200 my-6"></div>
                
              </div>
              <div className="absolute top-0 right-0 w-64 h-64 opacity-5">
              </div>
            </div>
            <TopCard stats={stats} />
            <div className="grid grid-cols-1 gap-6">
              <ProductsExplain />
            </div>
          </div>
        );
      case 'chat':
        return (
          <div className="w-full h-[calc(100vh-4rem)]">
            <QueryInput
              isVoiceMode={isVoiceMode}
              setIsVoiceMode={setIsVoiceMode}
              messages={messages}
              inputMessage={inputMessage}
              setInputMessage={setInputMessage}
              handleSendMessage={handleSendMessage}
              isLoading={isLoading}
              clearMessages={clearMessages}
              pushMessage={pushMessage}
              className="h-full"
            />
          </div>
        );
      case 'documents':
        return (
          <UploadIngest
            // uploadedFiles={documents}
            onUploadNew={() => setActiveTab('upload')}
          />
        );
      case 'knowledge':
        return (
          <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
            <Neo4jGraph 
              documents={documents}
            />
          </div>
        );
      default:
        return (
          <div className="text-center py-12">
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 max-w-md mx-auto">
              <h2 className="text-xl font-semibold text-gray-800 mb-2">
                {sidenavItems.find(item => item.id === activeTab)?.label}
              </h2>
              <p className="text-gray-600">TBA</p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidenav className="" sidenavItems={sidenavItems} activeTab={activeTab} setActiveTab={setActiveTab} />
      <div className="flex-1 ml-64 p-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

export default HomeScreen;
