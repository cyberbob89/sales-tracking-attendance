import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Production API endpoint (override via EXPO_PUBLIC_API_URL if needed)
export const DEFAULT_API_HOST = 'salestracking.kolibrinektara.com';
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || `https://${DEFAULT_API_HOST}/api/v1`;

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Helper Haversine formula to compute distance in meters between two lat/lng coordinates
export const calculateDistanceMeters = (
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number => {
  const R = 6371e3; // Earth radius in meters
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
};

export const formatIDR = (value: number): string => {
  return 'Rp ' + (value || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const getMonthName = (month: number): string => {
  return INDONESIAN_MONTHS[Math.max(0, Math.min(11, month - 1))] || `Bulan ${month}`;
};


