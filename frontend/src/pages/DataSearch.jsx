import React, { useState } from 'react';
import { Search } from 'lucide-react';

const DataSearch = () => {
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(20);
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [meta, setMeta] = useState(null);

  const handleSearch = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const apiKey = localStorage.getItem('apiKey');
      const baseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
      const res = await fetch(`${baseUrl}/api/v1/locations/villages?q=${encodeURIComponent(q)}&limit=${limit}`, {
        headers: { 'x-api-key': apiKey }
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.detail);
      
      setData(result.data);
      setMeta({ count: result.count, time: result.response_time_ms });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="gradient-text">Data Explorer</h1>
      <p style={{ color: 'var(--text-muted)', marginBottom: '32px' }}>Search the national location registry across all states and districts.</p>

      <div className="glass-panel" style={{ marginBottom: '32px' }}>
        <form onSubmit={handleSearch} style={{ display: 'grid', gridTemplateColumns: '3fr 1fr auto', gap: '16px', alignItems: 'flex-end' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Global Search</label>
            <input type="text" placeholder="Search by Village or Sub-District name..." value={q} onChange={e => setQ(e.target.value)} />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '8px' }}>Rows</label>
            <input type="number" min="10" max="100" value={limit} onChange={e => setLimit(e.target.value)} />
          </div>
          <button type="submit" className="btn" disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '46px' }}>
            <Search size={18} /> {loading ? 'Searching...' : 'Execute'}
          </button>
        </form>
      </div>

      {error && <div style={{ color: '#ef4444', marginBottom: '20px' }}>Error: {error}</div>}

      {meta && (
        <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'right', marginBottom: '16px' }}>
          Fetched {meta.count} results in {meta.time}ms
        </div>
      )}

      <div className="glass-panel" style={{ padding: '0', overflowX: 'auto' }}>
        {data.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Code</th>
                <th>Village Name</th>
                <th>Sub-District</th>
                <th>District</th>
                <th>State</th>
              </tr>
            </thead>
            <tbody>
              {data.map(row => (
                <tr key={row.id}>
                  <td style={{ fontFamily: 'monospace', color: 'var(--primary)' }}>{row.code}</td>
                  <td style={{ fontWeight: 500 }}>{row.name}</td>
                  <td>{row.sub_district_name}</td>
                  <td>{row.district_name}</td>
                  <td>{row.state_name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            {meta ? 'No results found. Adjust your search parameters.' : 'Run a query to see results here.'}
          </div>
        )}
      </div>
    </div>
  );
};

export default DataSearch;
