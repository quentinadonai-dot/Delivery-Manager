import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, addDoc, serverTimestamp } from 'firebase/firestore';
import { Business, User } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { Building2, Users, CheckCircle, XCircle, Trash2, Shield, Plus } from 'lucide-react';

export const SuperAdminDashboard: React.FC = () => {
  const { userData } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  // New business form
  const [newBusinessName, setNewBusinessName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!userData || userData.role !== 'superadmin') return;

    const qBusinesses = query(collection(db, 'businesses'));
    const unsubBusinesses = onSnapshot(qBusinesses, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Business));
      setBusinesses(data);
    });

    const qUsers = query(collection(db, 'users'));
    const unsubUsers = onSnapshot(qUsers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as User));
      setUsers(data);
      setLoading(false);
    });

    return () => {
      unsubBusinesses();
      unsubUsers();
    };
  }, [userData]);

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBusinessName || !newAdminEmail) return;

    setIsSubmitting(true);
    try {
      // 1. Create the business
      const trialEnd = new Date();
      trialEnd.setDate(trialEnd.getDate() + 3); // 3 days trial

      const businessRef = await addDoc(collection(db, 'businesses'), {
        name: newBusinessName,
        adminId: '', // Will be updated when the admin signs up
        subscriptionStatus: 'active',
        trialEndsAt: trialEnd,
        createdAt: serverTimestamp(),
      });

      // 2. Find if user exists
      const existingUser = users.find(u => u.email === newAdminEmail);
      if (existingUser) {
        await updateDoc(doc(db, 'users', existingUser.uid), {
          role: 'admin',
          businessId: businessRef.id
        });
        await updateDoc(doc(db, 'businesses', businessRef.id), {
          adminId: existingUser.uid
        });
      } else {
        // We can't create Auth users from client easily without Firebase Admin SDK.
        // So we just create a placeholder or wait for them to sign in.
        // For now, we'll just alert that the user needs to sign in first.
        alert("L'entreprise a été créée. Demandez à l'administrateur de se connecter avec " + newAdminEmail + " puis assignez-lui l'entreprise.");
      }

      setNewBusinessName('');
      setNewAdminEmail('');
    } catch (error) {
      console.error("Error creating business:", error);
      alert("Erreur lors de la création de l'entreprise.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateSubscription = async (businessId: string, status: 'active' | 'inactive' | 'exempt') => {
    try {
      await updateDoc(doc(db, 'businesses', businessId), { subscriptionStatus: status });
    } catch (error) {
      console.error("Error updating subscription:", error);
    }
  };

  const handleDeleteBusiness = async (businessId: string) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer cette entreprise ? Cela ne supprimera pas les utilisateurs associés.')) {
      try {
        await deleteDoc(doc(db, 'businesses', businessId));
      } catch (error) {
        console.error("Error deleting business:", error);
      }
    }
  };

  const handleAssignBusiness = async (userId: string, businessId: string) => {
    try {
      await updateDoc(doc(db, 'users', userId), { businessId, role: 'admin' });
      await updateDoc(doc(db, 'businesses', businessId), { adminId: userId });
    } catch (error) {
      console.error("Error assigning business:", error);
    }
  };

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Super Administration</h1>
        <p className="text-gray-500 dark:text-gray-400">Gérez les entreprises et les abonnements</p>
      </header>

      {/* Create Business Form */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden p-6 transition-colors">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2 mb-4">
          <Plus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          Nouvelle Entreprise
        </h2>
        <form onSubmit={handleCreateBusiness} className="flex flex-col sm:flex-row gap-4 items-end">
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nom de l'entreprise</label>
            <input
              type="text"
              required
              value={newBusinessName}
              onChange={(e) => setNewBusinessName(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              placeholder="Ex: Livraison Express"
            />
          </div>
          <div className="flex-1 w-full">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email de l'administrateur</label>
            <input
              type="email"
              required
              value={newAdminEmail}
              onChange={(e) => setNewAdminEmail(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              placeholder="admin@entreprise.com"
            />
          </div>
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full sm:w-auto flex justify-center py-2 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors"
          >
            {isSubmitting ? 'Création...' : 'Créer'}
          </button>
        </form>
      </div>

      {/* Businesses List */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Entreprises clientes
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                <th className="p-4 font-medium">Nom</th>
                <th className="p-4 font-medium">Admin ID</th>
                <th className="p-4 font-medium">Abonnement (10000 FCFA)</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-gray-500 dark:text-gray-400">Chargement...</td>
                </tr>
              ) : businesses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-gray-500 dark:text-gray-400">Aucune entreprise trouvée.</td>
                </tr>
              ) : (
                businesses.map((business) => (
                  <tr key={business.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="p-4 font-medium text-gray-900 dark:text-white">{business.name}</td>
                    <td className="p-4 text-gray-500 dark:text-gray-400 text-sm">
                      {business.adminId ? (
                        users.find(u => u.uid === business.adminId)?.email || business.adminId
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400">Non assigné</span>
                      )}
                    </td>
                    <td className="p-4">
                      <select
                        value={business.subscriptionStatus}
                        onChange={(e) => handleUpdateSubscription(business.id!, e.target.value as any)}
                        className="text-sm border-gray-300 dark:border-gray-600 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      >
                        <option value="active">Actif</option>
                        <option value="inactive">Inactif</option>
                        <option value="exempt">Exempté (Gratuit)</option>
                      </select>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDeleteBusiness(business.id!)}
                        className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/50 rounded-lg transition-colors"
                        title="Supprimer l'entreprise"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Users without Business */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Utilisateurs sans entreprise (Assigner comme Admin)
          </h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                <th className="p-4 font-medium">Email</th>
                <th className="p-4 font-medium">Rôle actuel</th>
                <th className="p-4 font-medium text-right">Assigner à</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {users.filter(u => !u.businessId && u.role !== 'superadmin').map((user) => (
                <tr key={user.uid} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                  <td className="p-4 text-gray-900 dark:text-white">{user.email}</td>
                  <td className="p-4 text-gray-500 dark:text-gray-400 text-sm">{user.role}</td>
                  <td className="p-4 text-right">
                    <select
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAssignBusiness(user.uid, e.target.value);
                        }
                      }}
                      className="text-sm border-gray-300 dark:border-gray-600 rounded-lg focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      defaultValue=""
                    >
                      <option value="" disabled>Sélectionner une entreprise...</option>
                      {businesses.map(b => (
                        <option key={b.id} value={b.id}>{b.name}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
