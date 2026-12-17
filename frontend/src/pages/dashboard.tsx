import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays, ClipboardList, Clock3, Plus, Wallet } from 'lucide-react';
import api from '../services/api';
import { readStoredUser } from '../services/auth';

interface LeaveBalance {
    year: number;
    annual: {
        grantedDays: number;
        carryoverDays: number;
        carryoverUsedDays: number;
        carryoverRemainingDays: number;
        reservedDays: number;
        remainingDays: number;
    };
    exceptional: {
        grantedDays: number;
        reservedDays: number;
        remainingDays: number;
    };
}

function Dashboard() {
    const navigate = useNavigate();
    const [balance, setBalance] = useState<LeaveBalance | null>(null);
    const [balanceLoading, setBalanceLoading] = useState(true);
    const [balanceError, setBalanceError] = useState('');
    const user = readStoredUser();

    useEffect(() => {
        api.get('/conges/solde')
            .then((response) => {
                setBalance(response.data);
            })
            .catch(() => {
                setBalanceError('Impossible de récupérer votre solde.');
            })
            .finally(() => {
                setBalanceLoading(false);
            });
    }, []);

    if (!user) return null;
    return (
        <section>
            <div className="page-heading">
                <div>
                    <h1>Bon retour parmi nous {user.firstName} !</h1>
                    <p>Retrouvez ici vos droits et les raccourcis vers vos démarches.</p>
                </div>
                <button className="action-link" onClick={() => navigate('/nouvelle-demande')}>
                    <Plus size={16} /> Faire une demande
                </button>
            </div>

            {balanceError && <div className="alert-message" role="alert">{balanceError}</div>}

            <div className="balance-grid">
                <article className="soft-card balance-card balance-card-featured">
                    <p className="balance-label"><Wallet size={15} /> Congés annuels disponibles</p>
                    <p className="balance-number">
                        {balanceLoading ? '…' : balance ? `${balance.annual.remainingDays} j` : '--'}
                    </p>
                    <span className="balance-footnote">Droits annuels : {balance?.annual.grantedDays ?? '--'} jours</span>
                </article>
                <article className="soft-card balance-card carryover">
                    <p className="balance-label"><CalendarDays size={15} /> Jours reportés disponibles</p>
                    <p className="balance-number">
                        {balanceLoading ? '…' : balance ? `${balance.annual.carryoverRemainingDays} j` : '--'}
                    </p>
                    <span className="balance-footnote">Report initial : {balance?.annual.carryoverDays ?? '--'} jours</span>
                </article>
                <article className="soft-card balance-card exceptional">
                    <p className="balance-label"><Clock3 size={15} /> Congés exceptionnels disponibles</p>
                    <p className="balance-number">
                        {balanceLoading ? '…' : balance ? `${balance.exceptional.remainingDays} j` : '--'}
                    </p>
                    <span className="balance-footnote">Droits : {balance?.exceptional.grantedDays ?? '--'} jours</span>
                </article>
            </div>

            <div className="page-heading" style={{ marginTop: 28 }}>
                <div>
                    <h1 style={{ fontSize: 18 }}>Votre espace</h1>
                    <p>Accédez rapidement à vos démarches de congé.</p>
                </div>
            </div>
            <div className="balance-grid">
                <button className="soft-card profile-card quick-action" onClick={() => navigate('/mes-conges')}>
                    <ClipboardList size={20} />
                    <span><strong>Suivre mes demandes</strong><small>Consulter l’historique et l’état des demandes</small></span>
                    <ArrowRight size={17} />
                </button>
                <button className="soft-card profile-card quick-action" onClick={() => navigate('/nouvelle-demande')}>
                    <Plus size={20} />
                    <span><strong>Créer une demande</strong><small>Soumettre une nouvelle période d’absence</small></span>
                    <ArrowRight size={17} />
                </button>
                {user.role === 'SERVICE_CHIEF' && (
                    <button className="soft-card profile-card quick-action" onClick={() => navigate('/espace-chef')}>
                        <ClipboardList size={20} />
                        <span><strong>Valider les demandes</strong><small>Consulter les demandes et absences de votre service</small></span>
                        <ArrowRight size={17} />
                    </button>
                )}
                {user.role === 'HR_MANAGER' && (
                    <button className="soft-card profile-card quick-action" onClick={() => navigate('/espace-rh')}>
                        <ClipboardList size={20} />
                        <span><strong>Gérer les validations RH</strong><small>Approuver, refuser ou interrompre les congés</small></span>
                        <ArrowRight size={17} />
                    </button>
                )}
            </div>

            <section className="soft-card profile-card" style={{ marginTop: 20 }}>
                <h2 className="section-title">Mon profil</h2>
                <div className="profile-grid">
                    <div className="profile-item"><span>Nom</span><strong>{user.lastName}</strong></div>
                    <div className="profile-item"><span>Prénom</span><strong>{user.firstName}</strong></div>
                    <div className="profile-item"><span>Adresse email</span><strong>{user.email}</strong></div>
                    <div className="profile-item"><span>Fonction</span><strong>{user.role === 'AGENT' ? 'Agent' : user.role === 'SERVICE_CHIEF' ? 'Chef de service' : 'Responsable RH'}</strong></div>
                </div>
            </section>
        </section>
    );
}

export default Dashboard;