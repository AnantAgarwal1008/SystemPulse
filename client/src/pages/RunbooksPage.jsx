import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { Loading, EmptyState, ErrorState } from '../components/common/UI';

export default function RunbooksPage() {
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRunbooks = useCallback(async () => (await api.get('/runbooks')).data.data, []);
  const load = useCallback(async () => {
    try {
      setRunbooks(await fetchRunbooks());
      setError('');
    } catch (reason) {
      setError(String(reason));
    } finally {
      setLoading(false);
    }
  }, [fetchRunbooks]);
  useEffect(() => {
    let active = true;
    fetchRunbooks()
      .then((data) => {
        if (active) {
          setRunbooks(data);
          setError('');
        }
      })
      .catch((reason) => { if (active) setError(String(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchRunbooks]);

  async function remove(id) {
    if (!window.confirm('Delete this runbook?')) return;
    try { await api.delete(`/runbooks/${id}`); await load(); } catch (reason) { setError(String(reason)); }
  }

  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><ErrorState message={error} /></div>;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Operational procedures</p><h1>Runbooks</h1></div><Link className="button primary" to="/runbooks/new">Add runbook</Link></header>
      <section className="card">
        {runbooks.length ? <div className="runbook-grid">{runbooks.map((runbook) => <article key={runbook._id}><div><p className="eyebrow">{runbook.serviceId?.name || 'Service'}</p><h3>{runbook.title}</h3><span>{runbook.steps?.length || 0} steps</span></div><div className="actions"><Link className="button secondary" to={`/runbooks/${runbook._id}/edit`}>Edit</Link><button className="link danger" onClick={() => remove(runbook._id)}>Delete</button></div></article>)}</div> : <EmptyState title="No runbooks" description="Create troubleshooting instructions for a service." action={<Link className="button primary" to="/runbooks/new">Add runbook</Link>} />}
      </section>
    </div>
  );
}
