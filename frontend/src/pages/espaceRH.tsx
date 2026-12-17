import { useEffect, useState } from 'react';
import { Check, RefreshCw, Square, X } from 'lucide-react';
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
  user: { firstName: string; lastName: string; email: string; service?: { name: string } };
}

interface Approval {
  id: string;
  action: 'APPROVED' | 'REJECTED' | 'INTERRUPTED';
  comment: string | null;
  step: string;
  createdAt: string;
  approver: { firstName: string; lastName: string };
  leaveRequest: LeaveRequest;
}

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

export default function EspaceRH() {
  const [pending, setPending] = useState<LeaveRequest[]>([]);
  const [approved, setApproved] = useState<LeaveRequest[]>([]);
  const [history, setHistory] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [comment, setComment] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [pendingResponse, approvedResponse, historyResponse] = await Promise.all([
        api.get('/conges/rh/pending'),
        api.get('/conges/rh/approved'),
        api.get('/conges/rh/history'),
      ]);
      setPending(pendingResponse.data);
      setApproved(approvedResponse.data);
      setHistory(historyResponse.data);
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
      await api.patch(`/conges/${id}/decision-rh`, { action, comment: comment[id]?.trim() || undefined });
      await load();
    } catch (requestError) {
      setError(getError(requestError));
    }
  };

  const interrupt = async (request: LeaveRequest) => {
    const commentValue = window.prompt('Motif du retour anticipé :');
    if (!commentValue?.trim()) return;
    setError('');
    try {
      await api.patch(`/conges/${request.id}/interruption`, { comment: commentValue.trim() });
      await load();
    } catch (requestError) {
      setError(getError(requestError));
    }
  };

  return (
    <section>
      <div className="page-heading">
        <div><h1>Espace responsable RH</h1><p>Validez les demandes, gérez les congés en cours et consultez les décisions.</p></div>
        <button className="secondary-link" type="button" onClick={load}><RefreshCw size={15} /> Actualiser</button>
      </div>
      {error && <div className="alert-message" role="alert">{error}</div>}

      <div className="soft-card form-card">
        <h2 className="section-title">Demandes en attente RH</h2>
        {loading ? <p className="loading-state">Chargement…</p> : pending.length === 0 ? (
          <div className="empty-state"><p>Aucune demande en attente de validation RH.</p></div>
        ) : pending.map((request) => (
          <article className="request-item" key={request.id}>
            <div>
              <div className="request-type">{request.user.firstName} {request.user.lastName}</div>
              <div className="request-meta">{request.user.service?.name} · {request.type === 'ANNUAL' ? 'Congé annuel' : 'Congé exceptionnel'} · {request.totalHalfDays / 2} jour(s)</div>
              <div className="request-meta">{formatDate(request.startDate)} – {formatDate(request.endDate)}</div>
            </div>
            <div className="form-field">
              <label htmlFor={`rh-comment-${request.id}`}>Motif de refus</label>
              <input id={`rh-comment-${request.id}`} value={comment[request.id] || ''} maxLength={500}
                onChange={(event) => setComment((current) => ({ ...current, [request.id]: event.target.value }))} />
            </div>
            <button className="submit-button" type="button" onClick={() => decide(request.id, 'APPROVED')}><Check size={15} /> Accepter</button>
            <button className="cancel-button" type="button" onClick={() => decide(request.id, 'REJECTED')}><X size={15} /> Refuser</button>
          </article>
        ))}
      </div>

      <div className="soft-card form-card" style={{ marginTop: 20 }}>
        <h2 className="section-title">Congés approuvés</h2>
        {approved.length === 0 ? <p className="loading-state">Aucun congé approuvé.</p> : approved.map((request) => (
          <article className="request-item" key={request.id}>
            <div>
              <div className="request-type">{request.user.firstName} {request.user.lastName}</div>
              <div className="request-meta">{request.user.service?.name} · {formatDate(request.startDate)} – {formatDate(request.endDate)}</div>
            </div>
            <button className="cancel-button" type="button" onClick={() => interrupt(request)}><Square size={14} /> Interrompre</button>
          </article>
        ))}
      </div>

      <div className="soft-card form-card" style={{ marginTop: 20 }}>
        <h2 className="section-title">Historique des décisions</h2>
        {history.length === 0 ? <p className="loading-state">Aucune décision enregistrée.</p> : history.map((item) => (
          <article className="request-item" key={item.id}>
            <div>
              <div className="request-type">
                {item.leaveRequest.user.firstName} {item.leaveRequest.user.lastName} · {item.leaveRequest.type === 'ANNUAL' ? 'Congé annuel' : 'Congé exceptionnel'}
              </div>
              <div className="request-meta">
                {item.action} · {item.step} · {item.approver.firstName} {item.approver.lastName} · {formatDate(item.createdAt)}
              </div>
              {item.comment && <div className="request-meta">Motif : {item.comment}</div>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
