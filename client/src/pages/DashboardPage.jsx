import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../services/api';
import { StatusBadge, Loading, ErrorState } from '../components/common/UI';

function formatDuration(ms) {
  if (!ms) return 'Ongoing';
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h`;
}

export default function DashboardPage() {
  const [overview, setOverview] = useState(null);
  const [history, setHistory] = useState([]);
  const [range, setRange] = useState('24h');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const { data } = await api.get('/monitoring/overview');
      const nextOverview = data.data;
      const serviceId = nextOverview.services.some((service) => service._id === selectedServiceId)
        ? selectedServiceId
        : nextOverview.services[0]?._id || '';
      setOverview(nextOverview);
      setSelectedServiceId(serviceId);
      setError('');

      if (!serviceId) {
        setHistory([]);
        return;
      }
      const historyResponse = await api.get(`/monitoring/${serviceId}/history?range=${range}`);
      setHistory(historyResponse.data.data.map((item) => ({
        time: new Date(item.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        responseTime: item.responseTime
      })));
    } catch (reason) {
      setError(String(reason));
    }
  }, [range, selectedServiceId]);

  useEffect(() => {
    const initialRefresh = window.setTimeout(() => void refresh(), 0);
    const timer = window.setInterval(() => void refresh(), 30000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function manualRefresh() {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }

  if (error) return <div className="page"><ErrorState message={error} /></div>;
  if (!overview) return <div className="page"><Loading /></div>;
  const s = overview.summary;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Operations overview</p><h1>Dashboard</h1></div><button className="button secondary" onClick={manualRefresh} disabled={refreshing}>{refreshing ? 'Refreshing...' : 'Refresh'}</button></header>
      <section className="metric-grid">
        <article><span>Total services</span><strong>{s.totalServices}</strong></article>
        <article><span>Healthy</span><strong className="text-up">{s.healthyServices}</strong></article>
        <article><span>Degraded</span><strong className="text-degraded">{s.degradedServices}</strong></article>
        <article><span>Down</span><strong className="text-down">{s.downServices}</strong></article>
        <article><span>Avg. response</span><strong>{s.averageResponseTime} ms</strong></article>
        <article><span>Uptime</span><strong>{s.uptime}%</strong></article>
      </section>

      <section className="card chart-card">
        <div className="card-header">
          <div><p className="eyebrow">Latency</p><h2>Response-time history</h2></div>
          <div className="actions">
            <select aria-label="Service for response-time history" value={selectedServiceId} onChange={(event) => setSelectedServiceId(event.target.value)} disabled={!overview.services.length}>
              {overview.services.length
                ? overview.services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)
                : <option value="">No services</option>}
            </select>
            <select aria-label="History range" value={range} onChange={(event) => setRange(event.target.value)}>
            <option value="1h">Last hour</option><option value="24h">24 hours</option><option value="7d">7 days</option><option value="30d">30 days</option>
            </select>
          </div>
        </div>
        <div className="chart">
          {history.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="time" /><YAxis /><Tooltip /><Line type="monotone" dataKey="responseTime" stroke="#8b5cf6" strokeWidth={2} dot={false} /></LineChart>
            </ResponsiveContainer>
          ) : <div className="empty-chart">{overview.services.length ? 'No latency samples for this range' : 'Register a service to see response-time history'}</div>}
        </div>
      </section>

      <section className="card">
        <div className="card-header"><div><p className="eyebrow">Infrastructure</p><h2>Service overview</h2></div><Link className="button secondary" to="/services">View all</Link></div>
        <div className="table-wrap"><table><thead><tr><th>Service</th><th>Endpoint</th><th>Status</th><th>Response</th><th>Last checked</th><th>Threshold</th></tr></thead><tbody>
          {overview.services.map((service) => <tr key={service._id}><td><Link to={`/services/${service._id}`}>{service.name}</Link></td><td className="mono">{service.url}</td><td><StatusBadge status={service.currentStatus} /></td><td>{service.latestResponseTime == null ? '-' : `${service.latestResponseTime} ms`}</td><td>{service.lastCheckedAt ? new Date(service.lastCheckedAt).toLocaleString() : 'Never'}</td><td>{service.latencyThreshold} ms</td></tr>)}
        </tbody></table></div>
      </section>

      <section className="card">
        <div className="card-header"><div><p className="eyebrow">Operations</p><h2>Recent incidents</h2></div><Link className="button secondary" to="/incidents">View incidents</Link></div>
        {overview.recentIncidents.length ? <div className="incident-list">{overview.recentIncidents.map((incident) => (
          <Link className="incident-row" key={incident._id} to={`/incidents/${incident._id}`}><div><strong>{incident.title}</strong><span>{incident.serviceId?.name || 'Unknown service'}</span></div><StatusBadge status={incident.status} /><span className={`severity ${incident.severity.toLowerCase()}`}>{incident.severity}</span><span>{formatDuration(incident.duration)}</span></Link>
        ))}</div> : <div className="empty-state"><h3>No incidents</h3><p>Recent service incidents will appear here.</p></div>}
      </section>
    </div>
  );
}
