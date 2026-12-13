import { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { api } from '../services/api';
import { StatusBadge, Loading, ErrorState } from '../components/common/UI';

export default function ServiceDetailsPage() {
  const { id } = useParams();
  const [service, setService] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  const fetchDetails = useCallback(async () => {
    const [{ data: serviceResult }, { data: historyResult }] = await Promise.all([
      api.get(`/services/${id}`),
      api.get(`/monitoring/${id}/history?range=24h`)
    ]);
    return {
      service: serviceResult.data,
      history: historyResult.data.map((item) => ({
        time: new Date(item.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        responseTime: item.responseTime
      }))
    };
  }, [id]);

  const load = useCallback(async () => {
    try {
      const { service: currentService, history: currentHistory } = await fetchDetails();
      setService(currentService);
      setHistory(currentHistory);
      setError('');
    } catch (reason) { setError(String(reason)); }
  }, [fetchDetails]);
  useEffect(() => {
    let active = true;
    fetchDetails()
      .then(({ service: currentService, history: currentHistory }) => {
        if (active) {
          setService(currentService);
          setHistory(currentHistory);
          setError('');
        }
      })
      .catch((reason) => { if (active) setError(String(reason)); });
    return () => { active = false; };
  }, [fetchDetails]);

  async function check() {
    try { await api.post(`/monitoring/${id}/check`); await load(); } catch (reason) { setError(String(reason)); }
  }

  if (error) return <div className="page"><ErrorState message={error} /></div>;
  if (!service) return <div className="page"><Loading /></div>;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Service details</p><h1>{service.name}</h1></div><div className="actions"><button className="button secondary" onClick={check}>Run check</button><Link className="button primary" to={`/services/${id}/edit`}>Edit service</Link></div></header>
      <section className="detail-grid">
        <article className="card"><span>Current status</span><StatusBadge status={service.currentStatus} /><span>Last checked</span><strong>{service.lastCheckedAt ? new Date(service.lastCheckedAt).toLocaleString() : 'Never'}</strong></article>
        <article className="card"><span>Endpoint</span><strong className="mono">{service.url}</strong><span>Threshold</span><strong>{service.latencyThreshold} ms</strong></article>
        <article className="card"><span>Monitoring interval</span><strong>{service.monitoringInterval}s</strong><span>Consecutive failures</span><strong>{service.consecutiveFailures}</strong></article>
      </section>
      <section className="card chart-card"><div className="card-header"><div><p className="eyebrow">24 hour history</p><h2>Latency trend</h2></div></div><div className="chart">{history.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={history}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="time" /><YAxis /><Tooltip /><Line type="monotone" dataKey="responseTime" stroke="#8b5cf6" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer> : <div className="empty-chart">No checks recorded</div>}</div></section>
    </div>
  );
}
