import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import api from '../services/api';

type RequestStatus =
  | 'PENDING_SERVICE'
  | 'PENDING_HR'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'INTERRUPTED';

interface LeaveRequest {
  id: string;
  type: 'ANNUAL' | 'EXCEPTIONAL';
  status: RequestStatus;
  startDate: string;
  endDate: string;
  startPeriod: 'MORNING' | 'AFTERNOON';
  endPeriod: 'MORNING' | 'AFTERNOON';
  totalHalfDays: number;
  reason: string | null;
}

const statusLabels: Record<RequestStatus, string> = {
  PENDING_SERVICE: 'En attente du chef de service',
  PENDING_HR: 'En attente des RH',
  APPROVED: 'Approuvée',
  REJECTED: 'Refusée',
  CANCELLED: 'Annulée',
  INTERRUPTED: 'Interrompue',
};

function getErrorMessage(error: unknown, fallback: string): string {
  if (
    typeof error === 'object' &&
    error !== null &&
    'response' in error &&
    typeof error.response === 'object' &&
    error.response !== null &&
    'data' in error.response &&
    typeof error.response.data === 'object' &&
    error.response.data !== null &&
    'message' in error.response.data
  ) {
    const message = error.response.data.message;
    if (typeof message === 'string') {
      return message;
    }
    if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
      return message.join(' ');
    }
  }
  return fallback;
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(value));
}

function MesConges() {
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    api.get<LeaveRequest[]>('/conges/me')
      .then(({ data }) => {
        if (active) {
          setRequests(data);
          setError('');
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(getErrorMessage(requestError, 'Impossible de récupérer vos demandes.'));
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const cancelRequest = async (request: LeaveRequest) => {
    if (!window.confirm('Voulez-vous vraiment annuler cette demande ?')) {
      return;
    }

    setCancellingId(request.id);
    setError('');
    try {
      await api.delete(`/conges/${request.id}`);
      setRequests((current) =>
        current.map((item) =>
          item.id === request.id ? { ...item, status: 'CANCELLED' } : item,
        ),
      );
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, 'Impossible d’annuler cette demande.'));
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Mes demandes</h1>
          <p>Consultez le statut et les dates de vos demandes de congé.</p>
        </div>
        <Link className="action-link" to="/nouvelle-demande">
          <Plus size={16} /> Nouvelle demande
        </Link>
      </div>

      {error && <div className="alert-message" role="alert">{error}</div>}

      <div className="soft-card requests-card">
        <h2 className="section-title">Historique des demandes</h2>
        {loading ? (
          <p className="loading-state">Chargement de vos demandes…</p>
        ) : requests.length === 0 ? (
          <div className="empty-state">
            <CalendarDays size={28} />
            <p>Vous n’avez pas encore de demande de congé.</p>
            <Link className="secondary-link" to="/nouvelle-demande">Créer une demande</Link>
          </div>
        ) : (
          <div className="request-list">
            {requests.map((request) => {
              const canCancel =
                request.status === 'PENDING_SERVICE' ||
                request.status === 'PENDING_HR' ||
                request.status === 'APPROVED';
              const requestedDays = request.totalHalfDays / 2;
              const statusClass =
                request.status === 'APPROVED'
                  ? 'approved'
                  : request.status === 'REJECTED' ||
                      request.status === 'CANCELLED' ||
                      request.status === 'INTERRUPTED'
                    ? request.status.toLowerCase()
                    : '';

              return (
                <article className="request-item" key={request.id}>
                  <div>
                    <div className="request-type">
                      {request.type === 'ANNUAL' ? 'Congé annuel' : 'Congé exceptionnel'}
                    </div>
                    <div className="request-meta">
                      {new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(requestedDays)}
                      {' '}jour{requestedDays === 1 ? '' : 's'}
                      {request.reason ? ` · ${request.reason}` : ''}
                    </div>
                  </div>
                  <div className="request-meta">
                    {formatDate(request.startDate)} ({request.startPeriod === 'MORNING' ? 'matin' : 'après-midi'})
                    {' – '}
                    {formatDate(request.endDate)} ({request.endPeriod === 'MORNING' ? 'matin' : 'après-midi'})
                  </div>
                  <span className={`status-pill ${statusClass}`}>
                    {statusLabels[request.status]}
                  </span>
                  {canCancel ? (
                    <button
                      type="button"
                      className="cancel-button"
                      disabled={cancellingId === request.id}
                      onClick={() => cancelRequest(request)}
                    >
                      <Trash2 size={14} />
                      {cancellingId === request.id ? 'Annulation…' : 'Annuler'}
                    </button>
                  ) : <span />}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default MesConges;
