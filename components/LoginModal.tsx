
import React, { useState } from 'react';
import { googleDriveService } from '../services/googleDriveService';
import { oneDriveService } from '../services/oneDriveService';
import { User } from '../types';

interface LoginModalProps {
  onLogin: (email: string, provider: User['provider'], token?: string) => void;
  onClose: () => void;
  theme: 'light' | 'dark';
}

const LoginModal: React.FC<LoginModalProps> = ({ onLogin, onClose, theme }) => {
  const [email, setEmail] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState<'google' | 'microsoft' | 'local' | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() && email.includes('@')) {
      onLogin(email.trim().toLowerCase(), 'local');
    } else {
      alert('Por favor, introduce un correo electrónico válido.');
    }
  };

  const handleGoogleLogin = async () => {
    setIsLoggingIn('google');
    try {
      const token = await googleDriveService.requestToken();
      const profileResponse = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const profile = await profileResponse.json();
      if (profile.email) onLogin(profile.email, 'google', token);
    } catch (err: any) {
      console.error("Google Auth Error:", err);
      if (err.error !== 'access_denied') alert('Error al conectar con Google.');
    } finally {
      setIsLoggingIn(null);
    }
  };

  const handleMicrosoftLogin = async () => {
    setIsLoggingIn('microsoft');
    try {
      const { token, email } = await oneDriveService.requestToken();
      onLogin(email, 'microsoft', token);
    } catch (err) {
      console.error("Microsoft Auth Error:", err);
      alert('Error al conectar con Microsoft OneDrive.');
    } finally {
      setIsLoggingIn(null);
    }
  };

  const bg = theme === 'dark' ? 'bg-[#111417] text-white' : 'bg-white text-gray-900';

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className={`${bg} w-full max-w-md p-8 rounded-3xl shadow-2xl border ${theme === 'dark' ? 'border-white/10' : 'border-gray-200'} animate-in zoom-in duration-300`}>
        <div className="text-center space-y-2 mb-8">
          <div className="w-16 h-16 bg-blue-600/20 text-blue-500 rounded-2xl flex items-center justify-center text-3xl mx-auto mb-4">
            ☁️
          </div>
          <h2 className="text-2xl font-black">Nube Modular</h2>
          <p className="text-sm opacity-60">Sincroniza tus tests con tu cuenta favorita.</p>
        </div>

        <div className="space-y-3">
          <button 
            onClick={handleGoogleLogin}
            disabled={isLoggingIn !== null}
            className="w-full flex items-center justify-center gap-3 bg-white text-gray-800 border border-gray-300 hover:bg-gray-50 font-bold py-3.5 rounded-xl transition-all shadow-sm active:scale-95 disabled:opacity-50"
          >
            <img src="https://www.google.com/favicon.ico" className="w-5 h-5" alt="Google" />
            {isLoggingIn === 'google' ? 'Cargando...' : 'Google Drive'}
          </button>

          <button 
            onClick={handleMicrosoftLogin}
            disabled={isLoggingIn !== null}
            className="w-full flex items-center justify-center gap-3 bg-[#2f2f2f] text-white hover:bg-[#3f3f3f] font-bold py-3.5 rounded-xl transition-all shadow-sm active:scale-95 disabled:opacity-50"
          >
            <img src="https://www.microsoft.com/favicon.ico" className="w-5 h-5" alt="Microsoft" />
            {isLoggingIn === 'microsoft' ? 'Cargando...' : 'Outlook / Hotmail (OneDrive)'}
          </button>

          <div className="flex items-center gap-4 py-2">
            <div className="flex-1 h-px bg-current opacity-10"></div>
            <span className="text-[10px] font-bold opacity-30 uppercase tracking-widest">o local</span>
            <div className="flex-1 h-px bg-current opacity-10"></div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <input 
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email para sesión local"
              className={`w-full p-3.5 rounded-xl border transition-all outline-none focus:ring-2 focus:ring-blue-500 text-sm ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-gray-50 border-gray-200'}`}
            />
            <button 
              type="submit"
              className={`w-full font-bold py-3 rounded-xl transition-all ${theme === 'dark' ? 'bg-white/10 hover:bg-white/20' : 'bg-gray-100 hover:bg-gray-200'}`}
            >
              Invitado (Solo Local)
            </button>
          </form>
        </div>

        <button 
          onClick={onClose}
          className="w-full mt-6 py-2 text-xs font-bold opacity-40 hover:opacity-100 transition-opacity uppercase tracking-widest"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
};

export default LoginModal;
