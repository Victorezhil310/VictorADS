'use client';
import { useState } from 'react';
import { MessageSquare, X, Send, Bot } from 'lucide-react';

export default function CustomerSupportChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am VictorAI, your 24/7 Support Assistant. Ask me about earning with AdMob/bandwidth, withdrawing via Google Pay/PhonePe/PayPal, or subscriptions.'
    }
  ]);
  const [inputMsg, setInputMsg] = useState('');

  const quickQuestions = [
    'How do I start earning?',
    'How to withdraw via GPay / PhonePe / PayPal?',
    'How to redeem gift vouchers?',
    'How to donate or upgrade VIP?'
  ];

  const handleSend = (userText) => {
    const text = userText || inputMsg;
    if (!text.trim()) return;

    const newMessages = [...messages, { sender: 'user', text }];
    setMessages(newMessages);
    if (!userText) setInputMsg('');

    setTimeout(() => {
      let botReply = '';
      const lower = text.toLowerCase();

      if (lower.includes('earn') || lower.includes('bandwidth') || lower.includes('ad')) {
        botReply = 'Sign in at Earning Station (/dashboard). New accounts start at ₹0.00. Watch live Google AdMob & sponsor ads or activate your device network meter (up to 10 GB/day) to earn INR and VictorCoins.';
      } else if (lower.includes('payout') || lower.includes('withdraw') || lower.includes('gpay') || lower.includes('phonepe') || lower.includes('paypal') || lower.includes('upi')) {
        botReply = 'Open Cashier 24/7 (/withdraw). Once your verified balance reaches ₹250, request payouts via Google Pay, PhonePe, PayPal, Paytm/BHIM UPI, Bank IMPS/NEFT, or Amazon Pay.';
      } else if (lower.includes('voucher') || lower.includes('amazon') || lower.includes('flipkart') || lower.includes('redeem')) {
        botReply = 'Visit Redeem Hub (/vouchers) to convert your VictorCoins (10 Coins = ₹1.00) or wallet balance into Amazon Pay, Flipkart, or Google Play gift card requests.';
      } else if (lower.includes('donate') || lower.includes('razorpay') || lower.includes('vip') || lower.includes('sub')) {
        botReply = 'You can upgrade plans under VIP (/subscriptions) or support VictorADS under Donate (/donate) using Google Play Subscriptions, Razorpay (razorpay.me/@victorezhil), Google Pay, PhonePe, PayPal, or UPI QR.';
      } else {
        botReply = 'Explore Earning Station (/dashboard), Cashier 24/7 (/withdraw), Subscriptions (/subscriptions), or Marketplace (/marketplace). Sign in with Google or Email to get started.';
      }

      setMessages((prev) => [...prev, { sender: 'bot', text: botReply }]);
    }, 450);
  };

  return (
    <div style={{ position: 'fixed', bottom: '24px', right: '24px', zIndex: 1000 }}>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #06b6d4 0%, #10b981 100%)',
            border: 'none',
            color: '#ffffff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: '0 4px 25px rgba(16, 185, 129, 0.4)'
          }}
          aria-label="Open 24/7 AI Customer Support Chat"
        >
          <MessageSquare size={26} />
        </button>
      )}

      {isOpen && (
        <div style={{
          width: '360px',
          maxWidth: '90vw',
          height: '480px',
          background: '#0a0f1d',
          border: '1px solid var(--glass-border-glow)',
          borderRadius: '16px',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          <div style={{ background: 'rgba(16, 22, 42, 0.95)', borderBottom: '1px solid var(--glass-border)', padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid var(--emerald-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--emerald-primary)' }}>
                <Bot size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.9rem' }}>VictorAI Support</div>
                <div style={{ fontSize: '0.7rem', color: 'var(--emerald-primary)' }}>24/7 Help Assistant</div>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
              <X size={18} />
            </button>
          </div>

          <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.84rem' }}>
            {messages.map((m, idx) => (
              <div key={idx} style={{ display: 'flex', alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                <div style={{
                  background: m.sender === 'user' ? 'linear-gradient(135deg, #06b6d4 0%, #10b981 100%)' : 'rgba(255,255,255,0.06)',
                  color: m.sender === 'user' ? '#070913' : 'var(--text-main)',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  lineHeight: '1.4',
                  border: m.sender === 'bot' ? '1px solid var(--glass-border)' : 'none'
                }}>
                  {m.text}
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: '8px 12px', display: 'flex', gap: '6px', overflowX: 'auto', borderTop: '1px solid rgba(255,255,255,0.04)' }}>
            {quickQuestions.map((q, i) => (
              <button
                key={i}
                onClick={() => handleSend(q)}
                style={{ padding: '4px 10px', borderRadius: '9999px', background: 'rgba(6, 182, 212, 0.08)', border: '1px solid rgba(6, 182, 212, 0.2)', color: 'var(--cyan-accent)', fontSize: '0.72rem', whiteSpace: 'nowrap', cursor: 'pointer' }}
              >
                {q}
              </button>
            ))}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} style={{ padding: '12px', borderTop: '1px solid var(--glass-border)', display: 'flex', gap: '8px' }}>
            <input type="text" placeholder="Ask a question..." value={inputMsg} onChange={(e) => setInputMsg(e.target.value)} className="form-input" style={{ fontSize: '0.85rem', padding: '8px 12px' }} />
            <button type="submit" className="btn-primary" style={{ padding: '8px 14px' }}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
