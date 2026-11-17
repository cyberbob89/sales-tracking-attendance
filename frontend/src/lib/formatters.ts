/**
 * Utility functions for currency and nominal inputs
 * Eliminates leading zero and applies thousand separators (Indonesian locale)
 */

export const formatNominalInput = (val: number | string | null | undefined): string => {
  if (val === '' || val === null || val === undefined) return '';
  const num = typeof val === 'number' ? val : parseInt(String(val).replace(/[^0-9]/g, ''), 10);
  if (isNaN(num) || num === 0) return '';
  return num.toLocaleString('id-ID');
};

export const parseNominalInput = (val: string): number => {
  const clean = val.replace(/[^0-9]/g, '');
  if (!clean) return 0;
  return parseInt(clean, 10);
};

export const formatIDR = (val: number | null | undefined): string => {
  return 'Rp ' + (val || 0).toLocaleString('id-ID');
};

