import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../services/api';
import { StatusBadge, Loading, ErrorState } from '../components/common/UI';

export default function IncidentDetailsPage() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [runbooks, setRunbooks] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/incidents/${id}`).then(async ({ data }) => {
      setResult(data.data);
      const serviceId = data.data.incident.serviceId?._id;
      if (serviceId) setRunbooks((await api.get('/runbooks', { params: { serviceId } })).data.data);
    }).catch((reason) => setError(String(reason)));
  }, [id]);

  if (error) return <div className="page"><ErrorState message={error} /></div>;
  if (!result) return <div className="page"><Loading /></div>;
  const { incident, history } = result;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Incident details</p><h1>{incident.title}</h1></div><StatusBadge status={incident.status} /></header>
      <section className="detail-grid">
        <article className="card"><span>Affected service</span><Link to={`/services/${incident.serviceId?._id}`}><strong>{incident.serviceId?.name}</strong></Link><span>Severity</span><strong>{incident.severity}</strong></article>
        <article className="card"><span>Started</span><strong>{new Date(incident.startedAt).toLocaleString()}</strong><span>Resolved</span><strong>{incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Ongoing'}</strong></article>
        <article className="card"><span>Duration</span><strong>{incident.duration ? `${Math.round(incident.duration / 1000)}s` : 'Ongoing'}</strong></article>
      </section>
      <section className="card"><div className="card-header"><div><p className="eyebrow">Troubleshooting</p><h2>Relevant runbooks</h2></div></div>{runbooks.length ? <div className="runbook-list">{runbooks.map((runbook) => <Link key={runbook._id} to={`/runbooks/${runbook._id}/edit`}>{runbook.title}</Link>)}</div> : <div className="empty-state"><h3>No runbooks linked</h3><Link className="button secondary" to="/runbooks/new">Create runbook</Link></div>}</section>
      <section className="card"><div className="card-header"><div><p className="eyebrow">Evidence</p><h2>Recent monitoring history</h2></div></div><div className="table-wrap"><table><thead><tr><th>Checked</th><th>Status</th><th>Response</th><th>HTTP</th><th>Error</th></tr></thead><tbody>{history.map((item) => <tr key={item._id}><td>{new Date(item.checkedAt).toLocaleString()}</td><td><StatusBadge status={item.status} /></td><td>{item.responseTime} ms</td><td>{item.httpStatusCode || '-'}</td><td>{item.errorMessage || '-'}</td></tr>)}</tbody></table></div></section>
    </div>
  );
}
