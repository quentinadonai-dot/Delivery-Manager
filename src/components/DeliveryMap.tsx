import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Delivery } from '../types';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { MapPin, Truck, Calendar, Banknote, CreditCard } from 'lucide-react';

// Fix Leaflet's default icon path issues in React/Vite
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface DeliveryMapProps {
  deliveries: Delivery[];
}

interface GeocodedDelivery extends Delivery {
  lat: number;
  lng: number;
}

export const DeliveryMap: React.FC<DeliveryMapProps> = ({ deliveries }) => {
  const [geocodedDeliveries, setGeocodedDeliveries] = useState<GeocodedDelivery[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    
    const geocodeAddresses = async () => {
      setLoading(true);
      const results: GeocodedDelivery[] = [];
      const cache = new Map<string, {lat: number, lng: number}>();

      for (const delivery of deliveries) {
        if (!isMounted) return;
        
        // Skip empty addresses
        if (!delivery.address || delivery.address.trim() === '') continue;

        if (cache.has(delivery.address)) {
          results.push({ ...delivery, ...cache.get(delivery.address)! });
          continue;
        }

        try {
          // Add a small delay to respect Nominatim usage policy (1 request/second)
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(delivery.address)}&limit=1`);
          const data = await response.json();
          
          if (data && data.length > 0) {
            const lat = parseFloat(data[0].lat);
            const lng = parseFloat(data[0].lon);
            cache.set(delivery.address, { lat, lng });
            results.push({ ...delivery, lat, lng });
          }
        } catch (error) {
          console.error("Geocoding error for address:", delivery.address, error);
        }
      }

      if (isMounted) {
        setGeocodedDeliveries(results);
        setLoading(false);
      }
    };

    if (deliveries.length > 0) {
      geocodeAddresses();
    } else {
      setGeocodedDeliveries([]);
      setLoading(false);
    }

    return () => {
      isMounted = false;
    };
  }, [deliveries]);

  if (loading) {
    return (
      <div className="h-[500px] w-full bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 flex items-center justify-center transition-colors">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 dark:border-indigo-400 mx-auto mb-4"></div>
          <p>Géolocalisation des adresses en cours...</p>
          <p className="text-xs mt-2 text-gray-400 dark:text-gray-500">Cela peut prendre quelques instants pour respecter les limites de l'API.</p>
        </div>
      </div>
    );
  }

  if (geocodedDeliveries.length === 0) {
    return (
      <div className="h-[500px] w-full bg-gray-50 dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 flex items-center justify-center transition-colors">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <MapPin className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
          <p>Aucune adresse n'a pu être localisée sur la carte.</p>
        </div>
      </div>
    );
  }

  // Calculate center based on average of all points
  const centerLat = geocodedDeliveries.reduce((sum, d) => sum + d.lat, 0) / geocodedDeliveries.length;
  const centerLng = geocodedDeliveries.reduce((sum, d) => sum + d.lng, 0) / geocodedDeliveries.length;

  return (
    <div className="h-[500px] w-full rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-700 shadow-sm relative z-0 transition-colors">
      <MapContainer center={[centerLat, centerLng]} zoom={12} scrollWheelZoom={true} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {geocodedDeliveries.map((delivery) => (
          <Marker key={delivery.id} position={[delivery.lat, delivery.lng]}>
            <Popup className="rounded-xl dark:bg-gray-800 dark:text-white">
              <div className="p-1 min-w-[200px]">
                <div className="font-bold text-gray-900 dark:text-white mb-2 border-b dark:border-gray-700 pb-2">{delivery.clientName}</div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300">
                    <MapPin className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <span className="truncate">{delivery.address}</span>
                  </div>
                  <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                    <Truck className="w-4 h-4" />
                    <span>{delivery.driverName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
                    <Calendar className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <span>{delivery.createdAt ? format(delivery.createdAt.toDate(), "d MMM yyyy HH:mm", { locale: fr }) : 'N/A'}</span>
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-2 border-t dark:border-gray-700">
                    <span className="font-bold text-gray-900 dark:text-white">{delivery.price.toFixed(2)} FCFA</span>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium flex items-center gap-1 ${
                      delivery.paymentMethod === 'cash' ? 'bg-emerald-50 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300' : 'bg-blue-50 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                    }`}>
                      {delivery.paymentMethod === 'cash' ? <Banknote className="w-3 h-3" /> : <CreditCard className="w-3 h-3" />}
                      {delivery.paymentMethod === 'cash' ? 'Espèces' : 'Mobile'}
                    </span>
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};
