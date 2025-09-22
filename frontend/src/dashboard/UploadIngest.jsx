import {
  Warning,
  CalendarToday,
  CheckCircle,
  Storage,
  Download,
  Edit,
  Description,
  GridView,
  List,
  MoreVert,
  Add,
  Refresh,
  Search,
  ArrowUpward,
  ArrowDownward,
  Delete,
  Upload,
  Cancel,
  Visibility,
  Close
} from '@mui/icons-material';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { serviceAPI } from '../lib/services';
import audioProcessingManager from '../lib/whisper';

const UploadIngest = ({ onCreateNew }) => {
  const [fileCollection, setFileCollection] = useState([]);
  const [textEntries, setTextEntries] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [segmentMapping, setSegmentMapping] = useState({});
  const [queryText, setQueryText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortField, setSortField] = useState('date');
  const [sortDirection, setSortDirection] = useState('desc');
  const [displayMode, setDisplayMode] = useState('table');
  const [checkedItems, setCheckedItems] = useState([]);
  const [activeItem, setActiveItem] = useState(null);
  const [contentPreview, setContentPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewIssue, setPreviewIssue] = useState(null);
  const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const [fileToUpload, setFileToUpload] = useState(null);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadLabels, setUploadLabels] = useState('');
  const [learnedDate, setLearnedDate] = useState('');
  const [uploadInProgress, setUploadInProgress] = useState(false);
  const [uploadIssue, setUploadIssue] = useState(null);
  const [entryTitle, setEntryTitle] = useState('');
  const [entryLabels, setEntryLabels] = useState('');
  const [entryText, setEntryText] = useState('');
  const [entryDate, setEntryDate] = useState('');
  const [pictureFile, setPictureFile] = useState(null);
  const [pictureDescription, setPictureDescription] = useState('');
  const [pictureProcessing, setPictureProcessing] = useState(false);
  const [pictureIssue, setPictureIssue] = useState(null);
  const [pictureResult, setPictureResult] = useState('');
  const pictureRef = useRef(null);
  const [entrySaving, setEntrySaving] = useState(false);
  const [entryIssue, setEntryIssue] = useState(null);
  const [entryResult, setEntryResult] = useState('');
  const [voiceRecording, setVoiceRecording] = useState(false);
  const [voiceProcessing, setVoiceProcessing] = useState(false);
  const [voiceIssue, setVoiceIssue] = useState(null);
  const [autoSaveVoice, setAutoSaveVoice] = useState(false);
  const [operationResult, setOperationResult] = useState('');
  const uploadRef = useRef(null);
  const [textEditor, setTextEditor] = useState(null);
  const [fileEditor, setFileEditor] = useState(null);
  
  // Additional missing state variables
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [notes, setNotes] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('date');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('table');
  const [documentUploadTitle, setDocumentUploadTitle] = useState('');
  const [documentUploadTags, setDocumentUploadTags] = useState('');
  const [documentUploadFile, setDocumentUploadFile] = useState(null);
  const [documentUploadError, setDocumentUploadError] = useState(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTags, setNoteTags] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteError, setNoteError] = useState(null);
  const [noteSuccess, setNoteSuccess] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState(null);
  const [imageSuccess, setImageSuccess] = useState('');
  const [isDocumentUploading, setIsDocumentUploading] = useState(false);
  const [isNoteSaving, setIsNoteSaving] = useState(false);
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [isNoteRecording, setIsNoteRecording] = useState(false);
  const [isNoteTranscribing, setIsNoteTranscribing] = useState(false);
  const [noteVoiceError, setNoteVoiceError] = useState(null);
  const [isAutoSaveVoiceNote, setIsAutoSaveVoiceNote] = useState(false);
  const [documentLearnedAt, setDocumentLearnedAt] = useState('');
  const [noteLearnedAt, setNoteLearnedAt] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');
  const [fileInputRef, setFileInputRef] = useState(null);
  const [imageInputRef, setImageInputRef] = useState(null);
  const [chunksMap, setChunksMap] = useState({});
  const [baseApiUrl, setBaseApiUrl] = useState(import.meta.env.VITE_API_URL || 'http://localhost:8000');
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [previewContent, setPreviewContent] = useState(null);
  const [previewError, setPreviewError] = useState(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [noteEditor, setNoteEditor] = useState(null);
  const [documentEditor, setDocumentEditor] = useState(null);

  const loadDataAndSegments = useCallback(async () => {
    try {
      const dataResponse = await serviceAPI.FileGet();
        const processedFiles = dataResponse.files.map(item => ({
          id: item.name,
          name: item.name,
          size: item.size_bytes,
          uploaded_at: item.modified_at,
          created_at: item.created_at || null,
          status: item.is_note ? 'note' : 'processed',
          preview: item.preview || '',
          tags: item.tags || [],
          title: item.title || null,
          type: item.type || 'document'
        }));
      setFileCollection(processedFiles);
      setTotalCount(dataResponse.total_files || processedFiles.length);

      const segmentResponse = await serviceAPI.ChuckGet();
      const segmentData = {};
      if (segmentResponse && segmentResponse.files) {
        segmentResponse.files.forEach(item => {
          segmentData[item.name] = item.chunk_count;
        });
      }
      setSegmentMapping(segmentData);
        const noteEntries = processedFiles
          .filter(item => item.status === 'note')
          .map(item => ({
            id: item.name,
            title: item.title || item.name.replace('.txt', ''),
            size: item.size,
            uploaded_at: item.created_at || item.uploaded_at,
            created_at: item.created_at || null,
            preview: item.preview,
            tags: item.tags || []
          }));
      setTextEntries(noteEntries);
    } catch (error) {
      setFileCollection([]);
      setTotalCount(0);
      setSegmentMapping({});
    }
  }, []);

  useEffect(() => {
    loadDataAndSegments();
  }, [loadDataAndSegments]);

  // Missing functions that need to be added
  const fetchFilesAndChunks = () => {
    loadDataAndSegments();
  };

  const onUploadNew = () => {
    // This function should be passed as a prop or defined elsewhere
    console.log('Upload new document');
  };

  const handleDocumentUpload = async (event) => {
    event.preventDefault();
    if (!fileToUpload) {
      setUploadIssue('Please select a file to upload.');
      return;
    }
    setUploadInProgress(true);
    setUploadIssue(null);
    try {
      await serviceAPI.DocUpload(fileToUpload, {
        title: uploadTitle || undefined,
        tags: uploadLabels ? uploadLabels.split(',').map(tag => tag.trim()) : [],
        learnedAt: learnedDate || undefined
      });
      setFileToUpload(null);
      setUploadTitle('');
      setUploadLabels('');
      setLearnedDate('');
      if (event.target?.reset) {
        event.target.reset();
      }
      if (uploadRef.current) {
        uploadRef.current.value = '';
      }
      await loadDataAndSegments();
    } catch (error) {
      setUploadIssue(error?.response?.data?.detail || error.message || 'Upload failed');
    } finally {
      setUploadInProgress(false);
    }
  };

  const handleNoteSubmit = async (event) => {
    event.preventDefault();
    if (!entryText.trim()) {
      setEntryIssue('Please enter some content for the note.');
      return;
    }
    setEntrySaving(true);
    setEntryIssue(null);
    try {
      await serviceAPI.uploadTextSnippet({
        title: entryTitle || undefined,
        content: entryText,
        tags: entryLabels ? entryLabels.split(',').map(tag => tag.trim()) : [],
        learned_at: entryDate || undefined
      });
      setEntryTitle('');
      setEntryLabels('');
      setEntryText('');
      setEntryDate('');
      await loadDataAndSegments();
    } catch (error) {
      setEntryIssue(error?.response?.data?.detail || error.message || 'Failed to save note');
    } finally {
      setEntrySaving(false);
    }
  };

  const handleImageAnalyze = async (event) => {
    event.preventDefault();
    setPictureIssue(null);
    if (!pictureFile) {
      setPictureIssue('Please select a PNG or JPG image.');
      return;
    }
    try {
      setPictureProcessing(true);
      const response = await serviceAPI.analyzeImage(pictureFile, { 
        caption: pictureDescription || undefined, 
        context: null, 
        autoIngestIfIrrelevant: true 
      });
      setPictureResult(`Image saved: ${response?.note?.title || 'Screenshot note'}. You can now ask questions about it.`);
      setPictureFile(null);
      setPictureDescription('');
      await loadDataAndSegments();
    } catch (error) {
      setPictureIssue(error?.response?.data?.detail || error.message || 'Failed to analyze image');
    } finally {
      setPictureProcessing(false);
    }
  };

  const handleDeleteSelected = () => {
    if (selectedDocuments.length === 0) return;
    
    if (window.confirm(`Are you sure you want to delete ${selectedDocuments.length} document(s)?`)) {
      setSelectedDocuments([]);
    }
  };

  // Additional missing functions
  const handleSelectDoc = (docId) => {
    setSelectedDocuments(prev => 
      prev.includes(docId) 
        ? prev.filter(id => id !== docId)
        : [...prev, docId]
    );
  };

  const handleSelectAll = () => {
    if (selectedDocuments.length === filteredDocuments.length) {
      setSelectedDocuments([]);
    } else {
      setSelectedDocuments(filteredDocuments.map(doc => doc.id || doc.name));
    }
  };

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  const handleDownloadSelected = () => {
    selectedDocuments.forEach(docId => {
      const doc = filteredDocuments.find(d => (d.id || d.name) === docId);
      if (doc) {
        const downloadLink = document.createElement('a');
        downloadLink.href = `${baseApiUrl}/files/raw/${encodeURIComponent(doc.name)}`;
        downloadLink.download = doc.name;
        document.body.appendChild(downloadLink);
        downloadLink.click();
        document.body.removeChild(downloadLink);
      }
    });
  };

  const handleDownloadDocument = (doc) => {
    if (!doc?.name) return;
    const downloadLink = document.createElement('a');
    downloadLink.href = `${baseApiUrl}/files/raw/${encodeURIComponent(doc.name)}`;
    downloadLink.download = doc.name;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
  };

  const handlePreviewDocument = async (doc) => {
    if (!doc?.name) return;
    const fileUrl = `${baseApiUrl}/files/raw/${encodeURIComponent(doc.name)}`;
    setSelectedDocument({ ...doc, url: fileUrl });
    setPreviewContent(null);
    setPreviewError(null);
    const extension = doc.name.split('.').pop()?.toLowerCase();

    if (['txt', 'md', 'markdown'].includes(extension)) {
      if (doc.preview) {
        setPreviewContent({ type: 'text', data: doc.preview });
        setIsPreviewLoading(false);
      } else {
        setIsPreviewLoading(true);
      }
      try {
        const response = await fetch(fileUrl);
        if (!response.ok) {
          throw new Error(`Unable to load preview (status ${response.status})`);
        }
        const text = await response.text();
        setPreviewContent({ type: 'text', data: text });
      } catch (error) {
        setPreviewError(error.message || 'Failed to load preview');
      } finally {
        setIsPreviewLoading(false);
      }
    } else {
      setPreviewContent(null);
      setIsPreviewLoading(false);
    }
  };

  const handleDocDelEntry = async (doc) => {
    const identifier = doc?.name || doc?.id;
    if (!identifier) return;
    const itemType = doc.status === 'note' || doc.type === 'note' ? 'note' : 'document';
    if (!window.confirm(`Delete this ${itemType}?`)) return;
    try {
      await serviceAPI.DocDel(identifier);
      if (selectedDocument && selectedDocument.name === identifier) {
        setSelectedDocument(null);
        setPreviewContent(null);
        setPreviewError(null);
      }
      await loadDataAndSegments();
    } catch (error) {
      alert(error?.response?.data?.detail || error.message || 'Failed to delete document');
    }
  };

  const openNoteEditor = (note) => {
    setNoteEditor({
      filename: note.name || note.id,
      titleInput: note.title || '',
      tagsInput: (note.tags || []).join(', '),
      contentInput: note.content || '',
      saving: false,
      error: ''
    });
  };

  const handleSaveNoteEditor = async () => {
    if (!noteEditor) return;
    if (!noteEditor.contentInput.trim()) {
      setNoteEditor(prev => prev ? { ...prev, error: 'Content cannot be empty.' } : prev);
      return;
    }
    setNoteEditor(prev => prev ? { ...prev, saving: true, error: '' } : prev);
    try {
      await serviceAPI.NoteUpdate(noteEditor.filename, {
        title: noteEditor.titleInput || undefined,
        content: noteEditor.contentInput,
        tags: noteEditor.tagsInput ? noteEditor.tagsInput.split(',').map(tag => tag.trim()) : []
      });
      setNoteEditor(null);
      await loadDataAndSegments();
    } catch (error) {
      setNoteEditor(prev => prev ? {
        ...prev,
        saving: false,
        error: error?.response?.data?.detail || error.message || 'Failed to save note'
      } : prev);
    }
  };

  const saveFileEditor = async () => {
    if (!fileEditor) return;
    if (!fileEditor.file) {
      setFileEditor(previous => previous ? { ...previous, error: 'Please choose a replacement file.' } : previous);
      return;
    }
    setFileEditor(previous => previous ? { ...previous, uploading: true, error: '' } : previous);
    try {
      await serviceAPI.DocReplace(fileEditor.filename, fileEditor.file, {
        title: fileEditor.titleInput || undefined,
        tags: fileEditor.tagsInput ? fileEditor.tagsInput.split(',').map(tag => tag.trim()) : []
      });
      setFileEditor(null);
      await loadDataAndSegments();
    } catch (error) {
      setFileEditor(previous => previous ? {
        ...previous,
        uploading: false,
        error: error?.response?.data?.detail || error.message || 'Failed to replace document'
      } : previous);
    }
  };

  const getItemTypeDescription = (item) => {
    if (!item?.name) return 'Document';
    if (item.type === 'note' || item.status === 'note') return 'Text Note';
    const extension = item.name.split('.').pop();
    return extension ? extension.toUpperCase() : 'Document';
  };

  const getStatusSymbol = (state) => {
    switch (state) {
      case 'processed':
        return <CheckCircle sx={{ fontSize: 16 }} />;
      case 'processing':
        return <Refresh sx={{ fontSize: 16 }} className="animate-spin" />;
      case 'failed':
        return <Cancel sx={{ fontSize: 16 }} />;
      case 'note':
        return <Description sx={{ fontSize: 16 }} />;
      default:
        return <Warning sx={{ fontSize: 16 }} />;
    }
  };

  const getStatusStyling = (state) => {
    switch (state) {
      case 'processed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-blue-100 text-blue-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'note':
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };

  const calculateSize = (byteCount) => {
    if (!byteCount) return 'Unknown';
    const units = ['B', 'KB', 'MB', 'GB'];
    const index = Math.floor(Math.log(byteCount) / Math.log(1024));
    return `${(byteCount / Math.pow(1024, index)).toFixed(1)} ${units[index]}`;
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Unknown';
    return new Date(timestamp).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const startVoiceNote = () => {
    setIsNoteRecording(true);
    // Voice recording logic would go here
  };

  const stopVoiceNote = () => {
    setIsNoteRecording(false);
    setIsNoteTranscribing(true);
    // Voice transcription logic would go here
    setTimeout(() => setIsNoteTranscribing(false), 2000);
  };

  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;
  const totalPages = Math.ceil(filteredDocuments.length / itemsPerPage);
  
  const handlePreviousPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages, prev + 1));
  };


  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-blue-600 to-blue-800 rounded-xl p-6 shadow-lg">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="text-white">
            <h1 className="text-2xl font-bold">Knowledge Base</h1>
            <p className="mt-1 opacity-90">Centralize your documents and extract intelligence</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={fetchFilesAndChunks}
              className="flex items-center space-x-2 px-4 py-2 bg-white/20 text-white rounded-lg hover:bg-white/30 transition-colors backdrop-blur-sm"
              title="Reload documents"
            >
              <Refresh className="h-4 w-4" />
              <span className="text-sm font-medium">Refresh</span>
            </button>
            <button
              onClick={onUploadNew}
              className="flex items-center space-x-2 px-4 py-2 bg-white text-blue-700 rounded-lg hover:bg-blue-50 transition-colors shadow-sm"
            >
              <Add className="h-4 w-4" />
              <span className="font-medium">New Document</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 space-y-4" onSubmit={handleDocumentUpload}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-blue-700">Upload Knowledge Document</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title (Optional)</label>
              <input
                type="text"
                value={documentUploadTitle}
                onChange={(e) => setDocumentUploadTitle(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                placeholder="Document title"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Tags (comma separated)</label>
              <input
                type="text"
                value={documentUploadTags}
                onChange={(e) => setDocumentUploadTags(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                placeholder="project, important, quarterly"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Learned Date (optional)</label>
              <input
                type="datetime-local"
                value={documentLearnedAt}
                onChange={(e) => setDocumentLearnedAt(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 cursor-pointer border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-lg px-6 py-8 text-center transition-colors"
            >
              <Upload className="h-8 w-8 text-gray-400 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Click to select or drop file here</p>
              <span className="mt-2 block text-xs text-gray-500">
                {documentUploadFile ? documentUploadFile.name : 'PDF, DOCClose, Markdown, TCloseT'}
              </span>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files && e.target.files[0];
                setDocumentUploadFile(file || null);
                if (file) {
                  setDocumentUploadError(null);
                }
              }}
              accept=".pdf,.docx,.md,.txt"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg shadow-sm hover:bg-blue-700 transition-colors"
              disabled={isDocumentUploading}
            >
              {isDocumentUploading ? (
                <>
                  <Refresh className="h-4 w-4 animate-spin" />
                  <span>Uploading…</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Upload</span>
                </>
              )}
            </button>
          </div>
          {documentUploadError && (
            <p className="text-sm text-red-600">{documentUploadError}</p>
          )}
          {uploadSuccess && (
            <p className="text-sm text-green-600">{uploadSuccess}</p>
          )}
        </form>

        <form className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 space-y-4" onSubmit={handleNoteSubmit}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-purple-700">Create Quick Note</h2>
            <span className="text-xs text-gray-500">Saved directly to knowledge base</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
                placeholder="What did you learn?"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Tags</label>
              <input
                type="text"
                value={noteTags}
                onChange={(e) => setNoteTags(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
                placeholder="insight, week-42"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Learned Date (optional)</label>
              <input
                type="datetime-local"
                value={noteLearnedAt}
                onChange={(e) => setNoteLearnedAt(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-gray-700">Content</label>
              <div className="flex items-center gap-2">
                {noteVoiceError && (
                  <span className="text-xs text-red-600">{noteVoiceError}</span>
                )}
                {isNoteTranscribing && (
                  <span className="text-xs text-blue-600">Transcribing…</span>
                )}
                <button
                  type="button"
                  onClick={isNoteRecording ? stopVoiceNote : startVoiceNote}
                  disabled={isNoteSaving || isNoteTranscribing}
                  className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${isNoteRecording ? 'bg-red-600 text-white border-red-600 hover:bg-red-700' : 'bg-white text-purple-700 border-purple-400 hover:bg-purple-50'}`}
                  title={isNoteRecording ? 'Stop recording' : 'Record voice note'}
                >
                  {isNoteRecording ? 'Stop' : 'Record'}
                </button>
                <label className="flex items-center gap-1 text-xs text-gray-600">
                  <input
                    type="checkbox"
                    checked={isAutoSaveVoiceNote}
                    onChange={(e) => setIsAutoSaveVoiceNote(e.target.checked)}
                  />
                  Auto-save
                </label>
              </div>
            </div>
            <textarea
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              rows={6}
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-purple-500 focus:border-purple-500 text-sm"
              placeholder="Write your note here..."
            />
          </div>
          {noteError && <p className="text-sm text-red-600">{noteError}</p>}
          {noteSuccess && <p className="text-sm text-green-600">{noteSuccess}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center space-x-2 px-4 py-2 bg-purple-600 text-white rounded-lg shadow-sm hover:bg-purple-700 transition-colors"
              disabled={isNoteSaving}
            >
              {isNoteSaving ? (
                <>
                  <Refresh className="h-4 w-4 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <Description className="h-4 w-4" />
                  <span>Save Note</span>
                </>
              )}
            </button>
          </div>
        </form>

        <form className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 space-y-4" onSubmit={handleImageAnalyze}>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-emerald-700">Upload Image</h2>
            <span className="text-xs text-gray-500">PNG/JPG → Extract text to note</span>
          </div>
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700">Caption (optional)</label>
              <input
                type="text"
                value={imageCaption}
                onChange={(e) => setImageCaption(e.target.value)}
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm"
                placeholder="e.g., Whiteboard notes about CIA triad"
              />
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={(e) => { e.preventDefault(); imageInputRef.current?.click(); }}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg shadow-sm hover:bg-emerald-700 transition-colors text-sm"
              >
                Choose Image
              </button>
              <span className="text-xs text-gray-600">
                {imageFile ? imageFile.name : 'PNG or JPG'}
              </span>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg"
                onChange={(e) => {
                  const f = e.target.files && e.target.files[0];
                  setImageFile(f || null);
                  if (f) setImageError(null);
                }}
                className="hidden"
              />
            </div>
            <button
              type="submit"
              className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 text-white rounded-lg shadow-sm hover:bg-emerald-700 transition-colors"
              disabled={isImageUploading}
            >
              {isImageUploading ? (
                <>
                  <Refresh className="h-4 w-4 animate-spin" />
                  <span>Analyzing…</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Analyze & Save</span>
                </>
              )}
            </button>
            {imageError && <p className="text-sm text-red-600">{imageError}</p>}
            {imageSuccess && <p className="text-sm text-green-600">{imageSuccess}</p>}
          </div>
        </form>
      </div>

      {notes.length > 0 && (
        <div className="card-corporate p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Text Knowledge Notes</h2>
            <span className="text-sm text-gray-500">{notes.length} note{notes.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="space-y-4">
            {notes.map(note => (
              <div
                key={note.id}
                className="p-4 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-purple-700 break-all">{note.title}</h3>
                    <p className="text-xs text-gray-500 mt-1">{formatDate(note.created_at || note.uploaded_at)}</p>
                  </div>
                  <span className="text-xs font-medium text-gray-500">{formatFileSize(note.size)}</span>
                </div>
                {note.preview && (
                  <p className="text-sm text-gray-700 mt-3 whitespace-pre-wrap">
                    {note.preview.length > 300 ? `${note.preview.slice(0, 300)}…` : note.preview}
                  </p>
                )}
                {note.tags && note.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {note.tags.map((tag) => (
                      <span key={`${note.id}-note-tag-${tag}`} className="text-xs px-2 py-0.5 bg-purple-100 text-purple-700 rounded-full">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-3 mt-3">
                  <button
                    onClick={() => handlePreviewDocument({ ...note, name: note.id, status: 'note' })}
                    className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800"
                  >
                    <Visibility className="h-4 w-4" />
                    <span>View</span>
                  </button>
                  <button
                    onClick={() => handleDownloadDocument({ name: note.id })}
                    className="flex items-center space-x-1 text-sm text-gray-600 hover:text-gray-800"
                  >
                    <Download className="h-4 w-4" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={() => openNoteEditor({ ...note, name: note.id })}
                    className="flex items-center space-x-1 text-sm text-purple-600 hover:text-purple-800"
                  >
                    <Edit className="h-4 w-4" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleDocDelEntry({ ...note, name: note.id, status: 'note' })}
                    className="flex items-center space-x-1 text-sm text-red-600 hover:text-red-800"
                  >
                    <Delete className="h-4 w-4" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card-corporate p-6">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1 relative group">
            <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors">
              <Search className="h-4 w-4" />
            </div>
            <input
              type="text"
              placeholder="Search documents..."
              className="w-full pl-10 pr-12 py-2.5 border border-gray-200 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all hover:border-blue-300"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button 
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
              >
                <Close className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                <Storage className="h-4 w-4 text-blue-500" />
              </div>
              <select
                className="appearance-none bg-white border border-gray-200 rounded-lg pl-10 pr-10 py-2.5 shadow-sm hover:border-blue-300 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-medium"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{ backgroundImage: 'url("data:image/svg+xml,%3csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 20 20\'%3e%3cpath stroke=\'%236b7280\' stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'1.5\' d=\'M6 8l4 4 4-4\'/%3e%3c/svg%3e")', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
              >
                <option value="all">All Status</option>
                <option value="processed">Processed</option>
                <option value="processing">Processing</option>
                <option value="failed">Failed</option>
                <option value="note">Text Notes</option>
              </select>
              <div className="absolute right-0 top-0 bottom-0 flex items-center justify-center pr-3 pointer-events-none">
                <div className="h-4 w-4 text-gray-400 group-hover:text-blue-500 transition-colors"></div>
              </div>
            </div>

            <div className="relative group">
              <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
                {sortOrder === 'asc' ? 
                  <ArrowUpward className="h-4 w-4 text-blue-500" /> : 
                  <ArrowDownward className="h-4 w-4 text-blue-500" />
                }
              </div>
              <select
                className="appearance-none bg-white border border-gray-200 rounded-lg pl-10 pr-10 py-2.5 shadow-sm hover:border-blue-300 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-medium"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ backgroundImage: 'url("data:image/svg+xml,%3csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 20 20\'%3e%3cpath stroke=\'%236b7280\' stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'1.5\' d=\'M6 8l4 4 4-4\'/%3e%3c/svg%3e")', backgroundPosition: 'right 0.5rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.5em 1.5em', paddingRight: '2.5rem' }}
              >
                <option value="date">Sort by Date</option>
                <option value="name">Sort by Name</option>
                <option value="size">Sort by Size</option>
                <option value="status">Sort by Status</option>
              </select>
              <div 
                className="absolute right-0 top-0 bottom-0 flex items-center justify-center pr-3 cursor-pointer"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              >
                <div className="h-4 w-4 text-gray-400 group-hover:text-blue-500 transition-colors"></div>
              </div>
            </div>

            <button
              onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
              className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-3 py-2.5 shadow-sm hover:border-blue-300 transition-all focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm font-medium text-gray-700"
              title={sortOrder === 'asc' ? 'Switch to descending order' : 'Switch to ascending order'}
            >
              {sortOrder === 'asc' ? 
                <ArrowUpward className="h-4 w-4 text-blue-500" /> : 
                <ArrowDownward className="h-4 w-4 text-blue-500" />
              }
              <span>{sortOrder === 'asc' ? 'Ascending' : 'Descending'}</span>
            </button>

            <div className="flex border border-gray-200 rounded-lg overflow-hidden shadow-sm">
              <button
                className={`px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-in-out flex items-center gap-1.5 ${
                  viewMode === 'table' 
                    ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white' 
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
                onClick={() => setViewMode('table')}
              >
                <List className="h-4 w-4" />
                <span>List</span>
              </button>
              <button
                className={`px-4 py-2.5 text-sm font-medium border-l border-gray-200 transition-all duration-200 ease-in-out flex items-center gap-1.5 ${
                  viewMode === 'grid' 
                    ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white' 
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
                onClick={() => setViewMode('grid')}
              >
                <GridView className="h-4 w-4" />
                <span>Grid</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {selectedDocuments.length > 0 && (
        <div className="card-corporate p-4 bg-blue-50 border border-blue-200">
          <div className="flex items-center justify-between">
            <span className="text-sm text-blue-800 font-medium">
              {selectedDocuments.length} document(s) selected
            </span>
            <div className="flex gap-2">
              <button 
                onClick={handleDownloadSelected}
                className="flex items-center space-x-2 px-3 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>Download</span>
              </button>
              <button 
                onClick={handleDeleteSelected}
                className="flex items-center space-x-2 px-3 py-1 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 transition-colors"
              >
                <Delete className="h-4 w-4" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedDocument && (
        <div className="card-corporate p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Preview</h2>
              <p className="text-sm text-gray-500 break-all">{selectedDocument.name}</p>
            </div>
            <button
              onClick={() => {
                setSelectedDocument(null);
                setPreviewContent(null);
                setPreviewError(null);
              }}
              className="text-gray-400 hover:text-gray-600"
              title="Close preview"
            >
              <Close className="h-5 w-5" />
            </button>
          </div>
          {isPreviewLoading ? (
            <div className="text-sm text-gray-500">Loading preview…</div>
          ) : previewError ? (
            <div className="text-sm text-red-600">{previewError}</div>
          ) : (() => {
            const ext = selectedDocument.name.split('.').pop()?.toLowerCase();
            if (ext === 'pdf') {
              return (
                <iframe
                  src={selectedDocument.url}
                  title={`Preview ${selectedDocument.name}`}
                  className="w-full h-96 border border-gray-200 rounded"
                />
              );
            }
            if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
              return (
                <div className="flex justify-center">
                  <img
                    src={selectedDocument.url}
                    alt={selectedDocument.name}
                    className="max-h-[28rem] rounded border border-gray-200"
                  />
                </div>
              );
            }
            if (['txt', 'md', 'markdown'].includes(ext) && previewContent?.type === 'text') {
              return (
                <pre className="bg-gray-50 border border-gray-200 rounded p-4 max-h-96 overflow-y-auto whitespace-pre-wrap text-sm text-gray-800">
                  {previewContent.data}
                </pre>
              );
            }
            return (
              <div className="text-sm text-gray-600">
                <p>Preview not available for this file type.</p>
                <a
                  href={selectedDocument.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center mt-3 text-blue-600 hover:text-blue-800"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Open or download file
                </a>
              </div>
            );
          })()}
          <div className="mt-4 flex items-center space-x-3">
            {selectedDocument.tags && selectedDocument.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {selectedDocument.tags.map((tag) => (
                  <span key={`preview-tag-${tag}`} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                    #{tag}
                  </span>
                ))}
              </div>
            )}
            <button
              onClick={() => handleDownloadDocument(selectedDocument)}
              className="flex items-center space-x-2 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Download</span>
            </button>
            <a
              href={selectedDocument.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-2 px-3 py-2 text-blue-600 hover:text-blue-800"
            >
              <Visibility className="h-4 w-4" />
              <span>Open in new tab</span>
            </a>
          </div>
        </div>
      )}

      {viewMode === 'table' ? (
        <div className="card-corporate overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      checked={selectedDocuments.length === filteredDocuments.length && filteredDocuments.length > 0}
                      onChange={handleSelectAll}
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      className="flex items-center space-x-1 hover:text-gray-700 transition-colors"
                      onClick={() => toggleSort('name')}
                    >
                      <span>Document</span>
                      {sortBy === 'name' && (sortOrder === 'asc' ? <ArrowUpward className="h-3 w-3" /> : <ArrowDownward className="h-3 w-3" />)}
                    </button>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      className="flex items-center space-x-1 hover:text-gray-700 transition-colors"
                      onClick={() => toggleSort('status')}
                    >
                      <span>Status</span>
                      {sortBy === 'status' && (sortOrder === 'asc' ? <ArrowUpward className="h-3 w-3" /> : <ArrowDownward className="h-3 w-3" />)}
                    </button>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      className="flex items-center space-x-1 hover:text-gray-700 transition-colors"
                      onClick={() => toggleSort('size')}
                    >
                      <span>Size</span>
                      {sortBy === 'size' && (sortOrder === 'asc' ? <ArrowUpward className="h-3 w-3" /> : <ArrowDownward className="h-3 w-3" />)}
                    </button>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Chunks</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    <button 
                      className="flex items-center space-x-1 hover:text-gray-700 transition-colors"
                      onClick={() => toggleSort('date')}
                    >
                      <span>Uploaded</span>
                      {sortBy === 'date' && (sortOrder === 'asc' ? <ArrowUpward className="h-3 w-3" /> : <ArrowDownward className="h-3 w-3" />)}
                    </button>
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredDocuments.map((doc, index) => (
                  <tr key={doc.id || index} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                        checked={selectedDocuments.includes(doc.id || doc.name)}
                        onChange={() => handleSelectDoc(doc.id || doc.name)}
                      />
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                          <Description className="h-4 w-4 text-gray-600" />
                        </div>
                        <div>
                          <div className="text-sm font-medium text-gray-900">{doc.name}</div>
                          <div className="text-sm text-gray-500">{getDocumentTypeLabel(doc)}</div>
                          {doc.tags && doc.tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1">
                              {doc.tags.map((tag) => (
                                <span key={`${doc.name}-tag-${tag}`} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        {getStatusIcon(doc.status)}
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadge(doc.status)}`}>
                          {doc.status || 'pending'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 font-mono">{formatFileSize(doc.size)}</td>
                    <td className="px-6 py-4 text-sm text-gray-900">{chunksMap[doc.name] ?? 'N/A'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      <div className="flex items-center space-x-1">
                        <CalendarToday className="h-3 w-3" />
                        <span>{formatDate(doc.created_at || doc.uploaded_at)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handlePreviewDocument(doc)}
                          className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800 transition-colors"
                        >
                          <Visibility className="h-4 w-4" />
                          <span>View</span>
                        </button>
                        <button
                          onClick={() => handleDownloadDocument(doc)}
                          className="flex items-center space-x-1 text-sm text-gray-600 hover:text-gray-800 transition-colors"
                        >
                          <Download className="h-4 w-4" />
                          <span>Download</span>
                        </button>
                        <button
                          onClick={() => doc.status === 'note' 
                            ? openNoteEditor(doc) 
                            : setDocumentEditor({
                                filename: doc.name,
                                titleInput: doc.title || '',
                                tagsInput: (doc.tags || []).join(', '),
                                file: null,
                                uploading: false,
                                error: ''
                              })
                          }
                          className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800 transition-colors"
                        >
                          <Edit className="h-4 w-4" />
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDocDelEntry(doc)}
                          className="flex items-center space-x-1 text-sm text-red-600 hover:text-red-800 transition-colors"
                        >
                          <Delete className="h-4 w-4" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredDocuments.length === 0 && (
            <div className="text-center py-12">
              <div className="flex flex-col items-center space-y-4">
                <div className="p-4 bg-gray-100 rounded-full">
                  <Description className="h-12 w-12 text-gray-400" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900">No documents found</h3>
                  <p className="text-gray-600 mt-1">
                    {searchTerm || filterStatus !== 'all' 
                      ? 'Try adjusting your search or filter criteria.'
                      : 'Get started by uploading your first document.'
                    }
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredDocuments.map((doc, index) => (
            <div key={doc.id || index} className="card-corporate p-4 hover:shadow-lg transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div className="p-2 bg-gray-100 rounded-lg">
                  <Description className="h-6 w-6 text-gray-600" />
                </div>
                <div className="relative">
                  <button className="p-1 text-gray-400 hover:text-gray-600 transition-colors rounded-full">
                    <MoreVert className="h-4 w-4" />
                  </button>
                </div>
              </div>
              
              <h3 className="font-medium text-sm mb-2 text-gray-900 line-clamp-2">{doc.name}</h3>
              
              <div className="flex items-center space-x-2 mb-2">
                {getStatusIcon(doc.status)}
                <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusBadge(doc.status)}`}>
                  {doc.status || 'pending'}
                </span>
              </div>

              {doc.tags && doc.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {doc.tags.map((tag) => (
                    <span key={`${doc.name}-grid-${tag}`} className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="text-xs text-gray-500 space-y-1">
                <div>Size: {formatFileSize(doc.size)}</div>
                <div>Chunks: {chunksMap[doc.name] ?? 'N/A'}</div>
                <div className="flex items-center space-x-1">
                  <CalendarToday className="h-3 w-3" />
                  <span>{formatDate(doc.created_at || doc.uploaded_at)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center mt-3">
                <button
                  onClick={() => handlePreviewDocument(doc)}
                  className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-800"
                >
                  <Visibility className="h-4 w-4" />
                  <span>View</span>
                </button>
                <button
                  onClick={() => handleDownloadDocument(doc)}
                  className="flex items-center space-x-1 text-sm text-gray-600 hover:text-gray-800"
                >
                  <Download className="h-4 w-4" />
                  <span>Download</span>
                </button>
                <input
                  type="checkbox"
                  className="h-4 w-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                  checked={selectedDocuments.includes(doc.id || doc.name)}
                  onChange={() => handleSelectDoc(doc.id || doc.name)}
                />
              </div>
            </div>
          ))}

          {filteredDocuments.length === 0 && (
            <div className="col-span-full text-center py-12">
              <div className="flex flex-col items-center space-y-4">
                <div className="p-4 bg-gray-100 rounded-full">
                  <Description className="h-12 w-12 text-gray-400" />
                </div>
                <div>
                  <h3 className="text-lg font-medium text-gray-900">No documents found</h3>
                  <p className="text-gray-600 mt-1">
                    {searchTerm || filterStatus !== 'all' 
                      ? 'Try adjusting your search or filter criteria.'
                      : 'Get started by uploading your first document.'
                    }
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {filteredDocuments.length > 12 && (
        <div className="flex justify-center">
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button 
              onClick={handlePreviousPage}
              disabled={currentPage === 1}
              className={`px-3 py-2 text-sm transition-colors ${
                currentPage === 1 
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              « Previous
            </button>
            <button className="px-3 py-2 text-sm bg-blue-600 text-white border-l border-gray-300">
              {currentPage}
            </button>
            <button 
              onClick={handleNextPage}
              disabled={currentPage === totalPages}
              className={`px-3 py-2 text-sm border-l border-gray-300 transition-colors ${
                currentPage === totalPages 
                  ? 'bg-gray-100 text-gray-400 cursor-not-allowed' 
                  : 'bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              Next »
            </button>
          </div>
        </div>
      )}

      {/* Note Editor Modal */}
      {noteEditor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Edit Note</h3>
              <button 
                onClick={() => setNoteEditor(null)}
                className="p-1 rounded-full hover:bg-gray-100 transition-colors"
              >
                <Close className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            
            {noteEditor.error && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md flex items-start space-x-2">
                <Warning className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <span>{noteEditor.error}</span>
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  value={noteEditor.titleInput || ''}
                  onChange={(e) => setNoteEditor({...noteEditor, titleInput: e.target.value})}
                  placeholder="Note title (optional)"
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
                <input
                  type="text"
                  value={noteEditor.tagsInput || ''}
                  onChange={(e) => setNoteEditor({...noteEditor, tagsInput: e.target.value})}
                  placeholder="Tags (comma separated)"
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">Separate tags with commas: tag1, tag2, tag3</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Content</label>
                <textarea
                  value={noteEditor.contentInput || noteEditor.content || ''}
                  onChange={(e) => setNoteEditor({...noteEditor, contentInput: e.target.value})}
                  placeholder="Note content"
                  rows={10}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                />
              </div>
              
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  onClick={() => setNoteEditor(null)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveNoteEditor}
                  disabled={noteEditor.saving}
                  className={`px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors ${
                    noteEditor.saving ? 'opacity-70 cursor-not-allowed' : ''
                  }`}
                >
                  {noteEditor.saving ? (
                    <span className="flex items-center space-x-2">
                      <Refresh className="h-4 w-4 animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {documentEditor && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Replace Document</h3>
              <button 
                onClick={() => setDocumentEditor(null)}
                className="p-1 rounded-full hover:bg-gray-100 transition-colors"
              >
                <Close className="h-5 w-5 text-gray-500" />
              </button>
            </div>
            
            {documentEditor.error && (
              <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-md flex items-start space-x-2">
                <Warning className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <span>{documentEditor.error}</span>
              </div>
            )}
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Current Document</label>
                <div className="p-3 bg-gray-50 rounded-md text-sm">{documentEditor.filename}</div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">New Document File</label>
                <input
                  type="file"
                  onChange={(e) => setDocumentEditor({...documentEditor, file: e.target.files[0] || null})}
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">Select the new file to replace the current document</p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                <input
                  type="text"
                  value={documentEditor.titleInput || ''}
                  onChange={(e) => setDocumentEditor({...documentEditor, titleInput: e.target.value})}
                  placeholder="Document title (optional)"
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tags</label>
                <input
                  type="text"
                  value={documentEditor.tagsInput || ''}
                  onChange={(e) => setDocumentEditor({...documentEditor, tagsInput: e.target.value})}
                  placeholder="Tags (comma separated)"
                  className="w-full p-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="mt-1 text-xs text-gray-500">Separate tags with commas: tag1, tag2, tag3</p>
              </div>
              
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  onClick={() => setDocumentEditor(null)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveDocEditor}
                  disabled={documentEditor.uploading}
                  className={`px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors ${
                    documentEditor.uploading ? 'opacity-70 cursor-not-allowed' : ''
                  }`}
                >
                  {documentEditor.uploading ? (
                    <span className="flex items-center space-x-2">
                      <Refresh className="h-4 w-4 animate-spin" />
                      <span>Uploading...</span>
                    </span>
                  ) : (
                    'Replace Document'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadIngest;
