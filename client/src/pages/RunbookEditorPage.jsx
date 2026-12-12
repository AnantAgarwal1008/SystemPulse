import { useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { api } from '../services/api';

export default function RunbookEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [services, setServices] = useState([]);
  const [form, setForm] = useState({ serviceId: '', title: '', description: '', steps: [{ order: 1, text: '' }] });
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/services').then(({ data }) => setServices(data.data)).catch((reason) => setError(String(reason)));
    if (id) api.get(`/runbooks/${id}`).then(({ data }) => setForm({ ...data.data, serviceId: data.data.serviceId?._id || data.data.serviceId })).catch((reason) => setError(String(reason)));
  }, [id]);

  function updateStep(index, value) {
    setForm((current) => ({ ...current, steps: current.steps.map((step, i) => i === index ? { ...step, text: value } : step) }));
  }
  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      const request = id ? api.put(`/runbooks/${id}`, form) : api.post('/runbooks', form);
      await request;
      navigate('/runbooks');
    } catch (reason) { setError(String(reason)); }
  }

  return (
    <div className="page narrow">
      <header className="page-header"><div><p className="eyebrow">Troubleshooting</p><h1>{id ? 'Edit runbook' : 'Add runbook'}</h1></div><Link className="button secondary" to="/runbooks">Cancel</Link></header>
      <form className="card form" onSubmit={submit}>
        {error && <div className="error-state">{error}</div>}
        <label>Associated service<select value={form.serviceId} onChange={(event) => setForm({ ...form, serviceId: event.target.value })} required><option value="">Select service</option>{services.map((service) => <option key={service._id} value={service._id}>{service.name}</option>)}</select></label>
        <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required minLength="2" maxLength="150" /></label>
        <label>Description<textarea value={form.description || ''} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength="2000" /></label>
        <fieldset><legend>Ordered steps</legend>{form.steps.map((step, index) => <div className="step-row" key={index}><span>{index + 1}</span><input value={step.text} onChange={(event) => updateStep(index, event.target.value)} required /><button type="button" className="link danger" onClick={() => setForm({ ...form, steps: form.steps.filter((_, i) => i !== index) })}>Remove</button></div>)}</fieldset>
        <button type="button" className="button secondary" onClick={() => setForm({ ...form, steps: [...form.steps, { order: form.steps.length + 1, text: '' }] })}>Add step</button>
        <button className="button primary" type="submit">{id ? 'Save changes' : 'Create runbook'}</button>
      </form>
    </div>
  );
}
