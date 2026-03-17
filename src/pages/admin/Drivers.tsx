import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp, where } from 'firebase/firestore';
import { User } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { Users, CheckCircle, XCircle, Trash2, Shield, Truck, Clock, CreditCard } from 'lucide-react';

export const AdminDrivers: React.FC = () => {
  const { userData } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userData || !userData.businessId) return;

    const q = query(
      collection(db, 'users'),
      where('businessId', '==', userData.businessId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as User));
      setUsers(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'users');
    });

    return () => unsubscribe();
  }, [userData]);

  const handleUpdateRole = async (userId: string, newRole: 'admin' | 'driver' | 'pending', userName: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { role: newRole });
      
      // Notify admins of role change
      let roleName = newRole === 'driver' ? 'livreur' : newRole === 'admin' ? 'administrateur' : 'en attente';
      await addDoc(collection(db, 'notifications'), {
        businessId: userData?.businessId,
        title: 'Changement de statut',
        message: `Le statut de ${userName} a été modifié en "${roleName}".`,
        type: 'status_change',
        read: false,
        createdAt: serverTimestamp(),
        link: '/admin/drivers'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cet utilisateur ?')) {
      try {
        await deleteDoc(doc(db, 'users', userId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `users/${userId}`);
      }
    }
  };

  const handleUpdateSubscription = async (userId: string, status: 'active' | 'inactive' | 'exempt') => {
    try {
      await updateDoc(doc(db, 'users', userId), { subscriptionStatus: status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'admin': return <Shield className="w-4 h-4 text-purple-600" />;
      case 'driver': return <Truck className="w-4 h-4 text-indigo-600" />;
      case 'pending': return <Clock className="w-4 h-4 text-amber-600" />;
      default: return null;
    }
  };

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'admin': return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 dark:bg-purple-900/50 text-purple-800 dark:text-purple-300 flex items-center gap-1.5 w-fit">{getRoleIcon(role)} Admin</span>;
      case 'driver': return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5 w-fit">{getRoleIcon(role)} Livreur</span>;
      case 'pending': return <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300 flex items-center gap-1.5 w-fit">{getRoleIcon(role)} En attente</span>;
      default: return null;
    }
  };

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Gestion des utilisateurs</h1>
        <p className="text-gray-500 dark:text-gray-400">Gérez les livreurs et les abonnements</p>
      </header>

      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Liste des utilisateurs
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                <th className="p-4 font-medium">Nom</th>
                <th className="p-4 font-medium">Email</th>
                <th className="p-4 font-medium">Rôle</th>
                <th className="p-4 font-medium">Abonnement (5000 FCFA)</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">Chargement...</td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-500 dark:text-gray-400">Aucun utilisateur trouvé.</td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.uid} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="p-4">
                      <div className="font-medium text-gray-900 dark:text-white">{user.name}</div>
                    </td>
                    <td className="p-4 text-gray-500 dark:text-gray-400 text-sm">{user.email}</td>
                    <td className="p-4">{getRoleBadge(user.role)}</td>
                    <td className="p-4">
                      {user.role === 'driver' ? (
                        <select
                          value={user.subscriptionStatus || 'inactive'}
                          onChange={(e) => handleUpdateSubscription(user.uid, e.target.value as any)}
                          className={`text-sm border-gray-300 dark:border-gray-600 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 ${
                            user.subscriptionStatus === 'active' ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/50' :
                            user.subscriptionStatus === 'exempt' ? 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/50' :
                            'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/50'
                          }`}
                        >
                          <option value="active">Actif</option>
                          <option value="inactive">Inactif</option>
                          <option value="exempt">Exempté</option>
                        </select>
                      ) : (
                        <span className="text-gray-400 text-sm">-</span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {user.role === 'pending' && (
                          <button
                            onClick={() => handleUpdateRole(user.uid, 'driver', user.name)}
                            className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/50 rounded-lg transition-colors"
                            title="Approuver comme livreur"
                          >
                            <CheckCircle className="w-5 h-5" />
                          </button>
                        )}
                        {user.role === 'driver' && (
                          <button
                            onClick={() => handleUpdateRole(user.uid, 'pending', user.name)}
                            className="p-1.5 text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/50 rounded-lg transition-colors"
                            title="Rétrograder en attente"
                          >
                            <XCircle className="w-5 h-5" />
                          </button>
                        )}
                        {user.uid !== userData?.uid && (
                          <button
                            onClick={() => handleDeleteUser(user.uid)}
                            className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/50 rounded-lg transition-colors"
                            title="Supprimer l'utilisateur"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
