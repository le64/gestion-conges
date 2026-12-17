import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Send } from 'lucide-react';
import api from '../services/api';

type LeaveType = 'ANNUAL' | 'EXCEPTIONAL';
type HalfDayPeriod = 'MORNING' | 'AFTERNOON';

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

function NouvelleDemande() {
  const [type, setType] = useState<LeaveType>('ANNUAL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [startPeriod, setStartPeriod] = useState<HalfDayPeriod>('MORNING');
  const [endPeriod, setEndPeriod] = useState<HalfDayPeriod>('AFTERNOON');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [minDate] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  });

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess(false);

    if (endDate < startDate) {
      setError('La date de fin doit être égale ou postérieure à la date de début.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/conges', {
        type,
        startDate,
        endDate,
        startPeriod,
        endPeriod,
        reason: reason.trim() || undefined,
      });
      setSuccess(true);
      setStartDate('');
      setEndDate('');
      setStartPeriod('MORNING');
      setEndPeriod('AFTERNOON');
      setReason('');
    } catch (requestError: unknown) {
      setError(getErrorMessage(requestError, 'Impossible de créer votre demande.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section>
      <div className="page-heading">
        <div>
          <h1>Nouvelle demande</h1>
          <p>Indiquez les dates et les détails de votre absence.</p>
        </div>
        <Link className="secondary-link" to="/mes-conges">
          <ArrowLeft size={15} /> Mes demandes
        </Link>
      </div>

      <div className="soft-card form-card">
        <h2 className="section-title">Détails du congé</h2>
        {error && <div className="alert-message" role="alert">{error}</div>}
        {success && (
          <div className="alert-message success" role="status">
            Votre demande a bien été envoyée. Vous pouvez suivre son traitement dans « Mes demandes ».
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-grid">
            <div className="form-field full-width">
              <label htmlFor="leave-type">Type de congé</label>
              <select
                id="leave-type"
                value={type}
                onChange={(event) =>
                  setType(event.target.value === 'EXCEPTIONAL' ? 'EXCEPTIONAL' : 'ANNUAL')
                }
              >
                <option value="ANNUAL">Congé annuel</option>
                <option value="EXCEPTIONAL">Congé exceptionnel</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="start-date">Date de début</label>
              <input
                id="start-date"
                type="date"
                min={minDate}
                value={startDate}
                onChange={(event) => {
                  setStartDate(event.target.value);
                  if (endDate && event.target.value > endDate) {
                    setEndDate(event.target.value);
                  }
                }}
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="end-date">Date de fin</label>
              <input
                id="end-date"
                type="date"
                min={startDate || minDate}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="start-period">Période du premier jour</label>
              <select
                id="start-period"
                value={startPeriod}
                onChange={(event) =>
                  setStartPeriod(event.target.value === 'AFTERNOON' ? 'AFTERNOON' : 'MORNING')
                }
              >
                <option value="MORNING">Matin</option>
                <option value="AFTERNOON">Après-midi</option>
              </select>
            </div>
            <div className="form-field">
              <label htmlFor="end-period">Période du dernier jour</label>
              <select
                id="end-period"
                value={endPeriod}
                onChange={(event) =>
                  setEndPeriod(event.target.value === 'MORNING' ? 'MORNING' : 'AFTERNOON')
                }
              >
                <option value="MORNING">Matin</option>
                <option value="AFTERNOON">Après-midi</option>
              </select>
            </div>

            <div className="form-field full-width">
              <label htmlFor="reason">Motif (facultatif)</label>
              <textarea
                id="reason"
                maxLength={500}
                placeholder="Ajoutez une précision si nécessaire"
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
              <span className="form-hint">{reason.length}/500 caractères</span>
            </div>
          </div>

          <p className="form-hint" style={{ marginTop: 16 }}>
            Pour un congé annuel, la demande doit être soumise au moins 5 jours ouvrés avant le départ.
          </p>
          <div className="form-actions">
            <button type="submit" className="submit-button" disabled={loading}>
              <Send size={15} />
              {loading ? 'Envoi en cours…' : 'Envoyer la demande'}
            </button>
            <Link className="secondary-link" to="/mes-conges">Annuler</Link>
          </div>
        </form>
      </div>
    </section>
  );
}

export default NouvelleDemande;
