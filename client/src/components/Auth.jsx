import { useState } from 'react';
import { apiRequest } from '../lib/api';
import './Auth.css';

function Auth({ onLoginSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setMessageType('');

    // Validation
    if (!formData.email.trim()) {
      setMessage('Email is required.');
      setMessageType('error');
      return;
    }
    if (!formData.password.trim()) {
      setMessage('Password is required.');
      setMessageType('error');
      return;
    }
    if (formData.password.length < 6) {
      setMessage('Password must be at least 6 characters.');
      setMessageType('error');
      return;
    }
    if (!isLogin) {
      if (!formData.confirmPassword.trim()) {
        setMessage('Please confirm your password.');
        setMessageType('error');
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setMessage('Passwords do not match.');
        setMessageType('error');
        return;
      }
    }

    setLoading(true);
    const endpoint = isLogin ? '/auth/login' : '/auth/register';

    try {
      const result = await apiRequest('POST', endpoint, {
        email: formData.email,
        password: formData.password,
      });

      if (result.error) {
        setMessage(result.error);
        setMessageType('error');
        setLoading(false);
        return;
      }

      const data = result.data;

      if (isLogin) {
        if (!data.token || !data.user) {
          setMessage('Unexpected login response.');
          setMessageType('error');
          setLoading(false);
          return;
        }
        localStorage.setItem('token', data.token);
        onLoginSuccess(data.user);
      } else {
        setMessage('Registration successful! Please login.');
        setMessageType('success');
        setIsLogin(true);
        setFormData({ email: '', password: '', confirmPassword: '' });
      }
    } catch (error) {
      setMessage(error.message || 'Something went wrong.');
      setMessageType('error');
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => setShowPassword(!showPassword);
  const toggleConfirmPasswordVisibility = () =>
    setShowConfirmPassword(!showConfirmPassword);

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <h2>{isLogin ? 'Welcome Back!' : 'Create Account'}</h2>
          <p>
            {isLogin
              ? 'Login to manage your medicines'
              : 'Join MediTrack AI today'}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <label>Email Address</label>
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            required
            disabled={loading}
          />

          <label>Password</label>
          <div className="password-input-wrapper">
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              required
              disabled={loading}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={togglePasswordVisibility}
              disabled={loading}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>

          {!isLogin && (
            <>
              <label>Confirm Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Confirm your password"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={toggleConfirmPasswordVisibility}
                  disabled={loading}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? '🙈' : '👁️'}
                </button>
              </div>
            </>
          )}

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={loading}
          >
            {loading ? 'Please wait...' : isLogin ? 'Login' : 'Register'}
          </button>
        </form>

        <p className="switch-auth">
          {isLogin ? "Don't have an account?" : 'Already registered?'}
          <button
            className="switch-auth-button"
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setMessage('');
              setMessageType('');
            }}
          >
            {isLogin ? ' Register' : ' Login'}
          </button>
        </p>

        {message && (
          <p className={`auth-message ${messageType === 'success' ? 'success' : 'error'}`}>
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

export default Auth;