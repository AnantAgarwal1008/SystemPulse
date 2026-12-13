import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { StatusBadge, Loading, EmptyState, ErrorState } from '../components/common/UI';

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api.get('/incidents', { params: status ? { status } : {} })
      .then(({ data }) => {
        if (active) {
          setIncidents(data.data);
          setError('');
        }
      })
      .catch((reason) => { if (active) setError(String(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [status]);

  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><ErrorState message={error} /></div>;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Response management</p><h1>Incidents</h1></div><select value={status} onChange={(event) => { setLoading(true); setStatus(event.target.value); }}><option value="">All statuses</option><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option></select></header>
      <section className="card">
        {incidents.length ? <div className="incident-list">{incidents.map((incident) => <Link className="incident-row" key={incident._id} to={`/incidents/${incident._id}`}><div><strong>{incident.title}</strong><span>{incident.serviceId?.name || 'Unknown service'}</span></div><StatusBadge status={incident.status} /><span className={`severity ${incident.severity.toLowerCase()}`}>{incident.severity}</span><span>{new Date(incident.startedAt).toLocaleString()}</span></Link>)}</div> : <EmptyState title="No incidents found" description="Incidents are created after three consecutive failed checks." />}
      </section>
    </div>
  );
}
