import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, query, where, onSnapshot, orderBy, addDoc, serverTimestamp, updateDoc, doc } from 'firebase/firestore';
import { Delivery, User, Tour, Attendance } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { startOfDay, endOfDay, format } from 'date-fns';
import { Users, PackageCheck, DollarSign, TrendingUp, Navigation, Clock, MapPin, Send, AlertTriangle } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const { userData } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [drivers, setDrivers] = useState<User[]>([]);
  const [tours, setTours] = useState<Tour[]>([]);
  const [attendances, setAttendances] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  // Assignment form
  const [selectedDriver, setSelectedDriver] = useState('');
  const [assignClientName, setAssignClientName] = useState('');
  const [assignAddress, setAssignAddress] = useState('');
  const [assignPrice, setAssignPrice] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);

  useEffect(() => {
    if (!userData || !userData.businessId) return;

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    const qDeliveries = query(
      collection(db, 'deliveries'),
      where('businessId', '==', userData.businessId),
      where('createdAt', '>=', todayStart),
      where('createdAt', '<=', todayEnd),
      orderBy('createdAt', 'desc')
    );

    const unsubDeliveries = onSnapshot(qDeliveries, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Delivery));
      setDeliveries(data);
    });

    const qDrivers = query(
      collection(db, 'users'),
      where('businessId', '==', userData.businessId),
      where('role', '==', 'driver')
    );

    const unsubDrivers = onSnapshot(qDrivers, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as User));
      setDrivers(data);
    });

    const qTours = query(
      collection(db, 'tours'),
      where('businessId', '==', userData.businessId),
      where('startTime', '>=', todayStart),
      where('startTime', '<=', todayEnd)
    );

    const unsubTours = onSnapshot(qTours, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tour));
      setTours(data);
    });

    const qAttendances = query(
      collection(db, 'attendances'),
      where('businessId', '==', userData.businessId),
      where('date', '==', todayStr),
      orderBy('position', 'asc')
    );

    const unsubAttendances = onSnapshot(qAttendances, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Attendance));
      setAttendances(data);
      setLoading(false);
    });

    return () => {
      unsubDeliveries();
      unsubDrivers();
      unsubTours();
      unsubAttendances();
    };
  }, [userData]);

  const handleAssignOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData || !userData.businessId || !selectedDriver || !assignClientName || !assignAddress || !assignPrice) return;

    setIsAssigning(true);
    try {
      const driver = drivers.find(d => d.uid === selectedDriver);
      if (!driver) return;

      const newDelivery: Delivery = {
        businessId: userData.businessId,
        driverId: driver.uid,
        driverName: driver.name,
        clientName: assignClientName,
        address: assignAddress,
        price: parseFloat(assignPrice),
        paymentMethod: 'cash',
        withDeliveryFee: true,
        status: 'assigned',
        reconciled: false,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'deliveries'), newDelivery);
      
      setAssignClientName('');
      setAssignAddress('');
      setAssignPrice('');
      setSelectedDriver('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'deliveries');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleMarkReconciled = async (driverId: string) => {
    if (!window.confirm('Marquer toutes les livraisons de ce livreur comme "Fait le point" pour aujourd\'hui ?')) return;
    
    try {
      const driverDeliveries = deliveries.filter(d => d.driverId === driverId && !d.reconciled);
      for (const delivery of driverDeliveries) {
        if (delivery.id) {
          await updateDoc(doc(db, 'deliveries', delivery.id), { reconciled: true });
        }
      }
    } catch (error) {
      console.error("Error reconciling:", error);
    }
  };

  const handleForceStartTour = async (driverId: string, driverName: string, type: 'tour' | 'quick_delivery') => {
    if (!userData || !userData.businessId) return;
    try {
      await addDoc(collection(db, 'tours'), {
        businessId: userData.businessId,
        driverId,
        driverName,
        startTime: serverTimestamp(),
        status: 'active',
        type
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'tours');
    }
  };

  const totalEarnings = deliveries.reduce((sum, d) => sum + d.price, 0);

  // Group deliveries by driver
  const deliveriesByDriver = deliveries.reduce((acc, delivery) => {
    if (!acc[delivery.driverId]) {
      acc[delivery.driverId] = { name: delivery.driverName, count: 0, total: 0, reconciled: true };
    }
    acc[delivery.driverId].count += 1;
    acc[delivery.driverId].total += delivery.price;
    if (!delivery.reconciled) {
      acc[delivery.driverId].reconciled = false;
    }
    return acc;
  }, {} as Record<string, { name: string, count: number, total: number, reconciled: boolean }>);

  // Count tours by driver
  const toursByDriver = tours.reduce((acc, tour) => {
    if (!acc[tour.driverId]) {
      acc[tour.driverId] = 0;
    }
    acc[tour.driverId] += 1;
    return acc;
  }, {} as Record<string, number>);

  const activeDriversCount = new Set(attendances.map(a => a.driverId)).size;

  if (!userData?.businessId) {
    return (
      <div className="p-8 text-center bg-amber-50 rounded-2xl border border-amber-200">
        <h2 className="text-xl font-bold text-amber-800 mb-2">Compte non configuré</h2>
        <p className="text-amber-700">Veuillez contacter le super administrateur pour assigner votre compte à une entreprise.</p>
      </div>
    );
  }

  const isTrialActive = userData.trialEndsAt && userData.trialEndsAt.toDate() > new Date();
  const isSubscriptionActive = userData.subscriptionStatus === 'active' || userData.subscriptionStatus === 'exempt' || isTrialActive;

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tableau de bord</h1>
        <p className="text-gray-500 dark:text-gray-400">Vue d'ensemble de l'activité du jour</p>
      </header>

      {!isSubscriptionActive && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/30 rounded-2xl p-6 flex items-start gap-4 transition-colors">
          <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-1" />
          <div>
            <h3 className="text-lg font-bold text-red-900 dark:text-red-300">Abonnement inactif</h3>
            <p className="text-red-700 dark:text-red-400/80 mt-1">
              Votre période d'essai est terminée et votre abonnement mensuel de 10000 FCFA n'est pas à jour. Les fonctionnalités de l'application sont bloquées.
              Veuillez contacter le super administrateur pour régulariser votre situation.
            </p>
          </div>
        </div>
      )}

      {isSubscriptionActive && (
        <>
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center text-center transition-colors">
          <PackageCheck className="w-6 h-6 text-indigo-500 dark:text-indigo-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Livraisons</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{deliveries.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center text-center transition-colors">
          <DollarSign className="w-6 h-6 text-emerald-500 dark:text-emerald-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">CA Brut</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalEarnings} F</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center text-center transition-colors">
          <Users className="w-6 h-6 text-blue-500 dark:text-blue-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Présents</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeDriversCount} / {drivers.length}</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center text-center transition-colors">
          <Navigation className="w-6 h-6 text-amber-500 dark:text-amber-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Tours effectués</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{tours.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Attendances / Positions */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Pointages du jour
            </h2>
          </div>
          <div className="p-0">
            {attendances.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">Aucun livreur n'a pointé aujourd'hui.</div>
            ) : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                {attendances.map((attendance) => (
                  <li key={attendance.id} className="p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-sm">
                        {attendance.position}
                      </div>
                      <div>
                        <span className="font-medium text-gray-900 dark:text-white block">{attendance.driverName}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          Arrivé à {attendance.arrivalTime?.toDate().toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                    {attendance.location && (
                      <a 
                        href={`https://www.google.com/maps/search/?api=1&query=${attendance.location.lat},${attendance.location.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center gap-1 text-sm transition-colors"
                      >
                        <MapPin className="w-4 h-4" /> Voir position
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Assign Order */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Assigner une commande
            </h2>
          </div>
          <form onSubmit={handleAssignOrder} className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Livreur</label>
              <select
                required
                value={selectedDriver}
                onChange={(e) => setSelectedDriver(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              >
                <option value="" disabled>Sélectionner un livreur...</option>
                {drivers.map(d => (
                  <option key={d.uid} value={d.uid}>{d.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Client</label>
                <input
                  type="text"
                  required
                  value={assignClientName}
                  onChange={(e) => setAssignClientName(e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Prix (FCFA)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={assignPrice}
                  onChange={(e) => setAssignPrice(e.target.value)}
                  className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Adresse</label>
              <input
                type="text"
                required
                value={assignAddress}
                onChange={(e) => setAssignAddress(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              disabled={isAssigning}
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 transition-colors"
            >
              {isAssigning ? 'Assignation...' : 'Assigner la commande'}
            </button>
          </form>
        </div>
      </div>

      {/* Driver Performance & Reconciliation */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Suivi et Point (Aujourd'hui)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-gray-700/50 text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider border-b border-gray-100 dark:border-gray-700">
                <th className="p-4 font-medium">Livreur</th>
                <th className="p-4 font-medium">Tours</th>
                <th className="p-4 font-medium">Livraisons</th>
                <th className="p-4 font-medium">CA Brut</th>
                <th className="p-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {drivers.map((driver) => {
                const stats = deliveriesByDriver[driver.uid] || { count: 0, total: 0, reconciled: true };
                const tourCount = toursByDriver[driver.uid] || 0;
                
                return (
                  <tr key={driver.uid} className="hover:bg-gray-50/50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="p-4 font-medium text-gray-900 dark:text-white">{driver.name}</td>
                    <td className="p-4 text-gray-500 dark:text-gray-400">{tourCount}</td>
                    <td className="p-4 text-gray-500 dark:text-gray-400">{stats.count}</td>
                    <td className="p-4 font-bold text-emerald-600 dark:text-emerald-400">{stats.total} F</td>
                    <td className="p-4 text-right space-x-2">
                      <button
                        onClick={() => handleForceStartTour(driver.uid, driver.name, 'tour')}
                        className="px-3 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/50 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/80 transition-colors"
                      >
                        + Tour
                      </button>
                      <button
                        onClick={() => handleMarkReconciled(driver.uid)}
                        disabled={stats.count === 0 || stats.reconciled}
                        className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors ${
                          stats.count === 0 ? 'bg-gray-100 dark:bg-gray-700 text-gray-400 dark:text-gray-500' :
                          stats.reconciled ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300' : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 hover:bg-amber-200 dark:hover:bg-amber-900/80'
                        }`}
                      >
                        {stats.count === 0 ? 'Rien à pointer' : stats.reconciled ? 'Point fait' : 'Faire le point'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
