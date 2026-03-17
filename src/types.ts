export type Role = 'superadmin' | 'admin' | 'driver' | 'pending';

export interface User {
  uid: string;
  name: string;
  email: string;
  role: Role;
  businessId?: string;
  subscriptionStatus?: 'active' | 'inactive' | 'exempt';
  trialEndsAt?: any; // Firestore Timestamp
  createdAt: any; // Firestore Timestamp
}

export interface Business {
  id?: string;
  name: string;
  adminId: string;
  subscriptionStatus: 'active' | 'inactive' | 'exempt';
  trialEndsAt?: any; // Firestore Timestamp
  createdAt: any;
}

export interface Delivery {
  id?: string;
  businessId?: string;
  driverId: string;
  driverName: string;
  clientName: string;
  address: string;
  price: number;
  deliveryFee?: number;
  paymentMethod: 'cash' | 'momo' | 'mopay';
  withDeliveryFee: boolean;
  status: 'pending' | 'assigned' | 'delivered';
  tourId?: string;
  reconciled: boolean;
  createdAt: any; // Firestore Timestamp
}

export interface Tour {
  id?: string;
  businessId: string;
  driverId: string;
  driverName: string;
  startTime: any;
  endTime?: any;
  status: 'active' | 'closed';
  type: 'tour' | 'quick_delivery';
}

export interface Attendance {
  id?: string;
  businessId: string;
  driverId: string;
  driverName: string;
  date: string; // YYYY-MM-DD
  arrivalTime: any;
  position: number;
  location?: { lat: number; lng: number };
}

export interface Expense {
  id?: string;
  businessId: string;
  driverId: string;
  amount: number;
  description: string;
  date: any;
}

export interface Notification {
  id?: string;
  businessId?: string;
  title: string;
  message: string;
  type: 'new_delivery' | 'new_user' | 'status_change';
  read: boolean;
  createdAt: any; // Firestore Timestamp
  link?: string;
}
