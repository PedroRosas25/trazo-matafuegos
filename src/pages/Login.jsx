import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  signInWithPopup, 
  signInWithRedirect, 
  getRedirectResult, 
  signInWithEmailAndPassword,
  sendPasswordResetEmail
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const navigate = useNavigate();
  const { user, userData } = useAuth(); 

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getRedirectResult(auth).then((result) => {
      if (result) setStatus("✅ Acceso concedido. Entrando al sistema...");
    }).catch(error => {
      setStatus("❌ Error al volver de Google: " + error.message);
    });
  }, []);

  useEffect(() => {
    if (user) {
      if (userData) {
        if (userData.rol === 'superadmin') navigate('/master-panel');
        else if (userData.rol === 'admin' || userData.rol === 'gestor') navigate('/dashboard');
        else if (userData.rol === 'tecnico') navigate('/auditoria');
        else navigate('/mi-local');
      } else {
        setStatus(`⚠️ Tu correo (${user.email}) no tiene un rol asignado en la base de datos.`);
      }
    }
  }, [user, userData, navigate]);

  const handleGoogleLogin = async () => {
    setStatus("⏳ Conectando con Google...");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      if (error.code === 'auth/popup-blocked') {
        setStatus("⚠️ Navegador estricto detectado. Usando ruta alternativa...");
        await signInWithRedirect(auth, googleProvider);
      } else {
        setStatus("❌ Error: " + error.message);
      }
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    const emailLimpio = email.trim().toLowerCase();

    if (!emailLimpio || !password) {
      setStatus("⚠️ Ingresá tu correo y contraseña.");
      return;
    }

    setSubmitting(true);
    setStatus("⏳ Verificando credenciales...");

    try {
      await signInWithEmailAndPassword(auth, emailLimpio, password);
      setStatus("✅ Acceso concedido. Entrando al sistema...");
    } catch (error) {
      if (
        error.code === 'auth/invalid-credential' ||
        error.code === 'auth/wrong-password' ||
        error.code === 'auth/user-not-found'
      ) {
        setStatus("❌ Correo o contraseña incorrectos.");
      } else if (error.code === 'auth/invalid-email') {
        setStatus("❌ El formato del correo no es válido.");
      } else if (error.code === 'auth/too-many-requests') {
        setStatus("⚠️ Demasiados intentos fallidos. Esperá unos minutos.");
      } else {
        setStatus("❌ Error al ingresar: " + error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async () => {
    const emailLimpio = email.trim().toLowerCase();
    if (!emailLimpio) {
      setStatus("⚠️ Escribí primero tu correo arriba para enviarte el enlace de cambio de contraseña.");
      return;
    }

    try {
      await sendPasswordResetEmail(auth, emailLimpio);
      setStatus(`📩 Enviamos un correo a ${emailLimpio} para cambiar tu contraseña.`);
    } catch (error) {
      setStatus("❌ No se pudo enviar el correo: " + error.message);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 font-sans">
      <div className="w-full max-w-[360px] card-base p-8 shadow-sm bg-white">
        
        <div className="flex items-center gap-3 mb-7">
          <div className="w-6 h-6 bg-red rounded-sm relative flex-shrink-0">
            <div className="absolute top-1.5 left-2.5 w-1 h-3 bg-white rounded-sm"></div>
          </div>
          <span className="font-oswald font-semibold uppercase text-lg tracking-wider text-ink">Trazo</span>
        </div>
        
        <form onSubmit={handleEmailLogin}>
          <label className="form-label">Correo electrónico</label>
          <input 
            required
            type="email" 
            placeholder="usuario@empresa.com" 
            className="form-input mb-4"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          
          <label className="form-label">Contraseña</label>
          <input 
            required
            type="password" 
            placeholder="••••••••" 
            className="form-input mb-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <div className="text-right mb-5">
            <button 
              type="button" 
              onClick={handleResetPassword}
              className="text-[11px] text-steel-2 hover:text-ink bg-transparent border-none p-0 cursor-pointer underline"
            >
              Cambiar u olvidé mi contraseña
            </button>
          </div>
          
          <button type="submit" disabled={submitting} className="btn btn-primary mb-4 cursor-pointer disabled:opacity-50">
            {submitting ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <div className="flex items-center gap-3 my-5 text-steel-2 text-[11px] uppercase tracking-wider before:flex-1 before:h-px before:bg-steel after:flex-1 after:h-px after:bg-steel">
          o continuar con
        </div>

        <button type="button" onClick={handleGoogleLogin} disabled={submitting} className="btn btn-google mb-4 cursor-pointer">
          <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Google
        </button>

        {status && (
          <div className="text-[12px] font-bold text-ink bg-paper p-3 rounded text-center border border-steel">
            {status}
          </div>
        )}
      </div>
    </div>
  );
}