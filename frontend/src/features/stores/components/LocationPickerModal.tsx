import React, { useEffect, useRef, useState } from 'react';
import { 
  MapPin, 
  X, 
  Search, 
  Crosshair, 
  Navigation, 
  Check, 
  Loader2, 
  ZoomIn, 
  Compass,
  AlertCircle
} from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface LocationPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLat?: number | null;
  initialLng?: number | null;
  radiusMeters?: number;
  storeName?: string;
  onSelectLocation: (lat: number, lng: number) => void;
}

export const LocationPickerModal: React.FC<LocationPickerModalProps> = ({
  isOpen,
  onClose,
  initialLat,
  initialLng,
  radiusMeters = 100,
  storeName,
  onSelectLocation,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  // Default coordinate center (fallback to Jakarta Monas if empty)
  const defaultLat = initialLat && !isNaN(initialLat) ? initialLat : -6.175392;
  const defaultLng = initialLng && !isNaN(initialLng) ? initialLng : 106.827153;

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({
    lat: defaultLat,
    lng: defaultLng,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [detectingGps, setDetectingGps] = useState(false);

  // Quick preset cities
  const quickCities = [
    { name: 'Jakarta Pusat', lat: -6.175392, lng: 106.827153 },
    { name: 'Jakarta Selatan', lat: -6.261493, lng: 106.810600 },
    { name: 'Bandung', lat: -6.917464, lng: 107.619123 },
    { name: 'Surabaya', lat: -7.257472, lng: 112.752090 },
    { name: 'Medan', lat: 3.595196, lng: 98.672223 },
    { name: 'Semarang', lat: -6.966667, lng: 110.416664 },
    { name: 'Yogyakarta', lat: -7.795580, lng: 110.369490 },
    { name: 'Bali (Denpasar)', lat: -8.670458, lng: 115.212629 },
  ];

  // Custom modern Pin Icon with radar ripple pulse
  const createCustomPinIcon = () => {
    return L.divIcon({
      className: 'custom-map-pin',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="position: absolute; width: 32px; height: 32px; background: rgba(16, 185, 129, 0.35); border-radius: 50%; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          <div style="position: relative; width: 28px; height: 28px; background: #059669; border: 2.5px solid #ffffff; border-radius: 50%; box-shadow: 0 4px 14px rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; color: white;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 18],
    });
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    // Reset coordinates to props on open
    const initialCenterLat = initialLat && !isNaN(initialLat) ? initialLat : defaultLat;
    const initialCenterLng = initialLng && !isNaN(initialLng) ? initialLng : defaultLng;
    setCoords({ lat: initialCenterLat, lng: initialCenterLng });

    // Cleanup previous map instance if any
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [initialCenterLat, initialCenterLng],
      zoom: 16,
      zoomControl: true,
    });

    // High quality OpenStreetMap tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    // Draggable Marker
    const marker = L.marker([initialCenterLat, initialCenterLng], {
      draggable: true,
      icon: createCustomPinIcon(),
    }).addTo(map);

    // Radius Circle
    const circle = L.circle([initialCenterLat, initialCenterLng], {
      radius: radiusMeters,
      color: '#10b981',
      fillColor: '#10b981',
      fillOpacity: 0.2,
      weight: 2,
      dashArray: '4, 6',
    }).addTo(map);

    markerRef.current = marker;
    circleRef.current = circle;
    mapInstanceRef.current = map;

    // Update coordinates when map is clicked
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng;
      marker.setLatLng([lat, lng]);
      circle.setLatLng([lat, lng]);
      setCoords({ lat, lng });
    });

    // Update coordinates when marker is dragged
    marker.on('drag', () => {
      const pos = marker.getLatLng();
      circle.setLatLng(pos);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      circle.setLatLng(pos);
      setCoords({ lat: pos.lat, lng: pos.lng });
    });

    // Fix tile rendering size glitch after modal popup transition
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isOpen, initialLat, initialLng, radiusMeters]);

  // Update circle radius if prop changes
  useEffect(() => {
    if (circleRef.current) {
      circleRef.current.setRadius(radiusMeters);
    }
  }, [radiusMeters]);

  // Handler to move pin & map to specific lat/lng
  const moveToCoords = (lat: number, lng: number, zoomLevel = 16) => {
    setCoords({ lat, lng });
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], zoomLevel, { duration: 1.2 });
    }
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
    if (circleRef.current) {
      circleRef.current.setLatLng([lat, lng]);
    }
  };

  // Handler search location via Nominatim API
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    try {
      setSearching(true);
      setSearchError(null);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery.trim()
        )}&countrycodes=id&limit=1`,
        { headers: { 'Accept-Language': 'id' } }
      );
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const found = data[0];
        const newLat = parseFloat(found.lat);
        const newLng = parseFloat(found.lon);
        moveToCoords(newLat, newLng, 17);
      } else {
        setSearchError('Lokasi atau alamat tidak ditemukan. Silakan coba kata kunci lain.');
      }
    } catch (err: any) {
      setSearchError('Gagal mencari lokasi: ' + (err.message || 'Koneksi error'));
    } finally {
      setSearching(false);
    }
  };

  // Handler GPS device auto-detect
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert('Browser Anda tidak mendukung fitur Geolocation GPS.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        moveToCoords(lat, lng, 17);
      },
      (err) => {
        setDetectingGps(false);
        alert('Gagal mendeteksi GPS: ' + err.message);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Submit and save selected coordinates
  const handleApply = () => {
    onSelectLocation(coords.lat, coords.lng);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
      <div className="glass-panel w-full max-w-4xl h-[90vh] max-h-[720px] rounded-3xl border border-slate-700 shadow-2xl flex flex-col overflow-hidden relative animate-fade-in bg-slate-950">
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between shrink-0 bg-slate-900/90">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-white flex items-center space-x-2">
                <span>Pilih Titik Lokasi Toko pada Peta Interaktif</span>
                {storeName && (
                  <span className="hidden sm:inline-block px-2 py-0.5 text-xs font-mono bg-emerald-950/80 text-emerald-300 border border-emerald-800 rounded-md">
                    {storeName}
                  </span>
                )}
              </h3>
              <p className="text-[11px] text-slate-400">
                Klik langsung pada peta atau seret (drag) pin hijau ke titik lokasi toko cabang yang akurat.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Bar & Quick City Controls */}
        <div className="px-5 py-2.5 bg-slate-900/60 border-b border-slate-800/80 flex flex-col sm:flex-row gap-2 items-center justify-between shrink-0">
          <form onSubmit={handleSearch} className="w-full sm:w-auto flex-1 flex items-center space-x-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama gedung, jalan, mal, atau kota..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              disabled={searching || !searchQuery.trim()}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shrink-0"
            >
              {searching ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
                  <span>Mencari...</span>
                </>
              ) : (
                <span>Cari Alamat</span>
              )}
            </button>
          </form>

          {/* GPS Auto-detect Button */}
          <button
            type="button"
            onClick={handleDetectGPS}
            disabled={detectingGps}
            className="w-full sm:w-auto px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 text-xs font-medium flex items-center justify-center space-x-1.5 transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            {detectingGps ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Mencari GPS...</span>
              </>
            ) : (
              <>
                <Navigation className="w-3 h-3" />
                <span>📍 Lokasi GPS Saya</span>
              </>
            )}
          </button>
        </div>

        {/* Quick City Presets */}
        <div className="px-5 py-2 bg-slate-950/80 border-b border-slate-800/60 flex items-center space-x-1.5 overflow-x-auto shrink-0 scrollbar-none text-[11px]">
          <span className="text-slate-400 text-[10px] uppercase font-semibold shrink-0 mr-1 flex items-center space-x-1">
            <Compass className="w-3 h-3 text-teal-400" />
            <span>Kota:</span>
          </span>
          {quickCities.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => moveToCoords(c.lat, c.lng, 15)}
              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-emerald-500/50 hover:bg-slate-800 text-[11px] whitespace-nowrap transition-all cursor-pointer"
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Alert / Error if search failed */}
        {searchError && (
          <div className="px-5 py-2 bg-rose-500/10 border-b border-rose-500/20 text-rose-300 text-xs flex items-center space-x-2">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
            <span>{searchError}</span>
          </div>
        )}

        {/* Interactive Map Viewport Container */}
        <div className="flex-1 relative w-full h-full min-h-[300px] bg-slate-900">
          <div ref={mapContainerRef} className="w-full h-full z-0" />
          
          {/* Map Overlay Badge Info */}
          <div className="absolute top-3 right-3 z-[400] bg-slate-950/90 backdrop-blur-md border border-slate-800 rounded-xl px-3 py-2 text-xs shadow-lg space-y-1 max-w-[240px] pointer-events-none">
            <div className="flex items-center space-x-1.5 text-emerald-400 font-bold">
              <Crosshair className="w-3.5 h-3.5" />
              <span>Titik Terpilih</span>
            </div>
            <div className="font-mono text-[11px] text-slate-200">
              <div>Lat: <span className="text-white">{coords.lat.toFixed(6)}</span></div>
              <div>Lng: <span className="text-white">{coords.lng.toFixed(6)}</span></div>
            </div>
            <div className="pt-1 border-t border-slate-800/80 text-[10px] text-teal-300 font-mono">
              🎯 Lingkaran Radius: {radiusMeters} Meter
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-slate-900/90 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2 text-xs text-slate-300 w-full sm:w-auto">
            <span className="font-medium text-slate-400">Koordinat Saat Ini:</span>
            <span className="font-mono bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 text-emerald-400 font-bold">
              {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
            </span>
            <span className="text-[11px] font-mono text-slate-400">
              (Radius: {radiusMeters}m)
            </span>
          </div>

          <div className="flex items-center space-x-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/30 flex items-center space-x-2 transition-all cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Gunakan Titik Lokasi Ini</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

