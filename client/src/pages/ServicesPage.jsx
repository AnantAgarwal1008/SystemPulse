import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api';
import { StatusBadge, Loading, EmptyState, ErrorState } from '../components/common/UI';

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchServices = useCallback(async () => (await api.get('/services')).data.data, []);
  const load = useCallback(async () => {
    try {
      setServices(await fetchServices());
      setError('');
    } catch (reason) { setError(String(reason)); }
    finally { setLoading(false); }
  }, [fetchServices]);
  useEffect(() => {
    let active = true;
    fetchServices()
      .then((data) => {
        if (active) {
          setServices(data);
          setError('');
        }
      })
      .catch((reason) => { if (active) setError(String(reason)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [fetchServices]);

  async function toggle(id) {
    try {
      await api.patch(`/services/${id}/toggle`);
      await load();
    } catch (reason) {
      setError(String(reason));
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this service and all associated monitoring data?')) return;
    try { await api.delete(`/services/${id}`); await load(); } catch (reason) { setError(String(reason)); }
  }

  if (loading) return <div className="page"><Loading /></div>;
  if (error) return <div className="page"><ErrorState message={error} /></div>;

  return (
    <div className="page">
      <header className="page-header"><div><p className="eyebrow">Infrastructure</p><h1>Services</h1></div><Link className="button primary" to="/services/new">Add service</Link></header>
      <section className="card">
        {services.length ? <div className="table-wrap"><table><thead><tr><th>Name</th><th>Endpoint</th><th>Status</th><th>Threshold</th><th>Interval</th><th>Monitoring</th><th /></tr></thead><tbody>
          {services.map((service) => <tr key={service._id}><td><Link to={`/services/${service._id}`}>{service.name}</Link></td><td className="mono">{service.url}</td><td><StatusBadge status={service.currentStatus} /></td><td>{service.latencyThreshold} ms</td><td>{service.monitoringInterval}s</td><td><button className={`toggle ${service.enabled ? 'on' : ''}`} onClick={() => toggle(service._id)}><span /></button></td><td className="actions"><Link to={`/services/${service._id}/edit`}>Edit</Link><button className="link danger" onClick={() => remove(service._id)}>Delete</button></td></tr>)}
        </tbody></table></div> : <EmptyState title="No services registered" description="Register an endpoint to begin monitoring." action={<Link className="button primary" to="/services/new">Add service</Link>} />}
      </section>
    </div>
  );
}
