import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../firebase';
import { collection, addDoc, serverTimestamp, query, where, onSnapshot, orderBy, getDocs, updateDoc, doc } from 'firebase/firestore';
import { Delivery, Attendance, Tour, Expense } from '../../types';
import { handleFirestoreError, OperationType } from '../../utils/errorHandling';
import { startOfDay, endOfDay, format } from 'date-fns';
import { Plus, MapPin, User, DollarSign, CreditCard, Banknote, PackageCheck, Clock, Navigation, Receipt, CheckCircle, Calendar, TrendingUp, AlertTriangle } from 'lucide-react';

export const DriverDashboard: React.FC = () => {
  const { userData } = useAuth();
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [attendance, setAttendance] = useState<Attendance | null>(null);
  const [activeTour, setActiveTour] = useState<Tour | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Period Stats State
  const [startDate, setStartDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [periodDeliveries, setPeriodDeliveries] = useState<Delivery[]>([]);
  const [periodTours, setPeriodTours] = useState<Tour[]>([]);
  const [periodExpenses, setPeriodExpenses] = useState<Expense[]>([]);

  // Form state
  const [clientName, setClientName] = useState('');
  const [address, setAddress] = useState('');
  const [price, setPrice] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'mopay'>('cash');
  const [withDeliveryFee, setWithDeliveryFee] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Expense form
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseDesc, setExpenseDesc] = useState('');

  useEffect(() => {
    if (!userData || !userData.businessId) return;

    const todayStart = startOfDay(new Date());
    const todayEnd = endOfDay(new Date());
    const todayStr = format(new Date(), 'yyyy-MM-dd');

    // Fetch Deliveries
    const qDeliveries = query(
      collection(db, 'deliveries'),
      where('driverId', '==', userData.uid),
      where('createdAt', '>=', todayStart),
      where('createdAt', '<=', todayEnd),
      orderBy('createdAt', 'desc')
    );

    const unsubDeliveries = onSnapshot(qDeliveries, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Delivery));
      setDeliveries(data);
    });

    // Fetch Attendance
    const qAttendance = query(
      collection(db, 'attendances'),
      where('driverId', '==', userData.uid),
      where('date', '==', todayStr)
    );

    const unsubAttendance = onSnapshot(qAttendance, (snapshot) => {
      if (!snapshot.empty) {
        setAttendance({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Attendance);
      } else {
        setAttendance(null);
      }
    });

    // Fetch Active Tour
    const qTour = query(
      collection(db, 'tours'),
      where('driverId', '==', userData.uid),
      where('status', '==', 'active')
    );

    const unsubTour = onSnapshot(qTour, (snapshot) => {
      if (!snapshot.empty) {
        setActiveTour({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Tour);
      } else {
        setActiveTour(null);
      }
    });

    // Fetch Expenses
    const qExpenses = query(
      collection(db, 'expenses'),
      where('driverId', '==', userData.uid),
      where('date', '>=', todayStart),
      where('date', '<=', todayEnd)
    );

    const unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
      setExpenses(data);
      setLoading(false);
    });

    return () => {
      unsubDeliveries();
      unsubAttendance();
      unsubTour();
      unsubExpenses();
    };
  }, [userData]);

  // Fetch Period Stats
  useEffect(() => {
    if (!userData || !userData.businessId || !startDate || !endDate) return;

    const start = startOfDay(new Date(startDate));
    const end = endOfDay(new Date(endDate));

    const qPeriodDeliveries = query(
      collection(db, 'deliveries'),
      where('driverId', '==', userData.uid),
      where('createdAt', '>=', start),
      where('createdAt', '<=', end)
    );

    const unsubPeriodDeliveries = onSnapshot(qPeriodDeliveries, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Delivery));
      setPeriodDeliveries(data);
    });

    const qPeriodTours = query(
      collection(db, 'tours'),
      where('driverId', '==', userData.uid),
      where('startTime', '>=', start),
      where('startTime', '<=', end)
    );

    const unsubPeriodTours = onSnapshot(qPeriodTours, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Tour));
      setPeriodTours(data);
    });

    const qPeriodExpenses = query(
      collection(db, 'expenses'),
      where('driverId', '==', userData.uid),
      where('date', '>=', start),
      where('date', '<=', end)
    );

    const unsubPeriodExpenses = onSnapshot(qPeriodExpenses, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
      setPeriodExpenses(data);
    });

    return () => {
      unsubPeriodDeliveries();
      unsubPeriodTours();
      unsubPeriodExpenses();
    };
  }, [userData, startDate, endDate]);

  const handleClockIn = async () => {
    if (!userData || !userData.businessId) return;
    
    // Check time (must be after 5:50 AM)
    const now = new Date();
    const minTime = new Date();
    minTime.setHours(5, 50, 0, 0);
    
    if (now < minTime) {
      alert("Le pointage n'est autorisé qu'à partir de 5h50.");
      return;
    }

    try {
      // Get current attendances for today to determine position
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const q = query(
        collection(db, 'attendances'),
        where('businessId', '==', userData.businessId),
        where('date', '==', todayStr)
      );
      const snapshot = await getDocs(q);
      const position = snapshot.size + 1;

      // Get location if possible
      let location = null;
      if (navigator.geolocation) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject);
          });
          location = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        } catch (e) {
          console.warn("Location not available");
        }
      }

      await addDoc(collection(db, 'attendances'), {
        businessId: userData.businessId,
        driverId: userData.uid,
        driverName: userData.name,
        date: todayStr,
        arrivalTime: serverTimestamp(),
        position,
        location
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'attendances');
    }
  };

  const handleStartTour = async (type: 'tour' | 'quick_delivery') => {
    if (!userData || !userData.businessId) return;
    try {
      await addDoc(collection(db, 'tours'), {
        businessId: userData.businessId,
        driverId: userData.uid,
        driverName: userData.name,
        startTime: serverTimestamp(),
        status: 'active',
        type
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'tours');
    }
  };

  const handleEndTour = async () => {
    if (!activeTour?.id) return;
    try {
      await updateDoc(doc(db, 'tours', activeTour.id), {
        endTime: serverTimestamp(),
        status: 'closed'
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `tours/${activeTour.id}`);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData || !userData.businessId || !expenseAmount || !expenseDesc) return;
    try {
      await addDoc(collection(db, 'expenses'), {
        businessId: userData.businessId,
        driverId: userData.uid,
        amount: parseFloat(expenseAmount),
        description: expenseDesc,
        date: serverTimestamp()
      });
      setExpenseAmount('');
      setExpenseDesc('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'expenses');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userData || !userData.businessId || !clientName || !address || !price) return;

    setIsSubmitting(true);
    try {
      const newDelivery: Delivery = {
        businessId: userData.businessId,
        driverId: userData.uid,
        driverName: userData.name,
        clientName,
        address,
        price: parseFloat(price),
        paymentMethod,
        withDeliveryFee,
        status: 'pending',
        tourId: activeTour?.id || '',
        reconciled: false,
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'deliveries'), newDelivery);
      
      await addDoc(collection(db, 'notifications'), {
        businessId: userData.businessId,
        title: 'Nouvelle livraison',
        message: `${userData.name} a ajouté une livraison pour ${clientName} (${parseFloat(price).toFixed(2)} FCFA).`,
        type: 'new_delivery',
        read: false,
        createdAt: serverTimestamp(),
        link: '/admin/history'
      });
      
      setClientName('');
      setAddress('');
      setPrice('');
      setPaymentMethod('cash');
      setWithDeliveryFee(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'deliveries');
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalEarnings = deliveries.reduce((sum, d) => sum + d.price, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
  const netEarnings = totalEarnings - totalExpenses;

  const periodTotalEarnings = periodDeliveries.reduce((sum, d) => sum + d.price, 0);
  const periodTotalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
  const periodNetEarnings = periodTotalEarnings - periodTotalExpenses;

  if (!userData?.businessId) {
    return (
      <div className="p-8 text-center bg-amber-50 dark:bg-amber-900/20 rounded-2xl border border-amber-200 dark:border-amber-800/30 transition-colors">
        <h2 className="text-xl font-bold text-amber-800 dark:text-amber-300 mb-2">Compte en attente</h2>
        <p className="text-amber-700 dark:text-amber-400/80">Votre compte n'est pas encore assigné à une entreprise. Veuillez contacter votre administrateur.</p>
      </div>
    );
  }

  const isTrialActive = userData.trialEndsAt && userData.trialEndsAt.toDate() > new Date();
  const isSubscriptionActive = userData.subscriptionStatus === 'active' || userData.subscriptionStatus === 'exempt' || isTrialActive;

  return (
    <div className="space-y-6">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bonjour, {userData?.name}</h1>
        <p className="text-gray-500 dark:text-gray-400">Voici votre résumé d'aujourd'hui</p>
      </header>

      {!isSubscriptionActive && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/30 rounded-2xl p-6 flex items-start gap-4 transition-colors">
          <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400 flex-shrink-0 mt-1" />
          <div>
            <h3 className="text-lg font-bold text-red-900 dark:text-red-300">Abonnement inactif</h3>
            <p className="text-red-700 dark:text-red-400/80 mt-1">
              Votre période d'essai est terminée et votre abonnement mensuel de 5000 FCFA n'est pas à jour. Les fonctionnalités de l'application sont bloquées.
              Veuillez contacter votre administrateur pour régulariser votre situation.
            </p>
          </div>
        </div>
      )}

      {isSubscriptionActive && (
        <>
          {/* Clock In Section */}
          {!attendance ? (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-indigo-100 dark:border-indigo-900/50 text-center">
          <Clock className="w-12 h-12 text-indigo-500 dark:text-indigo-400 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Pointer votre présence</h2>
          <p className="text-gray-500 dark:text-gray-400 mb-4 text-sm">Disponible à partir de 5h50</p>
          <button
            onClick={handleClockIn}
            className="px-6 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition-colors"
          >
            Je suis présent
          </button>
        </div>
      ) : (
        <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-2xl border border-emerald-100 dark:border-emerald-800/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-100 dark:bg-emerald-800/50 rounded-full flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="font-medium text-emerald-900 dark:text-emerald-300">Présence validée</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-400/80">Position d'arrivée : {attendance.position}</p>
            </div>
          </div>
        </div>
      )}

      {/* Tour Management */}
      {attendance && (
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
            <Navigation className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Gestion des tours
          </h2>
          {!activeTour ? (
            <div className="flex gap-4">
              <button
                onClick={() => handleStartTour('tour')}
                className="flex-1 py-3 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-medium rounded-xl hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
              >
                Démarrer un tour
              </button>
              <button
                onClick={() => handleStartTour('quick_delivery')}
                className="flex-1 py-3 bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 font-medium rounded-xl hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors"
              >
                Livraison rapide
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between bg-indigo-50 dark:bg-indigo-900/20 p-4 rounded-xl border border-indigo-100 dark:border-indigo-800/30">
              <div>
                <p className="font-medium text-indigo-900 dark:text-indigo-300">
                  {activeTour.type === 'tour' ? 'Tour en cours' : 'Livraison rapide en cours'}
                </p>
                <p className="text-sm text-indigo-700 dark:text-indigo-400/80">
                  Démarré à {activeTour.startTime?.toDate().toLocaleTimeString()}
                </p>
              </div>
              <button
                onClick={handleEndTour}
                className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Terminer
              </button>
            </div>
          )}
        </div>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
          <Receipt className="w-6 h-6 text-red-500 dark:text-red-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Dépenses</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalExpenses} F</p>
        </div>
        <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col items-center justify-center text-center transition-colors">
          <Banknote className="w-6 h-6 text-blue-500 dark:text-blue-400 mb-2" />
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Net</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">{netEarnings} F</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Add Delivery Form */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
          <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              <Plus className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              Ajouter une livraison
            </h2>
          </div>
          <form onSubmit={handleSubmit} className="p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Nom du client</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User className="h-5 w-5 text-gray-400 dark:text-gray-500" />
                </div>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                  placeholder="Jean Dupont"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Adresse de livraison</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <MapPin className="h-5 w-5 text-gray-400 dark:text-gray-500" />
                </div>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                  placeholder="Quartier, Rue..."
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Prix (FCFA)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <DollarSign className="h-5 w-5 text-gray-400 dark:text-gray-500" />
                  </div>
                  <input
                    type="number"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
                    placeholder="5000"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Paiement</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                >
                  <option value="cash">Espèces</option>
                  <option value="momo">Mobile Money (Momo)</option>
                  <option value="mopay">Moov Money (Mopay)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2">
              <input
                type="checkbox"
                id="withDeliveryFee"
                checked={withDeliveryFee}
                onChange={(e) => setWithDeliveryFee(e.target.checked)}
                className="w-4 h-4 text-indigo-600 border-gray-300 dark:border-gray-600 rounded focus:ring-indigo-500 dark:bg-gray-700"
              />
              <label htmlFor="withDeliveryFee" className="text-sm text-gray-700 dark:text-gray-300">
                Avec frais de livraison
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !activeTour}
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors mt-4"
            >
              {!activeTour ? 'Démarrez un tour d\'abord' : isSubmitting ? 'Ajout en cours...' : 'Valider la livraison'}
            </button>
          </form>
        </div>

        <div className="space-y-6">
          {/* Add Expense Form */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden p-4 transition-colors">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Ajouter une dépense (Carburant, etc.)</h2>
            <form onSubmit={handleAddExpense} className="flex gap-2">
              <input
                type="text"
                required
                value={expenseDesc}
                onChange={(e) => setExpenseDesc(e.target.value)}
                placeholder="Description"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
              />
              <input
                type="number"
                required
                min="0"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                placeholder="Montant (FCFA)"
                className="w-32 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
              />
              <button type="submit" className="px-4 py-2 bg-gray-900 dark:bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-800 dark:hover:bg-gray-600 transition-colors">
                Ajouter
              </button>
            </form>
          </div>

          {/* Period Stats */}
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden transition-colors">
            <div className="p-4 border-b border-gray-100 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                Statistiques sur une période
              </h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Date de début</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Date de fin</label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-indigo-500 focus:border-indigo-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl border border-gray-100 dark:border-gray-600">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">Tours effectués</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{periodTours.length}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl border border-gray-100 dark:border-gray-600">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">Livraisons</p>
                  <p className="text-xl font-bold text-gray-900 dark:text-white">{periodDeliveries.length}</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl border border-gray-100 dark:border-gray-600">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">CA Brut</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">{periodTotalEarnings} F</p>
                </div>
                <div className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-xl border border-gray-100 dark:border-gray-600">
                  <p className="text-xs text-gray-500 dark:text-gray-400 uppercase">Net</p>
                  <p className="text-xl font-bold text-blue-600 dark:text-blue-400">{periodNetEarnings} F</p>
                </div>
              </div>

              {periodDeliveries.length > 0 && (
                <div className="mt-6">
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Évolution des commandes</h3>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                    {periodDeliveries.map(delivery => (
                      <div key={delivery.id} className="bg-gray-50 dark:bg-gray-700/50 p-3 rounded-lg border border-gray-100 dark:border-gray-600 text-sm flex justify-between items-center transition-colors">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{delivery.clientName}</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{delivery.address}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-emerald-600 dark:text-emerald-400">{delivery.price} F</p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">{delivery.createdAt?.toDate().toLocaleDateString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
