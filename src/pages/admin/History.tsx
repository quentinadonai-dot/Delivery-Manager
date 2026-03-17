import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { Delivery, User } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { format, startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar, Filter, MapPin, User as UserIcon, DollarSign, Banknote, CreditCard, Truck, List, Map as MapIcon } from 'lucide-react';
import { DeliveryMap } from '../../components/DeliveryMap';

type TimeFilter = 'today' | 'week' | 'month' | 'all';
type ViewMode = 'list' | 'map';

export const AdminHistory: React.FC = () => {
  const { userData } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [drivers, setDrivers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('today');
  const [selectedDriver, setSelectedDriver] = useState<string>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  useEffect(() => {
    if (!userData) return;

    // Fetch drivers for filter
    const qDrivers = query(collection(db, 'users'), where('role', '==', 'driver'));
    const unsubDrivers = onSnapshot(qDrivers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as User));
      setDrivers(data);
    });

    // Fetch deliveries
    let q = query(collection(db, 'deliveries'), orderBy('createdAt', 'desc'));

    const now = new Date();
    if (timeFilter === 'today') {
      q = query(q, where('createdAt', '>=', startOfDay(now)), where('createdAt', '<=', endOfDay(now)));
    } else if (timeFilter === 'week') {
      q = query(q, where('createdAt', '>=', startOfWeek(now, { weekStartsOn: 1 })), where('createdAt', '<=', endOfWeek(now, { weekStartsOn: 1 })));
    } else if (timeFilter === 'month') {
      q = query(q, where('createdAt', '>=', startOfMonth(now)), where('createdAt', '<=', endOfMonth(now)));
    }

    const unsubDeliveries = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Delivery));
      setDeliveries(data);
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, 'deliveries');
    });

    return () => {
      unsubDrivers();
      unsubDeliveries();
    };
  }, [userData, timeFilter]);

  const filteredDeliveries = selectedDriver === 'all' 
    ? deliveries 
    : deliveries.filter(d => d.driverId === selectedDriver);

  const totalEarnings = filteredDeliveries.reduce((sum, d) => sum + d.price, 0);

  // Group deliveries by driver for aggregated stats
  const deliveriesByDriver = filteredDeliveries.reduce((acc, delivery) => {
    if (!acc[delivery.driverId]) {
      acc[delivery.driverId] = { name: delivery.driverName, count: 0, total: 0 };
    }
    acc[delivery.driverId].count += 1;
    acc[delivery.driverId].total += delivery.price;
    return acc;
  }, {} as Record<string, { name: string, count: number, total: number }>);

  const aggregatedStats = (Object.values(deliveriesByDriver) as { name: string, count: number, total: number }[])
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Historique global</h1>
          <p className="text-gray-500 dark:text-gray-400">Consultez toutes les livraisons</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-center gap-2">
          <div className="flex items-center bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-full sm:w-auto transition-colors">
            <button
              onClick={() => setViewMode('list')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                viewMode === 'list' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              <List className="w-4 h-4" />
              Liste
            </button>
            <button
              onClick={() => setViewMode('map')}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                viewMode === 'map' ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-sm' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              Carte
            </button>
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 w-full sm:w-auto transition-colors">
            <Truck className="w-4 h-4 text-gray-400 dark:text-gray-500 ml-2" />
            <select
              value={selectedDriver}
              onChange={(e) => setSelectedDriver(e.target.value)}
              className="bg-transparent border-none text-sm font-medium text-gray-700 dark:text-gray-300 focus:ring-0 py-1.5 pr-8 cursor-pointer w-full"
            >
              <option value="all">Tous les livreurs</option>
              {drivers.map(driver => (
                <option key={driver.uid} value={driver.uid}>{driver.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-gray-800 p-1 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 w-full sm:w-auto transition-colors">
            <Filter className="w-4 h-4 text-gray-400 dark:text-gray-500 ml-2" />
            <select
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as TimeFilter)}
              className="bg-transparent border-none text-sm font-medium text-gray-700 dark:text-gray-300 focus:ring-0 py-1.5 pr-8 cursor-pointer w-full"
            >
              <option value="today">Aujourd'hui</option>
              <option value="week">Cette semaine</option>
              <option value="month">Ce mois-ci</option>
              <option value="all">Tout</option>
            </select>
          </div>
        </div>
      </header>

      {/* Summary Card */}
      <div className="bg-indigo-600 rounded-2xl p-6 text-white shadow-md flex items-center justify-between">
        <div>
          <p className="text-indigo-100 text-sm font-medium uppercase tracking-wider mb-1">Chiffre d'affaires</p>
          <p className="text-3xl font-bold">{totalEarnings.toFixed(2)} FCFA</p>
        </div>
        <div className="text-right">
          <p className="text-indigo-100 text-sm font-medium uppercase tracking-wider mb-1">Livraisons</p>
          <p className="text-3xl font-bold">{filteredDeliveries.length}</p>
        </div>
      </div>

      {/* Aggregated Stats */}
      {aggregatedStats.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Truck className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Statistiques par livreur
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                  <th className="p-4 font-medium">Livreur</th>
                  <th className="p-4 font-medium text-right">Livraisons</th>
                  <th className="p-4 font-medium text-right">Chiffre d'affaires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {aggregatedStats.map((stat, index) => (
                  <tr key={index} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="p-4">
                      <div className="font-medium text-gray-900 dark:text-white">{stat.name}</div>
                    </td>
                    <td className="p-4 text-right font-medium text-gray-900 dark:text-white">{stat.count}</td>
                    <td className="p-4 text-right font-bold text-emerald-600 dark:text-emerald-400">{stat.total.toFixed(2)} FCFA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Content */}
      {viewMode === 'map' ? (
        <div className="mt-6">
          <DeliveryMap deliveries={filteredDeliveries} />
        </div>
      ) : (
        <div className="space-y-4 mt-6">
          {loading ? (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">Chargement...</div>
          ) : filteredDeliveries.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 border-dashed transition-colors">
              <Calendar className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">Aucune livraison trouvée pour ces critères</p>
            </div>
          ) : (
            filteredDeliveries.map((delivery) => (
              <div key={delivery.id} className="bg-white dark:bg-gray-800 p-5 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 font-semibold text-sm bg-indigo-50 dark:bg-indigo-900/50 w-fit px-2 py-1 rounded-lg">
                    <Truck className="w-4 h-4" />
                    {delivery.driverName}
                  </div>
                  <div className="flex items-center gap-2 text-gray-900 dark:text-white font-medium">
                    <UserIcon className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                    {delivery.clientName}
                  </div>
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-400 text-sm">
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
      )}
    </div>
  );
};
