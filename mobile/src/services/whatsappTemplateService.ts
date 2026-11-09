import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from './supabase';

export type WhatsAppTemplateKey = 'wa_template_customer' | 'wa_template_user';

export const DEFAULT_TEMPLATES: Record<WhatsAppTemplateKey, string> = {
  wa_template_customer: 'Halo Bpk/Ibu {customer_name}, perkenalkan saya {sales_name} dari tim sales {store_name}. Senang dapat terhubung dengan Anda! Ada yang bisa kami bantu mengenai promo produk atau layanan kami hari ini?',
  wa_template_user: 'Halo {user_name}, perkenalkan saya {sender_name} ({sender_role}). Saya menghubungi Anda terkait koordinasi kerja dan tugas tim.',
};

export const formatWhatsAppNumber = (rawPhone: string): string => {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return '62' + digits.substring(1);
  }
  if (digits.startsWith('8')) {
    return '62' + digits;
  }
  return digits;
};

export const getWhatsAppTemplate = async (key: WhatsAppTemplateKey): Promise<string> => {
  try {
    const cached = await AsyncStorage.getItem(key);
    if (cached) {
      // Async fetch update from Supabase in background
      supabase
        .from('app_configurations')
        .select('config_value')
        .eq('config_key', key)
        .maybeSingle()
        .then(
          ({ data }) => {
            if (data?.config_value?.template) {
              AsyncStorage.setItem(key, String(data.config_value.template)).catch(() => {});
            }
          },
          () => {}
        );

      return cached;
    }

    const { data, error } = await supabase
      .from('app_configurations')
      .select('config_value')
      .eq('config_key', key)
      .maybeSingle();

    if (!error && data?.config_value?.template) {
      const templateStr = String(data.config_value.template);
      await AsyncStorage.setItem(key, templateStr);
      return templateStr;
    }
  } catch (err) {
    console.warn('Error retrieving WhatsApp template:', err);
  }

  return DEFAULT_TEMPLATES[key];
};

export const saveWhatsAppTemplate = async (key: WhatsAppTemplateKey, template: string): Promise<void> => {
  const cleanTemplate = template.trim() || DEFAULT_TEMPLATES[key];
  await AsyncStorage.setItem(key, cleanTemplate);

  const { error } = await supabase
    .from('app_configurations')
    .upsert({
      config_key: key,
      config_value: { template: cleanTemplate },
      description: key === 'wa_template_customer' 
        ? 'Template pesan WhatsApp otomatis untuk follow up customer'
        : 'Template pesan WhatsApp otomatis untuk koordinasi antar user / rekan kerja',
      updated_at: new Date().toISOString()
    }, { onConflict: 'config_key' });

  if (error) {
    console.warn('Failed to sync WhatsApp template to Supabase:', error);
  }
};

export const formatWhatsAppMessage = (
  template: string, 
  variables: Record<string, string | undefined>
): string => {
  let message = template || '';
  Object.entries(variables).forEach(([k, v]) => {
    const val = v ? String(v).trim() : '';
    const regex = new RegExp(`\\{${k}\\}`, 'gi');
    message = message.replace(regex, val);
  });
  return message;
};

export const sendWhatsAppWithTemplate = async (
  rawPhone: string,
  template: string,
  variables: Record<string, string | undefined>
): Promise<void> => {
  if (!rawPhone || !rawPhone.trim()) return;
  const formattedPhone = formatWhatsAppNumber(rawPhone);
  const text = formatWhatsAppMessage(template, variables);
  const encoded = encodeURIComponent(text);

  const appUrl = `whatsapp://send?phone=${formattedPhone}&text=${encoded}`;
  const webUrl = `https://wa.me/${formattedPhone}?text=${encoded}`;

  try {
    const supported = await Linking.canOpenURL(appUrl);
    if (supported) {
      await Linking.openURL(appUrl);
    } else {
      await Linking.openURL(webUrl);
    }
  } catch (err) {
    await Linking.openURL(webUrl);
  }
};
