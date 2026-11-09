import { supabase } from '../../../lib/supabase';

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
  // 1. Check localStorage first for instant display
  const localVal = localStorage.getItem(key);
  
  try {
    const { data, error } = await supabase
      .from('app_configurations')
      .select('config_value')
      .eq('config_key', key)
      .maybeSingle();

    if (error) {
      console.warn('Error fetching wa template from supabase:', error);
      return localVal || DEFAULT_TEMPLATES[key];
    }

    if (data?.config_value?.template) {
      const templateStr = String(data.config_value.template);
      localStorage.setItem(key, templateStr);
      return templateStr;
    }
  } catch (err) {
    console.warn('Network error fetching wa template:', err);
  }

  return localVal || DEFAULT_TEMPLATES[key];
};

export const saveWhatsAppTemplate = async (key: WhatsAppTemplateKey, template: string): Promise<void> => {
  const cleanTemplate = template.trim() || DEFAULT_TEMPLATES[key];
  localStorage.setItem(key, cleanTemplate);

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

  if (error) throw error;
};

export const formatWhatsAppMessage = (
  template: string, 
  variables: Record<string, string | undefined>
): string => {
  let message = template || '';
  Object.entries(variables).forEach(([k, v]) => {
    const val = v ? String(v).trim() : '';
    // Replace all occurrences of {key}
    const regex = new RegExp(`\\{${k}\\}`, 'gi');
    message = message.replace(regex, val);
  });
  return message;
};

export const sendWhatsAppWithTemplate = (
  rawPhone: string,
  template: string,
  variables: Record<string, string | undefined>
) => {
  if (!rawPhone || !rawPhone.trim()) return;
  const formattedPhone = formatWhatsAppNumber(rawPhone);
  const text = formatWhatsAppMessage(template, variables);
  const encoded = encodeURIComponent(text);
  const url = `https://wa.me/${formattedPhone}?text=${encoded}`;
  window.open(url, '_blank', 'noopener,noreferrer');
};
