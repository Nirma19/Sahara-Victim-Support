import { apiFetch } from '../api.js';
import React, { useState, useRef, useEffect } from 'react';
import { Send, Mic, MicOff, Image, Paperclip, AlertTriangle, BookOpen, Sparkles, Loader2, Info } from 'lucide-react';

const createMessageId = () => {
  if (globalThis.crypto?.randomUUID) {
    return globalThis.crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export default function ChatScreen({ sessionId }) {
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      sender: 'ai',
      text: 'Hello. I am Sahara AI Assistant. I can help answer legal questions regarding cybercrime, harassment, domestic violence, FIR filing, and evidence preservation. How can I assist you today?',
      sources: [],
      type: 'answer'
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [audioSaveBlob, setAudioSaveBlob] = useState(null); // held only for the optional "save" action
  const [urgentAlert, setUrgentAlert] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [recoveryProgress, setRecoveryProgress] = useState(0);

  const mediaRecorderRef = useRef(null);
  const timerRef = useRef(null);
  const streamRef = useRef(null);
  const mountedRef = useRef(false);
  const isPausedRef = useRef(isPaused);
  const chatStatusVersionRef = useRef(0);
  const recordingRequestRef = useRef(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const imagePreviewUrlsRef = useRef(new Set());

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    const requestVersion = chatStatusVersionRef.current;
    apiFetch(`/api/chat-status?session_id=${encodeURIComponent(sessionId)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!cancelled && requestVersion === chatStatusVersionRef.current && data) {
          setIsPaused(Boolean(data.paused));
          setRecoveryProgress(data.recovery_progress || 0);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [sessionId]);

  // Own microphone resources for the lifetime of this screen.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearInterval(timerRef.current);
      timerRef.current = null;

      const recorder = mediaRecorderRef.current;
      if (recorder) {
        recorder.onstop = null;
        recorder.onerror = null;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch (_) {}
        }
      }
      mediaRecorderRef.current = null;

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;

      imagePreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      imagePreviewUrlsRef.current.clear();
    };
  }, []);

  // A pause that arrives while permission is pending or recording is active
  // must prevent the recording from being sent.
  useEffect(() => {
    isPausedRef.current = isPaused;
    if (!isPaused) return;

    clearInterval(timerRef.current);
    timerRef.current = null;

    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch (_) {}
    } else {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (mountedRef.current) setIsRecording(false);
  }, [isPaused]);

  // Handle Image Selection
  const handleImageChange = (e) => {
    if (isPaused) return;
    const file = e.target.files[0];
    if (file) {
      const previewUrl = URL.createObjectURL(file);
      imagePreviewUrlsRef.current.add(previewUrl);
      setImageFile(file);
      setImagePreview(previewUrl);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // ── Opt-in save helper ──────────────────────────────────────────────────────
  // Creates a temporary Object URL, clicks an invisible anchor, then revokes it.
  // Never called automatically — only on explicit button click.
  const saveFileToDisk = (blobOrFile, suggestedName) => {
    const url = URL.createObjectURL(blobOrFile);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Revoke after a short delay so the browser has time to start the download
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  // Handle Audio Recording
  const startRecording = async () => {
    if (isPaused || isPausedRef.current || recordingRequestRef.current) return;

    recordingRequestRef.current = true;
    let stream = null;
    let recorder = null;

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Permission may have been granted after this screen unmounted or paused.
      if (!mountedRef.current || isPausedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const chunks = [];
      recorder = new MediaRecorder(stream);
      streamRef.current = stream;
      mediaRecorderRef.current = recorder;

      const releaseRecorder = () => {
        if (mediaRecorderRef.current === recorder) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          mediaRecorderRef.current = null;
          if (mountedRef.current) setIsRecording(false);
        }
        stream.getTracks().forEach((track) => track.stop());
        if (streamRef.current === stream) streamRef.current = null;
      };

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        recorder.onstop = null;
        releaseRecorder();
        if (mountedRef.current && !isPausedRef.current) {
          alert('Audio recording failed. Please try again.');
        }
      };

      recorder.onstop = async () => {
        const audioBlob = new Blob(chunks, { type: 'audio/webm' });
        const shouldSend = mountedRef.current && !isPausedRef.current;

        // Release the microphone before any network request.
        releaseRecorder();

        if (shouldSend) {
          // Hold blob so the user can optionally save it before/after sending.
          setAudioSaveBlob(audioBlob);
          await sendAudioMessage(audioBlob);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordingTime(0);
      timerRef.current = setInterval(() => {
        if (mountedRef.current) {
          setRecordingTime((prev) => prev + 1);
        }
      }, 1000);
    } catch (err) {
      if (recorder) {
        recorder.onstop = null;
        recorder.onerror = null;
        if (mediaRecorderRef.current === recorder) mediaRecorderRef.current = null;
      }
      stream?.getTracks().forEach((track) => track.stop());
      if (streamRef.current === stream) streamRef.current = null;
      if (mountedRef.current && !isPausedRef.current) {
        alert('Microphone access was denied or not supported by browser.');
      }
    } finally {
      recordingRequestRef.current = false;
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
      if (mountedRef.current) setIsRecording(false);
    }
    clearInterval(timerRef.current);
    timerRef.current = null;
  };

  // Send Text or Image Chat
  const handleSend = async (customText = null) => {
    const textToSend = customText || inputMessage;
    if (isPaused && (!textToSend.trim() || imageFile)) return;
    if (!textToSend.trim() && !imageFile) return;

    const userMsgId = createMessageId();
    const newMsg = {
      id: userMsgId,
      sender: 'user',
      text: textToSend,
      image: imagePreview
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputMessage('');
    const currentImage = imageFile;
    removeImage();
    chatStatusVersionRef.current += 1;
    setLoading(true);

    try {
      let resData;
      if (currentImage) {
        // Send to /api/chat-with-image
        const formData = new FormData();
        formData.append('file', currentImage);
        formData.append('message', textToSend);
        formData.append('session_id', sessionId);

        const response = await apiFetch('/api/chat-with-image', {
          method: 'POST',
          body: formData,
        });
        resData = await response.json();
        if (!response.ok) {
          resData = { error: resData.detail || 'Image upload failed.' };
        }
      } else {
        // Build conversation history
        const convHistory = messages
          .map((m) => `${m.sender === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
          .slice(-6)
          .join('\n');

        const response = await apiFetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: textToSend,
            conversation_history: convHistory,
            session_id: sessionId,
          }),
        });
        resData = await response.json();
        if (!response.ok) {
          resData = { error: resData.detail || 'Message could not be sent.' };
        }
      }

      if (resData.type === 'paused') {
        setIsPaused(true);
        setRecoveryProgress(resData.recovery_progress || 0);
      } else if (resData.type === 'recovered') {
        setIsPaused(false);
        setRecoveryProgress(0);
      }

      if (resData.urgent || resData.emergency_banner) {
        setUrgentAlert(resData.emergency_banner || "High-risk crisis detected. Please connect to emergency helplines.");
      }

      const aiMsg = {
        id: createMessageId(),
        sender: 'ai',
        text: resData.reply || resData.error || 'No response received.',
        sources: resData.sources || [],
        detected: resData.detected || null,
        type: resData.type || 'answer'
      };

      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId(),
          sender: 'ai',
          text: 'Error communicating with server. Please check connection and try again.',
          sources: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Send Audio File
  const sendAudioMessage = async (audioBlob) => {
    if (!mountedRef.current || isPausedRef.current) return;
    chatStatusVersionRef.current += 1;
    setLoading(true);
    const audioMsgId = createMessageId();
    setMessages((prev) => [
      ...prev,
      { id: audioMsgId, sender: 'user', text: '🎤 [Voice Audio Message Recorded]' }
    ]);

    try {
      const formData = new FormData();
      formData.append('file', audioBlob, 'recording.webm');
      formData.append('session_id', sessionId);

      const response = await apiFetch('/api/chat-with-audio', {
        method: 'POST',
        body: formData,
      });
      let resData = await response.json();
      if (!mountedRef.current) return;
      if (!response.ok) {
        resData = { error: resData.detail || 'Audio upload failed.' };
      }

      if (resData.type === 'paused') {
        setIsPaused(true);
        setRecoveryProgress(resData.recovery_progress || 0);
      } else if (resData.type === 'recovered') {
        setIsPaused(false);
        setRecoveryProgress(0);
      }

      if (resData.urgent || resData.emergency_banner) {
        setUrgentAlert(resData.emergency_banner || "High-risk crisis detected.");
      }

      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId(),
          sender: 'ai',
          text: resData.reply || resData.error || 'Audio processed.',
          transcript: resData.transcript || null,
          sources: resData.sources || [],
          type: resData.type || 'answer'
        }
      ]);
    } catch (err) {
      if (!mountedRef.current) return;
      setMessages((prev) => [
        ...prev,
        { id: createMessageId(), sender: 'ai', text: 'Failed to transcribe audio recording.' }
      ]);
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  // Helper to format message text into distinct lines with spacing for numbered steps
  const renderFormattedMessage = (text) => {
    if (!text) return null;

    // Convert inline numbered steps (e.g. "Intro text 1. Step one 2. Step two") into newlines
    const normalized = text.replace(/([^\n])\s+(\d+[\.\)]\s+)/g, '$1\n$2');
    const lines = normalized.split('\n');

    return (
      <div style={{ fontSize: '0.94rem', lineHeight: 1.5 }}>
        {lines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={idx} style={{ height: '0.4rem' }} />;
          }

          const isNumberedStep = /^\d+[\.\)]\s/.test(trimmed);

          return (
            <div
              key={idx}
              style={{
                marginTop: isNumberedStep ? '0.45rem' : '0rem',
                marginBottom: isNumberedStep ? '0.45rem' : '0rem',
                paddingLeft: isNumberedStep ? '0.2rem' : '0rem',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word'
              }}
            >
              {line}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 180px)', minHeight: '550px' }}>
      {/* Urgent Warning Banner */}
      {urgentAlert && (
        <div 
          style={{ 
            background: 'linear-gradient(90deg, #e11d48 0%, #9f1239 100%)', 
            color: '#ffffff', 
            padding: '0.85rem 1.25rem', 
            borderRadius: '12px', 
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}
        >
          <AlertTriangle size={24} style={{ flexShrink: 0 }} />
          <div>{urgentAlert}</div>
        </div>
      )}

      {isPaused && (
        <div role="status" style={{
          background: 'rgba(245, 158, 11, 0.12)',
          border: '1px solid rgba(245, 158, 11, 0.4)',
          color: 'var(--text-secondary)',
          padding: '0.8rem 1rem',
          borderRadius: '10px',
          marginBottom: '0.75rem',
          fontSize: '0.88rem',
        }}>
          <strong>Conversation paused.</strong> Send five consecutive genuine text messages to restore access.
          <div style={{ marginTop: '0.35rem' }}>Recovery progress: {recoveryProgress} of 5. Image and audio are disabled during recovery.</div>
        </div>
      )}

      {/* Messages Scroll Container */}
      <div 
        className="glass-card" 
        style={{ 
          flex: 1, 
          padding: '1.25rem', 
          overflowY: 'auto', 
          display: 'flex', 
          flexDirection: 'column', 
          gap: '1rem',
          borderRadius: '16px 16px 0 0',
          borderBottom: 'none'
        }}
      >
        {messages.map((msg) => (
          <div 
            key={msg.id} 
            style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: msg.sender === 'user' ? 'flex-end' : 'flex-start' 
            }}
          >
            <div 
              style={{ 
                maxWidth: '82%', 
                padding: '1rem 1.2rem', 
                borderRadius: msg.sender === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: msg.sender === 'user' ? 'var(--accent-primary)' : 'rgba(255, 255, 255, 0.07)',
                color: '#ffffff',
                border: msg.sender === 'ai' ? '1px solid var(--border-subtle)' : 'none',
                boxShadow: msg.sender === 'user' ? '0 4px 14px rgba(99, 102, 241, 0.3)' : 'none'
              }}
            >
              {/* Image Preview inside user message */}
              {msg.image && (
                <img 
                  src={msg.image} 
                  alt="Attached evidence" 
                  style={{ maxWidth: '100%', maxHeight: '200px', borderRadius: '8px', marginBottom: '0.5rem', display: 'block' }} 
                />
              )}

              {/* Speech Transcript notice */}
              {msg.transcript && (
                <div style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic', marginBottom: '0.5rem' }}>
                  Transcript: "{msg.transcript}"
                </div>
              )}

              {/* Detected Evidence Notice */}
              {msg.detected && (
                <div style={{ fontSize: '0.82rem', background: 'rgba(56, 189, 248, 0.15)', borderLeft: '3px solid #38bdf8', padding: '0.4rem 0.6rem', borderRadius: '4px', marginBottom: '0.5rem', color: '#e0f2fe' }}>
                  📷 <strong>Evidence Analysis:</strong> {msg.detected}
                </div>
              )}

              {renderFormattedMessage(msg.text)}

              {/* Grounded Citation Sources */}
              {msg.sources && msg.sources.length > 0 && (
                <div style={{ marginTop: '0.75rem', paddingTop: '0.6rem', borderTop: '1px solid rgba(255, 255, 255, 0.1)', display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <BookOpen size={14} color="#a5b4fc" />
                  <span style={{ fontSize: '0.75rem', color: '#a5b4fc', fontWeight: '600' }}>Sources:</span>
                  {[...new Set(msg.sources)].map((src, idx) => (
                    <span key={idx} className="badge badge-indigo" style={{ fontSize: '0.7rem' }}>
                      {src}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)', padding: '0.5rem' }}>
            <Loader2 size={18} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
            <span style={{ fontSize: '0.88rem' }}>Sahara AI is processing verified guidance...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Starter Prompts */}
      <div 
        style={{ 
          background: 'var(--bg-secondary)', 
          padding: '0.5rem 1rem', 
          borderLeft: '1px solid var(--border-subtle)',
          borderRight: '1px solid var(--border-subtle)',
          display: 'flex', 
          alignItems: 'center', 
          gap: '0.5rem', 
          overflowX: 'auto',
          whiteSpace: 'nowrap'
        }}
      >
        <Sparkles size={16} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
        {[
          'What are my rights for cyberstalking?',
          'How do I file an online FIR?',
          'What evidence is needed for fraud?'
        ].map((prompt, i) => (
          <button
            key={i}
            onClick={() => handleSend(prompt)}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              color: 'var(--text-secondary)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '9999px',
              padding: '0.25rem 0.75rem',
              fontSize: '0.78rem',
              cursor: 'pointer',
              flexShrink: 0
            }}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Image Preview bar before sending */}
      {imagePreview && (
        <div style={{ background: 'var(--bg-card)', padding: '0.65rem 1rem', borderLeft: '1px solid var(--border-subtle)', borderRight: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <img src={imagePreview} alt="Upload preview" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} />
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Image attached for evidence safety check</span>

          {/* Opt-in save — explicit only, never automatic */}
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => saveFileToDisk(imageFile, imageFile.name || 'attached-image.png')}
              className="chat-save-btn"
              title="Download a local copy of this image"
            >
              ⬇ Save a copy to your device
            </button>
            <span className="chat-save-note">
              Only save a copy if you're the only person with access to this device.
            </span>
            <button onClick={removeImage} style={{ background: 'none', border: 'none', color: '#f43f5e', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>✕ Remove</button>
          </div>
        </div>
      )}

      {/* Audio save offer — shown after recording, cleared on dismiss or next recording */}
      {audioSaveBlob && (
        <div style={{ background: 'var(--bg-card)', padding: '0.65rem 1rem', borderLeft: '1px solid var(--border-subtle)', borderRight: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', flexShrink: 0 }}>🎙 Voice recording sent</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', marginLeft: 'auto' }}>
            <button
              onClick={() => saveFileToDisk(audioSaveBlob, 'voice-recording.webm')}
              className="chat-save-btn"
              title="Download a local copy of this audio recording"
            >
              ⬇ Save a copy to your device
            </button>
            <span className="chat-save-note">
              Only save a copy if you're the only person with access to this device.
            </span>
            <button
              onClick={() => setAudioSaveBlob(null)}
              style={{ background: 'none', border: 'none', color: '#f43f5e', cursor: 'pointer', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
            >✕ Dismiss</button>
          </div>
        </div>
      )}

      {/* Input Bar */}
      <div 
        className="glass-card" 
        style={{ 
          padding: '0.75rem 1rem', 
          borderRadius: '0 0 16px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem',
          background: 'var(--bg-card)'
        }}
      >
        {/* Hidden File Input */}
        <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false" 
          type="file" 
          accept="image/*" 
          ref={fileInputRef} 
          onChange={handleImageChange} 
          style={{ display: 'none' }} 
        />

        <button
          disabled={isPaused}
          onClick={() => fileInputRef.current?.click()}
          style={{ background: 'transparent', border: 'none', color: imageFile ? 'var(--accent-primary)' : 'var(--text-muted)', cursor: 'pointer' }}
          title="Attach image evidence"
        >
          <Paperclip size={20} />
        </button>

        {/* Audio Mic Button */}
        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isPaused}
          style={{
            background: isRecording ? 'var(--accent-sos)' : 'transparent',
            border: 'none',
            color: isRecording ? '#ffffff' : 'var(--text-muted)',
            borderRadius: '50%',
            width: 36,
            height: 36,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer'
          }}
          title={isRecording ? "Stop recording" : "Record voice message"}
        >
          {isRecording ? <MicOff size={18} /> : <Mic size={20} />}
        </button>

        {isRecording && (
          <span style={{ fontSize: '0.82rem', color: '#f43f5e', fontWeight: '600' }}>
            Recording... {recordingTime}s (Tap mic to send)
          </span>
        )}

        {!isRecording && (
          <input data-gramm="false" data-gramm_editor="false" data-enable-grammarly="false"
            type="text"
            placeholder="Type your legal or safety query here..."
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            style={{
              flex: 1,
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '24px',
              padding: '0.65rem 1.1rem',
              color: '#ffffff',
              fontSize: '0.92rem',
              outline: 'none'
            }}
          />
        )}

        <button
          onClick={() => handleSend()}
          disabled={loading || (!inputMessage.trim() && !imageFile) || (isPaused && !!imageFile)}
          className="btn-primary"
          style={{ borderRadius: '24px', padding: '0.65rem 1.1rem' }}
        >
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
