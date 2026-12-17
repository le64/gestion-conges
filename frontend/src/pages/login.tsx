import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CalendarDays } from 'lucide-react';
import api from '../services/api';

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      navigate('/dashboard', { replace: true });
    } catch (requestError: unknown) {
      const message =
        typeof requestError === 'object' &&
        requestError !== null &&
        'response' in requestError &&
        typeof requestError.response === 'object' &&
        requestError.response !== null &&
        'data' in requestError.response &&
        typeof requestError.response.data === 'object' &&
        requestError.response.data !== null &&
        'message' in requestError.response.data &&
        typeof requestError.response.data.message === 'string'
          ? requestError.response.data.message
          : 'Email ou mot de passe incorrect.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-wrapper">
      <div className="login-bg-shape login-bg-shape-1" aria-hidden="true" />
      <div className="login-bg-shape login-bg-shape-2" aria-hidden="true" />
      <section className="login-card" aria-labelledby="login-title">
        <Link className="login-brand" to="/">
          <span>Gestion des congés</span>
        </Link>
        <h1 className="login-title" id="login-title">Bienvenue</h1>
        <p className="login-subtitle">Connectez-vous pour accéder à votre espace personnel.</p>

        {error && <div className="alert-message" role="alert">{error}</div>}
        <form onSubmit={handleLogin}>
          <div className="login-form-group">
            <label className="login-form-label" htmlFor="login-email">Adresse email</label>
            <input
              id="login-email"
              className="login-input"
              type="email"
              autoComplete="email"
              placeholder="exemple@administration.tg"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
          <div className="login-form-group">
            <label className="login-form-label" htmlFor="login-password">Mot de passe</label>
            <input
              id="login-password"
              className="login-input"
              type="password"
              autoComplete="current-password"
              placeholder="Votre mot de passe"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          <button className="btn-login" type="submit" disabled={loading}>
            {loading ? 'Connexion en cours…' : 'Se connecter'}
            {!loading && <ArrowRight size={17} aria-hidden="true" />}
          </button>
        </form>
        <p className="login-footer-text">Portail de gestion des congés du personnel</p>
        <p className="login-template-credit">
          Design Spark Admin · Distribué par{' '}
          <a href="https://themewagon.com/" target="_blank" rel="noreferrer">ThemeWagon</a>
        </p>
      </section>
    </main>
  );
}

export default Login;
