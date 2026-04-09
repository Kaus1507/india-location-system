import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { Map, LayoutDashboard, Search, Key, LogOut } from 'lucide-react';
import Dashboard from './pages/Dashboard';
import Auth from './pages/Auth';
import DataSearch from './pages/DataSearch';

const AppLayout = ({ children, onLogout }) => {
  const location = useLocation();
  
  return (
    <div className="app-container">
      <aside className="sidebar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '40px' }}>
          <Map color="#3b82f6" size={32} />
          <h2 className="gradient-text" style={{ fontSize: '1.2rem', margin: 0 }}>India API Portal</h2>
        </div>
        
        <nav style={{ flex: 1 }}>
          <Link to="/" className={`nav-link ${location.pathname === '/' ? 'active' : ''}`}>
            <LayoutDashboard size={20} /> Dashboard
          </Link>
          <Link to="/search" className={`nav-link ${location.pathname === '/search' ? 'active' : ''}`}>
            <Search size={20} /> Data Search
          </Link>
          <div className="nav-link" style={{ pointerEvents: 'none', opacity: 0.5 }}>
            <Key size={20} /> API Keys (Pro)
          </div>
        </nav>

        <button onClick={onLogout} className="btn" style={{ background: 'transparent', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
          <LogOut size={16} /> Logout
        </button>
      </aside>

      <main className="main-content">
        {children}
      </main>
    </div>
  );
};

const ProtectedRoute = ({ children, apiKey }) => {
  if (!apiKey) {
    return <Navigate to="/auth" />;
  }
  return <AppLayout onLogout={() => {
    localStorage.removeItem('apiKey');
    window.location.href = '/auth';
  }}>{children}</AppLayout>;
};

function App() {
  const [apiKey, setApiKey] = useState(localStorage.getItem('apiKey'));

  const handleLogin = (key) => {
    localStorage.setItem('apiKey', key);
    setApiKey(key);
  };

  return (
    <Router>
      <Routes>
        <Route path="/auth" element={!apiKey ? <Auth onLogin={handleLogin} /> : <Navigate to="/" />} />
        
        <Route path="/" element={
          <ProtectedRoute apiKey={apiKey}>
            <Dashboard />
          </ProtectedRoute>
        } />
        
        <Route path="/search" element={
          <ProtectedRoute apiKey={apiKey}>
            <DataSearch />
          </ProtectedRoute>
        } />
      </Routes>
    </Router>
  );
}

export default App;
