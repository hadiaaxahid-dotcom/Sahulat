'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, X, Trash2 } from 'lucide-react';

type Message = { role: 'assistant' | 'user'; text: string };

const suggestions = [
  'Help me find a service',
  'How does booking work?',
  'Can you help in Urdu?'
];

export default function ChatAssistant() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', text: 'Assalam-o-alaikum! I’m your Sahulat assistant. Ask me about services, providers, or how bookings work.' }
  ]);
  const messageEnd = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageEnd.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy, open]);

  async function sendMessage(event?: FormEvent<HTMLFormElement>, suggested?: string) {
    event?.preventDefault();
    const text = (suggested || input).trim();
    if (!text || busy) return;
    setInput('');
    setError('');
    setMessages((items) => [...items, { role: 'user', text }]);
    setBusy(true);
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, language: /[\u0600-\u06FF]/.test(text) ? 'Urdu' : 'English or Roman Urdu' })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'The assistant could not respond.');
      setMessages((items) => [...items, { role: 'assistant', text: result.data.message || 'I couldn’t find an answer in the current service information.' }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function clearChat() {
    setError('');
    setMessages([{ role: 'assistant', text: 'Chat cleared. What can I help you with?' }]);
  }

  return (
    <div className="assistant-widget">
      {open ? <section className="assistant-panel" aria-label="Sahulat AI assistant">
        <header className="assistant-header"><span className="assistant-avatar"><Sparkles size={18} /></span><span><b>Sahulat assistant</b><small><i /> Here to help</small></span><button aria-label="Clear conversation" onClick={clearChat}><Trash2 size={16} /></button><button aria-label="Close assistant" onClick={() => setOpen(false)}><X size={18} /></button></header>
        <div className="assistant-messages" aria-live="polite">
          {messages.map((message, index) => <div key={`${message.role}-${index}`} className={`assistant-message ${message.role}`}><span className="assistant-message-icon">{message.role === 'assistant' ? <Bot size={14} /> : 'You'}</span><p>{message.text}</p></div>)}
          {busy ? <div className="assistant-message assistant"><span className="assistant-message-icon"><Bot size={14} /></span><p className="typing-indicator"><i /><i /><i /></p></div> : null}
          {error ? <div className="assistant-error" role="alert">{error}</div> : null}
          <div ref={messageEnd} />
        </div>
        {messages.length < 2 && <div className="assistant-suggestions">{suggestions.map((item) => <button key={item} onClick={() => void sendMessage(undefined, item)}>{item}</button>)}</div>}
        <form className="assistant-input-row" onSubmit={(event) => void sendMessage(event)}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask Sahulat anything…" aria-label="Message Sahulat assistant" /><button type="submit" disabled={busy || !input.trim()} aria-label="Send message"><Send size={17} /></button></form>
        <span className="assistant-disclaimer">Answers use current service and provider listings.</span>
      </section> : null}
      <button className={`assistant-launcher ${open ? 'launcher-open' : ''}`} onClick={() => setOpen(!open)} aria-label={open ? 'Close Sahulat assistant' : 'Open Sahulat assistant'}>{open ? <X size={21} /> : <><Sparkles size={20} /><span>Ask Sahulat</span></>}</button>
    </div>
  );
}
