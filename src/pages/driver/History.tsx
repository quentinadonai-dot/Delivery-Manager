import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { Delivery } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar, Filter, MapPin, User, DollarSign, Banknote, CreditCard } from 'lucide-react';

type TimeFilter = 'today' | 'week' | 'month' | 'all';

export const DriverHistory: React.FC = () => {
  const { userData } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('today');

  useEffect(() => {
    if (!userData) return;

    let q = query(
      collection(db, 'deliveries'),
      where('driverId', '==', userData.uid),
      orderBy('createdAt', 'desc')
    );

    const now = new Date();
    if (timeFilter === 'today') {
      q = query(q, where('createdAt', '>=', startOfDay(now)), where('createdAt', '<=', endOfDay(now)));
    } else if (timeFilter === 'week') {
      q = query(q, where('createdAt', '>=', startOfWeek(now, { weekStartsOn: 1 })), where('createdAt', '<=', endOfWeek(now, { weekStartsOn: 1 })));
    } else if (timeFilter === 'month') {
      q = query(q, where('createdAt', '>=', startOfMonth(now)), where('createdAt', '<=', endOfMonth(now)));
    }

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Delivery));
      setDeliveries(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'deliveries');
    });

    return () => unsubscribe();
  }, [userData, timeFilter]);

  const totalEarnings = deliveries.reduce((sum, d) => sum + d.price, 0);

  return (
    <div className="space-y-6">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Historique des livraisons</h1>
          <p className="text-gray-500 dark:text-gray-400">Consultez vos livraisons passées</p>
        </div>
        
        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 transition-colors">
          <Filter className="w-4 h-4 text-gray-400 dark:text-gray-500 ml-2" />
          <select
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
            className="bg-transparent border-none text-sm font-medium text-gray-700 dark:text-gray-300 focus:ring-0 py-1.5 pr-8 cursor-pointer"
          >
            <option value="today">Aujourd'hui</option>
            <option value="week">Cette semaine</option>
            <option value="month">Ce mois-ci</option>
            <option value="all">Tout</option>
          </select>
        </div>
      </header>

      {/* Summary Card */}
      <div className="bg-indigo-600 dark:bg-indigo-700 rounded-2xl p-6 text-white shadow-md flex items-center justify-between transition-colors">
        <div>
          <p className="text-indigo-100 dark:text-indigo-200 text-sm font-medium uppercase tracking-wider mb-1">Total sur la période</p>
          <p className="text-3xl font-bold">{totalEarnings.toFixed(2)} FCFA</p>
        </div>
        <div className="text-right">
          <p className="text-indigo-100 dark:text-indigo-200 text-sm font-medium uppercase tracking-wider mb-1">Livraisons</p>
          <p className="text-3xl font-bold">{deliveries.length}</p>
        </div>
      </div>

      {/* List */}
      <div className="space-y-4">
        {loading ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">Chargement...</div>
        ) : deliveries.length === 0 ? (
          <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 border-dashed transition-colors">
            <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-400 font-medium">Aucune livraison trouvée pour cette période</p>
          </div>
        ) : (
          deliveries.map((delivery) => (
            <div key={delivery.id} className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-900 dark:text-white font-medium">
                  <User className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                  {delivery.clientName}
                </div>
                <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 text-sm">
                  <MapPin className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                  {delivery.address}
                </div>
                <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400 text-xs">
                  <Calendar className="w-3 h-3 text-gray-400 dark:text-gray-500" />
                  {delivery.createdAt ? format(delivery.createdAt.toDate(), "d MMMM yyyy 'à' HH:mm", { locale: fr }) : 'En cours...'}
                </div>
              </div>
              
              <div className="flex items-center justify-between md:flex-col md:items-end gap-2 pt-4 border-t border-gray-100 dark:border-gray-700 md:border-t-0 md:pt-0">
                <div className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-1">
                  {delivery.price.toFixed(2)} FCFA
                </div>
                <div className={`px-3 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 ${
                  delivery.paymentMethod === 'cash' ? 'bg-emerald-50 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300' : 'bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                }`}>
                  {delivery.paymentMethod === 'cash' ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                  {delivery.paymentMethod === 'cash' ? 'Espèces' : 'Mobile'}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
