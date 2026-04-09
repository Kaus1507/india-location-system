import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Database, MapPin, Map, Navigation } from 'lucide-react';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const apiKey = localStorage.getItem('apiKey');
        const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
        const res = await fetch(`${baseUrl}/api/v1/stats`, {
          headers: { 'x-api-key': apiKey }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail);
        setStats(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  if (loading) return <div>Loading dashboard telemetry...</div>;
  if (error) return <div style={{color: '#ef4444'}}>Error loading stats: {error}</div>;

  return (
    <div>
      <h1 className="gradient-text">Overview</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>Welcome back. Here's what's happening with your dataset.</p>

      <div className="metric-grid">
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            <Map size={20} /> States Coverage
          </div>
          <div className="metric-value">{stats.states?.toLocaleString() || 0}</div>
        </div>
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            <MapPin size={20} /> Districts
          </div>
          <div className="metric-value">{stats.districts?.toLocaleString() || 0}</div>
        </div>
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            <Navigation size={20} /> Sub Districts
          </div>
          <div className="metric-value">{stats.sub_districts?.toLocaleString() || 0}</div>
        </div>
        <div className="glass-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            <Database size={20} color="var(--primary)" /> Total Villages
          </div>
          <div className="metric-value">{stats.villages?.toLocaleString() || 0}</div>
        </div>
      </div>

      <div className="glass-panel" style={{ marginTop: '32px' }}>
        <h3>Top States by Village Density</h3>
        <div className="chart-container">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.top_states} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <XAxis dataKey="state" angle={-45} textAnchor="end" tick={{fill: 'var(--text-muted)'}} height={80} />
              <YAxis tick={{fill: 'var(--text-muted)'}} />
              <Tooltip cursor={{fill: 'rgba(255,255,255,0.05)'}} contentStyle={{background: 'var(--bg-dark)', border: '1px solid var(--border)', borderRadius: '8px'}} />
              <Bar dataKey="village_count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
