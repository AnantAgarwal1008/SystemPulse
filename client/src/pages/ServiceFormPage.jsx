import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../services/api';

export default function ServiceFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', description: '', url: '', method: 'GET', latencyThreshold: 1000, monitoringInterval: 30, enabled: true });
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    api.get(`/services/${id}`).then(({ data }) => setForm(data.data)).catch((reason) => setError(String(reason)));
  }, [id]);

  function change(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === 'checkbox' ? checked : ['latencyThreshold', 'monitoringInterval'].includes(name) ? Number(value) : value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      const request = id ? api.put(`/services/${id}`, form) : api.post('/services', form);
      await request;
      navigate('/services');
    } catch (reason) { setError(String(reason)); }
  }

  return (
    <div className="page narrow">
      <header className="page-header"><div><p className="eyebrow">Service configuration</p><h1>{id ? 'Edit service' : 'Add service'}</h1></div><Link className="button secondary" to="/services">Cancel</Link></header>
      <form className="card form" onSubmit={submit}>
        {error && <div className="error-state">{error}</div>}
        <label>Service name<input name="name" value={form.name} onChange={change} required minLength="2" maxLength="100" /></label>
        <label>Description<textarea name="description" value={form.description || ''} onChange={change} maxLength="1000" /></label>
        <label>Endpoint URL<input name="url" type="url" value={form.url} onChange={change} required placeholder="http://localhost:5000/demo/healthy" /></label>
        <div className="form-grid">
          <label>HTTP method<select name="method" value={form.method} onChange={change}><option>GET</option></select></label>
          <label>Latency threshold (ms)<input name="latencyThreshold" type="number" min="100" max="30000" value={form.latencyThreshold} onChange={change} /></label>
          <label>Monitoring interval (sec)<input name="monitoringInterval" type="number" min="30" max="3600" value={form.monitoringInterval} onChange={change} /></label>
        </div>
        <label className="checkbox"><input name="enabled" type="checkbox" checked={form.enabled} onChange={change} />Monitoring enabled</label>
        <div className="demo-note"><strong>Demo endpoints</strong><span>Use `/demo/healthy`, `/demo/slow`, or `/demo/failing` on the local SystemPulse API when loopback monitoring is enabled.</span></div>
        <button className="button primary" type="submit">{id ? 'Save changes' : 'Create service'}</button>
      </form>
    </div>
  );
}
