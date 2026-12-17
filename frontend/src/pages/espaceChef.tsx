import { useEffect, useState } from 'react';
import { Check, Plus, RefreshCw, X } from 'lucide-react';
import api from '../services/api';

interface LeaveRequest {
  id: string;
  type: 'ANNUAL' | 'EXCEPTIONAL';
  status: string;
  startDate: string;
  endDate: string;
  startPeriod: 'MORNING' | 'AFTERNOON';
  endPeriod: 'MORNING' | 'AFTERNOON';
  totalHalfDays: number;
  reason: string | null;
  user: { firstName: string; lastName: string; email: string };
}

interface Agent { id: string; firstName: string; lastName: string }
interface Substitute { id: string; substitute: Agent; startDate: string; endDate: string }

function formatDate(value: string) {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(value));
}

function getError(error: unknown) {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: unknown } } }).response;
    if (typeof response?.data?.message === 'string') return response.data.message;
  }
  return 'Une erreur est survenue.';
}

export default function EspaceChef() {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [planning, setPlanning] = useState<LeaveRequest[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [substitutes, setSubstitutes] = useState<Substitute[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState<Record<string, string>>({});
  const [substituteId, setSubstituteId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [pending, absencePlanning, serviceAgents, assignments] = await Promise.all([
        api.get('/conges/chef/pending'),
        api.get('/conges/planning/service'),
        api.get('/services/agents'),
        api.get('/services/remplacants'),
      ]);
      setRequests(pending.data);
      setPlanning(absencePlanning.data);
      setAgents(serviceAgents.data);
      setSubstitutes(assignments.data);
    } catch (requestError) {
      setError(getError(requestError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const decide = async (id: string, action: 'APPROVED' | 'REJECTED') => {
    if (action === 'REJECTED' && !comment[id]?.trim()) {
      setError('Un motif est obligatoire pour refuser une demande.');
      return;
    }
    setError('');
    try {
      await api.patch(`/conges/${id}/decision-chef`, { action, comment: comment[id]?.trim() || undefined });
      await load();
    } catch (requestError) {
      setError(getError(requestError));
    }
  };

  const assignSubstitute = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      await api.post('/services/remplacants', { substituteId, startDate, endDate });
      setSubstituteId('');
      setStartDate('');
      setEndDate('');
      await load();
    } catch (requestError) {
      setError(getError(requestError));
    }
  };

  return (
    <section>
      <div className="page-heading">
        <div><h1>Espace chef de service</h1><p>Validez les demandes et organisez les absences de votre service.</p></div>
        <button className="secondary-link" type="button" onClick={load}><RefreshCw size={15} /> Actualiser</button>
      </div>
      {error && <div className="alert-message" role="alert">{error}</div>}

      <div className="soft-card form-card">
        <h2 className="section-title">Demandes en attente</h2>
        {loading ? <p className="loading-state">Chargement…</p> : requests.length === 0 ? (
          <div className="empty-state"><p>Aucune demande en attente pour votre service.</p></div>
        ) : requests.map((request) => (
          <article className="request-item" key={request.id}>
            <div>
              <div className="request-type">{request.user.firstName} {request.user.lastName}</div>
              <div className="request-meta">
                {request.type === 'ANNUAL' ? 'Congé annuel' : 'Congé exceptionnel'} · {request.totalHalfDays / 2} jour(s)
              </div>
              <div className="request-meta">
                {formatDate(request.startDate)} ({request.startPeriod === 'MORNING' ? 'matin' : 'après-midi'}) –
                {' '}{formatDate(request.endDate)} ({request.endPeriod === 'MORNING' ? 'matin' : 'après-midi'})
              </div>
            </div>
            <div className="form-field">
              <label htmlFor={`comment-${request.id}`}>Motif de refus</label>
              <input id={`comment-${request.id}`} value={comment[request.id] || ''} maxLength={500}
                onChange={(event) => setComment((current) => ({ ...current, [request.id]: event.target.value }))} />
            </div>
            <button className="submit-button" type="button" onClick={() => decide(request.id, 'APPROVED')}>
              <Check size={15} /> Accepter
            </button>
            <button className="cancel-button" type="button" onClick={() => decide(request.id, 'REJECTED')}>
              <X size={15} /> Refuser
            </button>
          </article>
        ))}
      </div>

      <div className="soft-card form-card" style={{ marginTop: 20 }}>
        <h2 className="section-title">Planning du service</h2>
        {planning.length === 0 ? <p className="loading-state">Aucune absence à venir.</p> : planning.map((request) => (
          <div className="request-item" key={request.id}>
            <div className="request-type">{request.user.firstName} {request.user.lastName}</div>
            <div className="request-meta">{formatDate(request.startDate)} – {formatDate(request.endDate)} · {request.status}</div>
          </div>
        ))}
      </div>

      <div className="soft-card form-card" style={{ marginTop: 20 }}>
        <h2 className="section-title">Remplaçant pendant une absence</h2>
        <form onSubmit={assignSubstitute}>
          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="substitute">Agent remplaçant</label>
              <select id="substitute" value={substituteId} onChange={(event) => setSubstituteId(event.target.value)} required>
                <option value="">Sélectionner un agent</option>
                {agents.map((agent) => <option key={agent.id} value={agent.id}>{agent.firstName} {agent.lastName}</option>)}
              </select>
            </div>
            <div className="form-field"><label htmlFor="sub-start">Début</label><input id="sub-start" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></div>
            <div className="form-field"><label htmlFor="sub-end">Fin</label><input id="sub-end" type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} required /></div>
          </div>
          <button className="submit-button" type="submit" style={{ marginTop: 16 }}><Plus size={15} /> Désigner</button>
        </form>
        {substitutes.map((item) => (
          <div className="request-meta" key={item.id}>
            {item.substitute.firstName} {item.substitute.lastName} · {formatDate(item.startDate)} – {formatDate(item.endDate)}
          </div>
        ))}
      </div>
    </section>
  );
}
