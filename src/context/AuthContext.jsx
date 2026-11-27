import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../services/firebase';

const AuthContext = createContext();

// Lista de correos con acceso al Panel Maestro (Superadmins)
const SUPER_ADMINS = [
  'mr.pepper216@gmail.com',
  'jfbatallerechegaray200@gmail.com',
];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser && currentUser.email) {
        const emailNormalizado = currentUser.email.toLowerCase();

        // 1. Superadmin (acceso global al Master Panel)
        if (SUPER_ADMINS.includes(emailNormalizado)) {
          setUserData({
            email: emailNormalizado,
            nombre: currentUser.displayName || 'Fundador Trazo',
            rol: 'superadmin',
            empresaId: 'TRAZO_ROOT',
          });
          setUser(currentUser);
          setLoading(false);
          return;
        }

        // 2. Usuario registrado en Firestore (admin, tecnico o local)
        try {
          const userRef = doc(db, 'usuarios', emailNormalizado);
          const userSnap = await getDoc(userRef);

          if (userSnap.exists()) {
            setUserData(userSnap.data());
          } else {
            setUserData(null);
          }
        } catch (error) {
          console.error('Error verificando perfil de usuario:', error);
          setUserData(null);
        }

        setUser(currentUser);
      } else {
        setUser(null);
        setUserData(null);
      }

      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, userData, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);