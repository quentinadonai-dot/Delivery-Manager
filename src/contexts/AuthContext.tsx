import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp, addDoc, collection } from 'firebase/firestore';
import { User } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandling';

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userData: User | null;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  userData: null,
  loading: true,
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userData, setUserData] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      
      if (user) {
        try {
          const userRef = doc(db, 'users', user.uid);
          const userSnap = await getDoc(userRef);
          
          if (userSnap.exists()) {
            setUserData(userSnap.data() as User);
          } else {
            // Create new user document
            const trialEnd = new Date();
            trialEnd.setDate(trialEnd.getDate() + 3); // 3 days trial

            const determineRole = (email: string, name: string) => {
              if (email === 'quentinadonai@gmail.com') return 'superadmin';
              if (name.toLowerCase().includes('tino garcia') || email.toLowerCase().includes('tino')) return 'admin';
              return 'pending';
            };

            const newUser: User = {
              uid: user.uid,
              name: user.displayName || 'Utilisateur',
              email: user.email || '',
              role: determineRole(user.email || '', user.displayName || ''),
              trialEndsAt: trialEnd,
              createdAt: serverTimestamp(),
            };
            await setDoc(userRef, newUser);
            setUserData(newUser);

            // Notify admins of new registration if not superadmin
            if (newUser.role === 'pending') {
              await addDoc(collection(db, 'notifications'), {
                title: 'Nouvel utilisateur inscrit',
                message: `${newUser.name} s'est inscrit et attend d'être approuvé en tant que livreur.`,
                type: 'new_user',
                read: false,
                createdAt: serverTimestamp(),
                link: '/admin/drivers'
              });
            }
          }
        } catch (error) {
          console.error("Error fetching/creating user data:", error);
          // Don't throw here to avoid blocking the app, but log it
        }
      } else {
        setUserData(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ currentUser, userData, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
