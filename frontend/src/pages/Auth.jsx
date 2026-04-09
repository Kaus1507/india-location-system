import React, { useState } from 'react';
import { Map, ArrowRight } from 'lucide-react';

const Auth = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [apiKeyDisplay, setApiKeyDisplay] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      
      if (!res.ok) throw new Error(data.detail || 'Authentication failed');

      if (isLogin) {
        // Technically they need API key, but for UI sake, we emulate passing their token/key.
        // We'll prompt them to enter the API Key they got from register.
        // In a real app we'd fetch their key via JWT token.
        setError('Login successful! Please manually provide your API Key from registration for demo purposes.');
      } else {
        setApiKeyDisplay(data.api_key);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleManualKeySubmit = (e) => {
    e.preventDefault();
    const key = new FormData(e.target).get('apikey');
    if (key) onLogin(key);
  };

  if (apiKeyDisplay) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', flexDirection: 'column', gap: '20px' }}>
        <div className="glass-panel" style={{ maxWidth: '500px', textAlign: 'center' }}>
          <h2 className="gradient-text">Registration Successful</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>Save your API Key! It will not be shown again.</p>
          <div style={{ background: 'rgba(0,0,0,0.3)', padding: '16px', borderRadius: '8px', fontSize: '1.2rem', userSelect: 'all', marginBottom: '20px' }}>
            {apiKeyDisplay}
          </div>
          <button className="btn" onClick={() => onLogin(apiKeyDisplay)} style={{ width: '100%' }}>Go to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '20px' }}>
      <div className="glass-panel" style={{ width: '100%', maxWidth: '400px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '32px' }}>
          <Map color="#3b82f6" size={48} style={{ marginBottom: '16px' }} />
          <h2 className="gradient-text">{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.9rem' }}>B2B Portal for India Location API</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <input type="email" placeholder="Work Email" required value={email} onChange={e => setEmail(e.target.value)} />
          <input type="password" placeholder="Password" required value={password} onChange={e => setPassword(e.target.value)} />
          {error && <div style={{ color: '#ef4444', fontSize: '0.85rem' }}>{error}</div>}
          <button className="btn" type="submit" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Sign In' : 'Register')}
          </button>
        </form>

        <div style={{ marginTop: '24px', textAlign: 'center', fontSize: '0.9rem' }}>
          <span style={{ color: 'var(--text-muted)' }}>
            {isLogin ? "Don't have an account? " : "Already have an account? "}
          </span>
          <a href="#" onClick={(e) => { e.preventDefault(); setIsLogin(!isLogin) }} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
            {isLogin ? 'Sign up' : 'Log in'}
          </a>
        </div>

        {/* Demo Quick Entry */}
        <hr style={{ borderColor: 'var(--border)', margin: '32px 0' }} />
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '12px' }}>Already have an API Key? Quick enter:</p>
        <form onSubmit={handleManualKeySubmit} style={{ display: 'flex', gap: '8px' }}>
          <input name="apikey" type="text" placeholder="ak_..." required style={{ flex: 1 }} />
          <button type="submit" className="btn" style={{ padding: '12px' }}><ArrowRight size={16}/></button>
        </form>
      </div>
    </div>
  );
};

export default Auth;
