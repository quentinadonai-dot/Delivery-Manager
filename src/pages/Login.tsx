import React, { useEffect, useState } from 'react';
import { auth } from '../firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { useNavigate } from 'react-router';
import { Package, Shield, Truck, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type LoginRole = 'driver' | 'admin' | 'superadmin';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, userData } = useAuth();
  const [selectedRole, setSelectedRole] = useState<LoginRole>('driver');

  useEffect(() => {
    if (currentUser && userData) {
      if (userData.role === 'superadmin') navigate('/superadmin');
      else if (userData.role === 'admin') navigate('/admin');
      else if (userData.role === 'driver') navigate('/driver');
      else if (userData.role === 'pending') navigate('/pending');
    }
  }, [currentUser, userData, navigate]);

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4 dark:bg-gray-900">
      <div className="max-w-md w-full bg-white dark:bg-gray-800 p-8 rounded-2xl shadow-xl text-center border border-gray-100 dark:border-gray-700">
        <div className="w-16 h-16 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Package className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Delivery Manager</h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8">Gérez vos livraisons facilement</p>
        
        {/* Role Selection Tabs */}
        <div className="flex p-1 bg-gray-100 dark:bg-gray-700/50 rounded-xl mb-8">
          <button
            onClick={() => setSelectedRole('driver')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-all ${
              selectedRole === 'driver' 
                ? 'bg-white dark:bg-gray-600 text-indigo-600 dark:text-indigo-400 shadow-sm' 
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Truck className="w-4 h-4" />
            Livreur
          </button>
          <button
            onClick={() => setSelectedRole('admin')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-all ${
              selectedRole === 'admin' 
                ? 'bg-white dark:bg-gray-600 text-purple-600 dark:text-purple-400 shadow-sm' 
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <Shield className="w-4 h-4" />
            Admin
          </button>
          <button
            onClick={() => setSelectedRole('superadmin')}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-lg transition-all ${
              selectedRole === 'superadmin' 
                ? 'bg-white dark:bg-gray-600 text-rose-600 dark:text-rose-400 shadow-sm' 
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            Super Admin
          </button>
        </div>

        {/* Login Content based on selected role */}
        <div className="mb-8">
          {selectedRole === 'driver' && (
            <div className="text-left bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800/30">
              <h3 className="font-semibold text-indigo-900 dark:text-indigo-300 mb-1">Espace Livreur</h3>
              <p className="text-sm text-indigo-700 dark:text-indigo-400/80">Connectez-vous pour gérer vos courses, pointer votre présence et suivre vos revenus.</p>
            </div>
          )}
          {selectedRole === 'admin' && (
            <div className="text-left bg-purple-50 dark:bg-purple-900/20 p-4 rounded-xl border border-purple-100 dark:border-purple-800/30">
              <h3 className="font-semibold text-purple-900 dark:text-purple-300 mb-1">Espace Administrateur</h3>
              <p className="text-sm text-purple-700 dark:text-purple-400/80">Gérez votre flotte, assignez des courses et suivez les performances de votre entreprise.</p>
            </div>
          )}
          {selectedRole === 'superadmin' && (
            <div className="text-left bg-rose-50 dark:bg-rose-900/20 p-4 rounded-xl border border-rose-100 dark:border-rose-800/30">
              <h3 className="font-semibold text-rose-900 dark:text-rose-300 mb-1">Espace Super Admin</h3>
              <p className="text-sm text-rose-700 dark:text-rose-400/80">Administration globale de la plateforme, gestion des entreprises et des abonnements.</p>
            </div>
          )}
        </div>
        
        <button
          onClick={handleGoogleLogin}
          className="w-full flex items-center justify-center gap-3 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-white px-4 py-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium shadow-sm"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
          Continuer avec Google
        </button>
        
        <p className="mt-6 text-sm text-gray-400 dark:text-gray-500">
          L'accès dépendra des droits accordés à votre compte Google.
        </p>
      </div>
    </div>
  );
};
