import SendRoundedIcon from '@mui/icons-material/SendRounded';
import ErrorIcon from '@mui/icons-material/Error';
import BookmarkAddIcon from '@mui/icons-material/BookmarkAdd';
import CircularProgress from '@mui/material/CircularProgress';
import MicIcon from '@mui/icons-material/Mic';
import MicOffIcon from '@mui/icons-material/MicOff';
import AttachFileIcon from '@mui/icons-material/AttachFile';
import DeleteIcon from '@mui/icons-material/Delete';
import UploadIcon from '@mui/icons-material/Upload';
import VolumeUpIcon from '@mui/icons-material/VolumeUp';
import VolumeOffIcon from '@mui/icons-material/VolumeOff';
import CloseIcon from '@mui/icons-material/Close';
import ImageIcon from '@mui/icons-material/Image';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import InfoIcon from '@mui/icons-material/Info';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import React, { useEffect, useState, useRef } from 'react';
import { serviceAPI } from '../lib/services';
import audioProcessingManager from '../lib/whisper';

const voiceConfigurations = [
  { 
    voiceId: 'nova', 
    displayName: 'Voice', 
    characterization: 'Professional' 
  }
];

const MessageWrite = ({ message }) => {
  if (!message) {
    return null;
  }

  const textFormatter = (text) => {
    if (!text) return '';
    
    const lines = text.split('\n');
    const formattedLines = [];
    
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];
      
      if (line.trim() === '') {
        formattedLines.push(<br key={i} />);
        continue;
      }
      
      if (line.startsWith('###')) {
        formattedLines.push(
          <h4 key={i} className="font-semibold text-sm mt-3 mb-1 text-gray-800">
            {line.replace(/^###\s*/, '')}
          </h4>
        );
        continue;
      }
      
      if (line.startsWith('##')) {
        formattedLines.push(
          <h3 key={i} className="font-semibold text-base mt-3 mb-1 text-gray-800">
            {line.replace(/^##\s*/, '')}
          </h3>
        );
        continue;
      }
      
      if (line.startsWith('#')) {
        formattedLines.push(
          <h2 key={i} className="font-bold text-lg mt-3 mb-2 text-gray-900">
            {line.replace(/^#\s*/, '')}
          </h2>
        );
        continue;
      }
      
      if (line.match(/^[\s]*[-*•]\s/)) {
        const indent = line.match(/^(\s*)/)[1].length;
        const content = line.replace(/^[\s]*[-*•]\s/, '');
        formattedLines.push(
          <div key={i} className={`flex items-start mt-1 ${indent > 0 ? 'ml-4' : ''}`}>
            <span className="inline-block w-2 h-2 bg-blue-500 rounded-full mt-2 mr-2 flex-shrink-0"></span>
            <span className="text-sm">{inlineTextFormatter(content)}</span>
          </div>
        );
        continue;
      }
      
      if (line.match(/^[\s]*\d+\.\s/)) {
        const indent = line.match(/^(\s*)/)[1].length;
        const match = line.match(/^[\s]*(\d+)\.\s(.+)/);
        if (match) {
          const [, number, content] = match;
          formattedLines.push(
            <div key={i} className={`flex items-start mt-1 ${indent > 0 ? 'ml-4' : ''}`}>
              <span className="inline-flex items-center justify-center w-5 h-5 bg-blue-100 text-blue-800 text-xs font-medium rounded-full mr-2 flex-shrink-0 mt-0.5">
                {number}
              </span>
              <span className="text-sm">{inlineTextFormatter(content)}</span>
            </div>
          );
          continue;
        }
      }
      
      if (line.startsWith('```')) {
        let codeContent = [];
        i++;
        while (i < lines.length && !lines[i].startsWith('```')) {
          codeContent.push(lines[i]);
          i++;
        }
        formattedLines.push(
          <pre key={i} className="bg-gray-100 rounded p-2 mt-2 mb-2 text-xs font-mono overflow-x-auto">
            <code>{codeContent.join('\n')}</code>
          </pre>
        );
        continue;
      }
      
      if (line.startsWith('>')) {
        const content = line.replace(/^>\s*/, '');
        formattedLines.push(
          <blockquote key={i} className="border-l-4 border-blue-500 pl-3 mt-2 mb-2 text-sm text-gray-700 italic bg-blue-50 py-2 rounded-r">
            {inlineTextFormatter(content)}
          </blockquote>
        );
        continue;
      }
      
      if (line.match(/^(WARNING|CAUTION|ALERT|DANGER|NOTE|IMPORTANT):/i)) {
        const type = line.match(/^(WARNING|CAUTION|ALERT|DANGER|NOTE|IMPORTANT):/i)[1].toUpperCase();
        const content = line.replace(/^(WARNING|CAUTION|ALERT|DANGER|NOTE|IMPORTANT):\s*/i, '');
        let bgColor = 'bg-yellow-50 border-yellow-400 text-yellow-800';
        let icon = ErrorIcon;
        
        if (type === 'DANGER' || type === 'WARNING') {
          bgColor = 'bg-red-50 border-red-400 text-red-800';
        } else if (type === 'NOTE' || type === 'IMPORTANT') {
          bgColor = 'bg-blue-50 border-blue-400 text-blue-800';
          icon = InfoIcon;
        }
        
        const Icon = icon;
        
        formattedLines.push(
          <div key={i} className={`border-l-4 pl-3 pr-3 py-2 mt-2 mb-2 rounded-r ${bgColor}`}>
            <div className="flex items-start space-x-2">
              <Icon className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-sm">{type}:</span>
                <span className="text-sm ml-1">{inlineTextFormatter(content)}</span>
              </div>
            </div>
          </div>
        );
        continue;
      }
      
      if (line.match(/^Step\s+\d+:/i)) {
        const match = line.match(/^Step\s+(\d+):\s*(.+)/i);
        if (match) {
          const [, stepNumber, content] = match;
          formattedLines.push(
            <div key={i} className="flex items-start mt-2 mb-2 p-2 bg-green-50 border-l-4 border-green-500 rounded-r">
              <span className="inline-flex items-center justify-center w-6 h-6 bg-green-600 text-white text-xs font-bold rounded-full mr-3 flex-shrink-0">
                {stepNumber}
              </span>
              <span className="text-sm font-medium text-green-800">{inlineTextFormatter(content)}</span>
            </div>
          );
          continue;
        }
      }
      
      formattedLines.push(
        <p key={i} className="text-sm leading-relaxed mb-2">
          {inlineTextFormatter(line)}
        </p>
      );
    }
    
    return formattedLines;
  };
  
  const inlineTextFormatter = (text) => {
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    text = text.replace(/`(.*?)`/g, '<code class="bg-gray-200 px-1 py-0.5 rounded text-xs font-mono">$1</code>');
    text = text.replace(
      /(https?:\/\/[^\s]+)/g,
      '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-blue-600 hover:text-blue-800 underline">$1</a>'
    );
    
    return <span dangerouslySetInnerHTML={{ __html: text }} />;
  };
  
  const ShowConfidences = (confidence) => {
    if (!confidence) return null;
    
    const percentage = Math.round(confidence * 100);
    let color = 'text-gray-500';
    let icon = InfoIcon;
    
    if (percentage >= 90) {
      color = 'text-green-600';
      icon = CheckCircleIcon;
    } else if (percentage >= 70) {
      color = 'text-blue-600';
      icon = InfoIcon;
    } else {
      color = 'text-orange-600';
      icon = ErrorIcon;
    }
    
    const Icon = icon;
    
    return (
      <div className={`flex items-center space-x-1 ${color}`}>
        <Icon className="h-3 w-3" />
        <span className="text-xs font-medium">{percentage}% confidence</span>
      </div>
    );
  };
  
  const sourceRenderer = (sources) => {
    if (!sources || sources.length === 0) return null;
    
    return (
      <div className="mt-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
        <div className="flex items-center space-x-1 mb-2">
          <span className="text-sm font-semibold text-blue-800">Referenced Sources</span>
        </div>
        <div className="space-y-2">
          {sources.map((source, index) => (
            <div key={index} className="flex items-start space-x-3">
              <span className="inline-flex items-center justify-center w-5 h-5 bg-blue-600 text-white text-xs font-bold rounded-full flex-shrink-0 mt-0.5">
                {index + 1}
              </span>
              <div className="flex-1">
                <span className="text-sm text-gray-800 leading-relaxed block">{source}</span>
                {source.includes('.pdf') || source.includes('.docx') || source.includes('.txt') || source.includes('.md') ? (
                  <div className="flex items-center space-x-1 mt-1">
                    <OpenInNewIcon className="h-3 w-3 text-blue-500" />
                    <span className="text-xs text-blue-600 font-medium">
                      Document Reference
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const {
    text = '',
    sources,
    confidence,
    intent,
    usage,
    timestamp,
    uploadDetected,
    uploadGuidance
  } = message;

  const uploadGuidanceRenderer = (uploadGuidance) => {
    if (!uploadGuidance) return null;
    
    return (
      <div className="mt-3 p-4 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg border border-green-200">
        <div className="flex items-center space-x-2 mb-3">
          <UploadIcon className="h-5 w-5 text-green-600" />
          <span className="text-sm font-semibold text-green-800">Ready to Upload Your Knowledge!</span>
        </div>
        
        <div className="space-y-3">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
              1
            </div>
            <div>
              <p className="text-sm text-gray-700 font-medium">Go to the Upload Area</p>
              <p className="text-xs text-gray-600">Click on the "Upload Documents" section in your dashboard</p>
            </div>
          </div>
          
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
              2
            </div>
            <div>
              <p className="text-sm text-gray-700 font-medium">Choose Your Document</p>
              <p className="text-xs text-gray-600">
                Supported formats: {uploadGuidance.supported_formats?.join(', ') || 'PDF, DOCX, TXT, MD'}
              </p>
            </div>
          </div>
          
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 w-6 h-6 bg-green-600 text-white text-xs font-bold rounded-full flex items-center justify-center">
              3
            </div>
            <div>
              <p className="text-sm text-gray-700 font-medium">Upload & Ask Questions</p>
              <p className="text-xs text-gray-600">Once processed, you can ask questions about your new knowledge</p>
            </div>
          </div>
        </div>
        
        <div className="mt-3 pt-3 border-t border-green-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ArrowUpwardIcon className="h-4 w-4 text-green-600" />
              <span className="text-xs text-green-700 font-medium">
                {uploadGuidance.upload_area_message || "Ready to receive your document!"}
              </span>
            </div>
            <button 
              onClick={() => {
                const uploadArea = document.querySelector('[data-upload-area]');
                if (uploadArea) {
                  uploadArea.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  uploadArea.classList.add('ring-2', 'ring-green-500', 'ring-opacity-50');
                  setTimeout(() => {
                    uploadArea.classList.remove('ring-2', 'ring-green-500', 'ring-opacity-50');
                  }, 3000);
                }
              }}
              className="text-xs bg-green-600 text-white px-3 py-1 rounded-full hover:bg-green-700 transition-colors"
            >
              Go to Upload Area
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="formatted-message">
        {textFormatter(text)}
      </div>
      
      {uploadDetected && uploadGuidanceRenderer(uploadGuidance)}
      
      {sourceRenderer(sources)}
      
      <div className="flex items-center justify-between mt-3 pt-2 border-t border-gray-200">
        <div className="flex items-center space-x-4">
          {ShowConfidences(confidence)}
          {intent && (
            <div className="flex items-center space-x-1">
              <InfoIcon className="h-3 w-3 text-gray-400" />
              <span className="text-xs text-gray-500">
                {intent.type || 'query'}
              </span>
            </div>
          )}
          {usage && usage.total_tokens && (
            <span className="text-xs text-gray-400">
              {usage.total_tokens} tokens
            </span>
          )}
        </div>
        <span className="text-xs text-gray-500 font-medium">
          {timestamp}
        </span>
      </div>
    </div>
  );
};


const QueryInput = ({
  isVoiceMode,
  setIsVoiceMode,
  messages,
  inputMessage,
  setInputMessage,
  handleSendMessage,
  isLoading,
  clearMessages,
  pushMessage,
  className = ''
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState(null);
  const [voiceSupport, setVoiceSupport] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState(false);
  const [currentAudio, setCurrentAudio] = useState(null);
  const [selectedVoiceProfile, setSelectedVoiceProfile] = useState(voiceConfigurations[0].voiceId);
  const [speechVelocity, setSpeechVelocity] = useState(0.9);
  const [availableVoiceProfiles, setAvailableVoiceProfiles] = useState(voiceConfigurations);
  const [isUsingNativeBrowserVoices, setIsUsingNativeBrowserVoices] = useState(false);
  
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [isUploadAreaVisible, setIsUploadAreaVisible] = useState(false);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [noteError, setNoteError] = useState(null);
  const [isImageUploading, setIsImageUploading] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [imageAttachments, setImageAttachments] = useState([]);
  const documentInputRef = useRef(null);
  const imageInputRef = useRef(null);

  useEffect(() => {
    const support = audioProcessingManager.validateVoiceFeatureCompatibility();
    setVoiceSupport(support);
    
    if (!support.recording && isVoiceMode) {
      setVoiceError('Voice recording is not supported in this browser');
    }
  }, [isVoiceMode]);

  useEffect(() => {
    let isMounted = true;
    
    return () => {
      isMounted = false;
    };
  }, []);

  const fileSelectHandler = (event) => {
    const files = Array.from(event.target.files);
    setSelectedFiles(prev => [...prev, ...files]);
    setIsUploadAreaVisible(true);
  };

  const dropHandler = (event) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    setSelectedFiles(prev => [...prev, ...files]);
    setIsUploadAreaVisible(true);
  };

  const dragOverHandler = (event) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const dragLeaveHandler = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const contextFromMessages = () => {
    try {
      const tail = messages.slice(-3).map(m => `${m.sender}: ${m.text}`).join('\n');
      return tail || '';
    } catch {
      return '';
    }
  };

  const imageBlobHandler = async (blob, filenameHint = 'screenshot.png') => {
    setImageError(null);
    const file = new File([blob], filenameHint, { type: blob.type || 'image/png' });
    setImageAttachments(prev => [...prev, file]);
  };

  const imageSelectHandler = async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setImageAttachments(prev => [...prev, file]);
    event.target.value = '';
  };

  const fileRemover = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    if (selectedFiles.length <= 1) {
      setIsUploadAreaVisible(false);
    }
  };

  const noteSaver = async () => {
    if (isLoading || isRecording || isTranscribing || isSavingNote) return;
    const trimmed = inputMessage.trim();
    if (!trimmed) return;
    try {
      setIsSavingNote(true);
      setNoteError(null);
      const firstLine = trimmed.split(/\n|\.|\!/)[0].slice(0, 80).trim();
      const title = firstLine || 'Quick Note';
      await serviceAPI.uploadTextSnippet({ title, content: trimmed });
      if (typeof pushMessage === 'function') {
        const ts = new Date().toLocaleTimeString();
        pushMessage({ id: Date.now(), text: `Saved note: ${title}. Ask me about anything related to it.`, sender: 'ai', timestamp: ts });
      }
      setInputMessage('');
    } catch (e) {
      setNoteError(e?.response?.data?.detail || e.message || 'Failed to save note');
    } finally {
      setIsSavingNote(false);
    }
  };

  const fileUploader = async () => {
    for (const file of selectedFiles) {
      const fileId = Date.now() + Math.random();
      setUploadProgress(prev => ({ ...prev, [fileId]: { file, progress: 0, status: 'uploading' } }));
      
      try {
        const response = await serviceAPI.DocUpload(file);
        setUploadProgress(prev => ({ ...prev, [fileId]: { file, progress: 100, status: 'completed' } }));
        
        if (typeof pushMessage === 'function') {
          const ts = new Date().toLocaleTimeString();
          pushMessage({ id: Date.now(), text: `Uploaded document: ${file.name}`, sender: 'user', timestamp: ts });
          pushMessage({ id: Date.now() + 1, text: `Processing complete for ${file.name}. Ask me about it anytime.`, sender: 'ai', timestamp: ts });
        }
        
      } catch (error) {
        setUploadProgress(prev => ({ ...prev, [fileId]: { file, progress: 0, status: 'error' } }));
      }
    }
    
    setTimeout(() => {
      setSelectedFiles([]);
      setUploadProgress({});
      setIsUploadAreaVisible(false);
    }, 2000);
  };

  useEffect(() => {
    let isMounted = true;

    const voiceProfileLoader = async () => {
      try {
        const browserVoiceOptions = await audioProcessingManager.compileBrowserVoicePresetOptions(voiceConfigurations);
        const usableBrowserVoices = browserVoiceOptions.filter(option => option.voiceName);

        if (isMounted && usableBrowserVoices.length) {
          setAvailableVoiceProfiles(browserVoiceOptions);
          setIsUsingNativeBrowserVoices(true);
          setSelectedVoiceProfile(prev => (
            browserVoiceOptions.some(voice => voice.voiceId === prev)
              ? prev
              : browserVoiceOptions[0].voiceId
          ));
          return;
        }
      } catch (browserError) {
      }

      try {
        const response = await serviceAPI.WhisperVoiceGet();
        const voices = response?.voices || [];

        if (!isMounted || !voices.length) {
          return;
        }

        setAvailableVoiceProfiles(voices);
        setIsUsingNativeBrowserVoices(false);
        setSelectedVoiceProfile(prev => (
          voices.some(voice => voice.voiceId === prev)
            ? prev
            : voices[0].voiceId
        ));
      } catch (error) {
        if (isMounted) {
          setVoiceError('Unable to load enhanced voice presets; using default voice.');
          setAvailableVoiceProfiles(voiceConfigurations);
          setSelectedVoiceProfile(prev => prev || voiceConfigurations[0].voiceId);
          setIsUsingNativeBrowserVoices(false);
        }
      }
    };

    voiceProfileLoader();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isVoiceEnabled || messages.length === 0) return;
    
    const latestMessage = messages[messages.length - 1];
    if (latestMessage && 
        (latestMessage.sender === 'ai' || latestMessage.sender === 'assistant') && 
        !latestMessage.isError &&
        latestMessage.text) {
      setTimeout(() => {
        responseSynthesizer(latestMessage.text);
      }, 300);
    }
  }, [messages, isVoiceEnabled]);

  const voiceModeToggleHandler = async () => {
    if (!isVoiceMode) {
      try {
        const support = audioProcessingManager.validateVoiceFeatureCompatibility();
        if (!support.recording) {
          throw new Error('Voice recording is not supported in this browser. Please try using Chrome, Firefox, or Edge.');
        }
        
        await audioProcessingManager.requestAudioCapturePermissions();
        setVoiceError(null);
        setIsVoiceMode(true);
      } catch (error) {
        setVoiceError(error.message);
        setIsVoiceMode(false);
      }
    } else {
      if (isRecording) {
        try {
          await audioProcessingManager.terminateAudioCapture();
        } catch (error) {
        }
      }
      audioProcessingManager.terminateAllSpeechPlayback();
      setIsVoiceMode(false);
      voiceStateResetter();
    }
  };

  const recordingStarter = async () => {
    try {
      setVoiceError(null);
      setIsRecording(true);
      
      const support = audioProcessingManager.validateVoiceFeatureCompatibility();
      if (!support.recording) {
        throw new Error('Voice recording is not supported in this browser. Please try using Chrome, Firefox, or Edge.');
      }
      
      await audioProcessingManager.initiateAudioCapture();
    } catch (error) {
      let errorMessage = error.message;
      
      if (error.name === 'NotAllowedError') {
        errorMessage = 'Microphone access denied. Please allow microphone permissions and try again.';
      } else if (error.name === 'NotFoundError') {
        errorMessage = 'No microphone found. Please connect a microphone and try again.';
      } else if (error.message.includes('mimeType')) {
        errorMessage = 'Audio recording format not supported in this browser. Please try using Chrome, Firefox, or Edge.';
      }
      
      setVoiceError(errorMessage);
      setIsRecording(false);
    }
  };

  const recordingStopper = async () => {
    try {
      setIsRecording(false);
      setIsTranscribing(true);
      
      const audioBlob = await audioProcessingManager.terminateAudioCapture();
      const transcriptionResult = await audioProcessingManager.convertAudioToTextTranscription(audioBlob);
      
      if (transcriptionResult.transcription) {
        setInputMessage(transcriptionResult.transcription);
      } else if (transcriptionResult.error) {
        setVoiceError(transcriptionResult.error);
      } else {
        setVoiceError('No speech detected. Please try again.');
      }
    } catch (error) {
      setVoiceError(`Transcription failed: ${error.message}`);
    } finally {
      setIsTranscribing(false);
    }
  };

  const voiceStateResetter = () => {
    setIsRecording(false);
    setIsTranscribing(false);
    setVoiceError(null);
  };

  const keyPressHandler = (e) => {
    if (e.key === 'Enter' && !isLoading && !isRecording && !isTranscribing) {
      sendWithVoiceHandler();
    }
  };

  const responseSynthesizer = async (text) => {
    if (!isVoiceEnabled || !text) return;
    
    let startedBackendPlayback = false;

    try {
      setVoiceError(null);

      if (isUsingNativeBrowserVoices) {
        setIsSpeaking(true);
        try {
          const played = await audioProcessingManager.executeNativeBrowserVoiceSynthesis(text, selectedVoiceProfile, speechVelocity);
          setIsSpeaking(false);
          if (played) {
            setCurrentAudio(null);
            return;
          }
        } catch (browserError) {
          setIsSpeaking(false);
        }
      }

      if (currentAudio) {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      }

      const audioBlob = await serviceAPI.WhisperSpeech(text, selectedVoiceProfile, speechVelocity);
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);

      setIsSpeaking(true);
      startedBackendPlayback = true;
      setCurrentAudio(audio);

      audio.onended = () => {
        setIsSpeaking(false);
        URL.revokeObjectURL(audioUrl);
        setCurrentAudio(null);
      };

      audio.onerror = (error) => {
        setIsSpeaking(false);
        setVoiceError('Audio playback failed');
        setCurrentAudio(null);
      };

      await audio.play();
    } catch (error) {
      error('Speech synthesis failed:', error);
      setIsSpeaking(false);
      setVoiceError('Speech synthesis failed: ' + error.message);
      setCurrentAudio(null);
    }
    finally {
      if (!startedBackendPlayback) {
        setIsSpeaking(false);
      }
    }
  };

  const speechStopper = () => {
    audioProcessingManager.terminateAllSpeechPlayback();
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
      setCurrentAudio(null);
    }
    setIsSpeaking(false);
  };

  const sendWithVoiceHandler = async () => {
    if (imageAttachments.length > 0) {
      try {
        setIsImageUploading(true);
        const context = contextFromMessages();
        for (const img of imageAttachments) {
          try {
            await serviceAPI.analyzeImage(img, { context, autoIngestIfIrrelevant: true });
          } catch (e) {
            console.warn('Image analyze failed:', e);
            setImageError(e?.response?.data?.detail || e.message || 'Failed to analyze an image');
          }
        }
      } finally {
        setIsImageUploading(false);
        setImageAttachments([]);
      }
    }

    await handleSendMessage();
  };

  const conversationClearer = () => {
    if (currentAudio) {
      speechStopper();
    }
    if (clearMessages) {
      clearMessages();
    }
  };

  const micButtonClickHandler = () => {
    if (isRecording) {
      recordingStopper();
    } else {
      recordingStarter();
    }
  };

  return (
    <div className={`flex flex-col h-full space-y-6 ${className}`}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Knowledge Assistant</h1>
          <p className="text-gray-500 mt-1">Ask questions and explore your knowledge.</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={voiceModeToggleHandler}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-full transition-colors shadow-sm border ${
              isVoiceMode
                ? 'bg-green-50 text-green-700 hover:bg-green-100 border-green-200'
                : 'bg-white/60 text-gray-700 hover:bg-white/80 border-neutral-200'
            }`}
            aria-label={isVoiceMode ? 'Disable voice mode' : 'Enable voice mode'}
          >
            {isVoiceMode ? <MicOffIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
            <span>{isVoiceMode ? 'Mic Live' : 'Mic'}</span>
          </button>
        </div>
      </div>

      {voiceError && (
        <div className="bg-white/70 backdrop-blur-sm border border-red-200 rounded-lg p-4">
          <div className="flex items-start space-x-2">
            <ErrorIcon className="h-5 w-5 text-red-600 mt-0.5" />
            <div>
              <h4 className="font-medium text-red-800">Voice Error</h4>
              <p className="text-sm text-red-700 mt-1">{voiceError}</p>
            </div>
          </div>
        </div>
      )}

      {isVoiceMode && (
        <div className="flex items-center justify-center space-x-4 p-3 bg-white/60 backdrop-blur-sm border border-white/20 rounded-lg shadow-sm">
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isRecording ? 'bg-red-500 animate-pulse' : 'bg-gray-300'}`}></div>
            <span className="text-sm text-indigo-700">
              {isRecording ? 'Listening…' : isTranscribing ? 'Transcribing…' : 'Mic ready'}
            </span>
          </div>
        </div>
      )}

      <div 
        className={`flex-1 relative bg-white/70 backdrop-blur-md rounded-3xl shadow-2xl border border-white/30 overflow-hidden flex flex-col ${
          isDragging ? 'ring-2 ring-indigo-200 bg-white/80' : ''
        }`}
        onDrop={dropHandler}
        onDragOver={dragOverHandler}
        onDragLeave={dragLeaveHandler}
        role="main"
        aria-label="Chat interface"
      >
        {isDragging && (
          <div className="absolute inset-0 bg-white/70 backdrop-blur-sm rounded-2xl flex items-center justify-center z-10">
            <div className="text-center">
              <UploadIcon className="h-10 w-10 text-gray-700 mx-auto mb-2" />
              <p className="text-gray-800 font-medium">Drop files here to upload</p>
              <p className="text-gray-600 text-sm">Supported: PDF, DOCX, TXT, MD</p>
            </div>
          </div>
        )}
        <div className="flex justify-between items-center p-6 pb-4 border-b border-white/40 bg-white/80 backdrop-blur-sm">
          <div className="flex items-center space-x-4">
            
            {/* Voice Response Toggle */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setIsVoiceEnabled(!isVoiceEnabled)}
                className={`flex items-center space-x-2 px-3 py-1 rounded-full text-sm transition-colors shadow-sm border ${
                  isVoiceEnabled 
                    ? 'bg-white/70 text-gray-800 hover:bg-white/90 border-neutral-200' 
                    : 'bg-white/60 text-gray-700 hover:bg-white/80 border-neutral-200'
                }`}
                title={isVoiceEnabled ? 'Disable read aloud' : 'Enable read aloud'}
                aria-label={isVoiceEnabled ? 'Disable read aloud' : 'Enable read aloud'}
              >
                {isVoiceEnabled ? <VolumeUpIcon className="h-4 w-4" /> : <VolumeOffIcon className="h-4 w-4" />}
                <span>{isVoiceEnabled ? 'Read Aloud On' : 'Read Aloud Off'}</span>
              </button>
              
              {/* Voice Settings */}
              {isVoiceEnabled && (
                <div className="flex items-center space-x-2">
                  <select
                    value={selectedVoiceProfile}
                    onChange={(e) => setSelectedVoiceProfile(e.target.value)}
                    className="text-xs px-2 py-1 border border-neutral-200 rounded-md bg-white/70 text-gray-700 backdrop-blur-sm"
                    title="Select voice"
                    aria-label="Select voice profile"
                  >
                    {availableVoiceProfiles.map(voice => (
                      <option key={voice.voiceId} value={voice.voiceId}>
                        {voice.displayName}
                      </option>
                    ))}
                  </select>
                  <span className="hidden sm:block text-[11px] text-gray-500 max-w-[160px]">
                    {availableVoiceProfiles.find(voice => voice.voiceId === selectedVoiceProfile)?.characterization || 'Voice preset'}
                  </span>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.1"
                    value={speechVelocity}
                    onChange={(e) => setSpeechVelocity(parseFloat(e.target.value))}
                    className="w-16 h-1"
                    title={`Speed: ${speechVelocity}x`}
                    aria-label={`Speech speed: ${speechVelocity}x`}
                  />
                  <span className="text-xs text-gray-500">{speechVelocity}x</span>
                </div>
              )}
              
              {isSpeaking && (
                <button
                  onClick={speechStopper}
                  className="flex items-center space-x-1 px-2 py-1 bg-red-100 text-red-700 rounded-full text-sm hover:bg-red-200 transition-colors"
                  title="Stop speech"
                  aria-label="Stop current speech"
                >
                  <VolumeOffIcon className="h-3 w-3" />
                  <span>Stop</span>
                </button>
              )}
            </div>
          </div>
          
          {/* Clear Conversation Button */}
          <button
            onClick={conversationClearer}
            disabled={isLoading || isRecording || isTranscribing}
            className="flex items-center space-x-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <DeleteIcon className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-4 p-6 pt-4 pr-8">
          {messages.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-3 max-w-md mx-auto">
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`${
                    message.sender === 'user' 
                      ? 'max-w-xs lg:max-w-md' 
                      : 'max-w-md lg:max-w-2xl'
                  } px-4 py-3 rounded-lg ${
                    message.sender === 'user'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : message.isError
                      ? 'bg-red-100 text-red-800 border border-red-200'
                      : 'bg-gray-100 text-gray-800 shadow-sm'
                  }`}
                >
                  {message.sender === 'user' ? (
                    // User message - simple text display
                    <div>
                      <p className="text-sm">{message.text}</p>
                      <p className="text-xs mt-1 text-blue-100">
                        {message.timestamp}
                      </p>
                    </div>
                  ) : (
                    // AI message - with MessageWrite component
                    <div>
                      <MessageWrite message={message} />
                      <p className="text-xs mt-1 text-gray-500">
                        {message.timestamp}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-gray-100 px-4 py-3 rounded-lg flex items-center space-x-2 shadow-sm">
                <CircularProgress size={16} className="text-indigo-600" />
                <span className="text-sm text-gray-700">AI is thinking...</span>
              </div>
            </div>
          )}
          {isTranscribing && (
            <div className="flex justify-end">
              <div className="bg-indigo-100 px-4 py-3 rounded-lg flex items-center space-x-2 shadow-sm">
                <CircularProgress size={16} className="text-indigo-600" />
                <span className="text-sm text-indigo-700">Transcribing audio...</span>
              </div>
            </div>
          )}
          {isSpeaking && (
            <div className="flex justify-start">
              <div className="bg-emerald-100 px-4 py-3 rounded-lg flex items-center space-x-2 shadow-sm">
                <VolumeUpIcon className="h-4 w-4 animate-pulse text-emerald-600" />
                <span className="text-sm text-emerald-700">Reading aloud…</span>
                <button
                  onClick={speechStopper}
                  className="ml-2 text-emerald-600 hover:text-emerald-800"
                  title="Stop speech"
                  aria-label="Stop speech"
                >
                  <VolumeOffIcon className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}
        </div>
        
        {/* File Upload Area */}
        {isUploadAreaVisible && (
          <div className="border-t pt-4 mb-4">
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center space-x-2">
                  <UploadIcon className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-800">Files to Upload</span>
                </div>
                <button
                  onClick={() => setIsUploadAreaVisible(false)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
              
              <div className="space-y-2 mb-3">
                {selectedFiles.map((file, index) => (
                  <div key={index} className="flex items-center justify-between bg-white rounded p-2">
                    <div className="flex items-center space-x-2">
                      <div className="w-8 h-8 bg-blue-100 rounded flex items-center justify-center">
                        <span className="text-xs font-medium text-blue-600">
                          {file.name.split('.').pop()?.toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <span className="text-sm font-medium text-gray-800">{file.name}</span>
                        <div className="text-xs text-gray-500">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => fileRemover(index)}
                      className="text-red-400 hover:text-red-600"
                      aria-label={`Remove ${file.name}`}
                    >
                      <CloseIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              
              <button
                onClick={fileUploader}
                disabled={selectedFiles.length === 0 || Object.keys(uploadProgress).length > 0}
                className="w-full bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                aria-label="Upload selected files"
              >
                {Object.keys(uploadProgress).length > 0 ? (
                  <>
                    <CircularProgress size={16} />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span>Upload {selectedFiles.length} file{selectedFiles.length !== 1 ? 's' : ''}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
        
        <div 
          className={`flex space-x-2 border-t pt-4 border-white/40 ${isDragging ? 'bg-white/60 rounded-2xl' : ''}`}
          onDrop={dropHandler}
          onDragOver={dragOverHandler}
          onDragLeave={dragLeaveHandler}
        >
          <input
            ref={documentInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.txt,.md"
            onChange={fileSelectHandler}
            className="hidden"
            aria-label="Upload documents"
          />
          <input
            ref={imageInputRef}
            type="file"
            accept="image/*"
            onChange={imageSelectHandler}
            className="hidden"
            aria-label="Upload images"
          />
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); documentInputRef.current?.click(); }}
            className="flex items-center justify-center px-3 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            title="Upload documents"
            aria-label="Upload documents"
          >
            <AttachFileIcon className="h-4 w-4 text-gray-600" />
          </button>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); imageInputRef.current?.click(); }}
            className="flex items-center justify-center px-3 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            title="Upload screenshot/image"
            aria-label="Upload images"
          >
            <ImageIcon className="h-4 w-4 text-gray-600" />
          </button>
          {imageAttachments.length > 0 && (
            <div className="flex items-center flex-wrap gap-2 px-2 py-1">
              {imageAttachments.map((file, idx) => (
                <div key={idx} className="flex items-center gap-2 bg-gray-100 text-gray-700 px-2 py-1 rounded">
                  <ImageIcon className="h-3 w-3" />
                  <span className="text-xs max-w-[120px] truncate">{file.name || 'image'}</span>
                  <button
                    className="text-gray-500 hover:text-gray-800"
                    onClick={() => setImageAttachments(prev => prev.filter((_, i) => i !== idx))}
                    title="Remove"
                  >
                    <CloseIcon className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <input
            type="text"
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyPress={keyPressHandler}
            onPaste={(e) => {
              const items = e.clipboardData?.items || [];
              for (let i = 0; i < items.length; i++) {
                const it = items[i];
                if (it.type && it.type.indexOf('image') !== -1) {
                  const blob = it.getAsFile();
                  if (blob) {
                    e.preventDefault();
                    imageBlobHandler(blob, 'pasted.png');
                    break;
                  }
                }
              }
            }}
            placeholder={isVoiceMode ? "Speak or type your question…" : "Ask about your knowledge…"}
            className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent shadow-sm bg-white text-gray-800"
            disabled={isLoading || isRecording || isTranscribing}
            aria-label="Message input"
          />
          {isVoiceMode && (
            <button
              onClick={micButtonClickHandler}
              disabled={isLoading || isTranscribing}
              className={`flex items-center justify-center px-4 py-3 rounded-full transition-colors border-2 shadow-sm ${
                isRecording 
                  ? 'bg-red-600 text-white border-red-600 hover:bg-red-700' 
                  : 'bg-white text-indigo-600 border-indigo-600 hover:bg-indigo-50'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
              aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            >
              {isRecording ? (
                <div className="flex items-center space-x-2">
                  <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                  <MicOffIcon className="h-4 w-4" />
                </div>
              ) : (
                <MicIcon className="h-4 w-4" />
              )}
            </button>
          )}
          {imageError && (
            <div className="flex items-center text-sm text-red-600 px-3 py-2">{imageError}</div>
          )}
          {isImageUploading && (
            <div className="flex items-center space-x-2 px-3 py-2 text-sm text-blue-700">
              <CircularProgress size={16} />
              <span>Analyzing image…</span>
            </div>
          )}
          {noteError && (
            <div className="flex items-center text-sm text-red-600 px-3 py-2">{noteError}</div>
          )}
          <button
            onClick={noteSaver}
            disabled={isSavingNote || isLoading || !inputMessage.trim() || isRecording || isTranscribing}
            className="flex items-center justify-center px-5 py-3 border border-indigo-200 text-white rounded-xl bg-blue-500 hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow"
            title="Save this text to the knowledge base"
            aria-label="Save note to knowledge base"
          >
            {isSavingNote ? (
              <>
                <CircularProgress className="h-4 w-4 mr-2 animate-spin" />
                <span className="text-sm font-medium">Saving…</span>
              </>
            ) : (
              <>
                <BookmarkAddIcon className="h-4 w-4 mr-2 text-white" />
                <span className="text-sm font-medium">Save Note</span>
              </>
            )}
          </button>
          <button
            onClick={sendWithVoiceHandler}
            disabled={isLoading || !inputMessage.trim() || isRecording || isTranscribing}
            className="flex items-center justify-center w-12 h-12 bg-blue-600 text-white rounded-full shadow hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Send message"
            >
            {isLoading ? (
              <CircularProgress size={20} />
            ) : (
              <SendRoundedIcon fontSize="small" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QueryInput;
