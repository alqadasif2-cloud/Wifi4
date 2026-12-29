export interface CountryEntry {
  iso: string;
  nameAr: string;
  nameEn: string;
  dialCode: string;
  example: string;
}

export const COUNTRIES: CountryEntry[] = [
  // الافتراضي: اليمن
  { iso: 'YE', nameAr: 'اليمن', nameEn: 'Yemen', dialCode: '+967', example: '771 234 567' },

  // الدول العربية
  { iso: 'SA', nameAr: 'السعودية', nameEn: 'Saudi Arabia', dialCode: '+966', example: '50 123 4567' },
  { iso: 'AE', nameAr: 'الإمارات', nameEn: 'United Arab Emirates', dialCode: '+971', example: '50 123 4567' },
  { iso: 'EG', nameAr: 'مصر', nameEn: 'Egypt', dialCode: '+20', example: '10 1234 5678' },
  { iso: 'JO', nameAr: 'الأردن', nameEn: 'Jordan', dialCode: '+962', example: '79 123 4567' },
  { iso: 'IQ', nameAr: 'العراق', nameEn: 'Iraq', dialCode: '+964', example: '770 123 4567' },
  { iso: 'OM', nameAr: 'عُمان', nameEn: 'Oman', dialCode: '+968', example: '9123 4567' },
  { iso: 'KW', nameAr: 'الكويت', nameEn: 'Kuwait', dialCode: '+965', example: '5012 3456' },
  { iso: 'QA', nameAr: 'قطر', nameEn: 'Qatar', dialCode: '+974', example: '5012 3456' },
  { iso: 'BH', nameAr: 'البحرين', nameEn: 'Bahrain', dialCode: '+973', example: '3612 3456' },
  { iso: 'PS', nameAr: 'فلسطين', nameEn: 'Palestine', dialCode: '+970', example: '59 123 4567' },
  { iso: 'LB', nameAr: 'لبنان', nameEn: 'Lebanon', dialCode: '+961', example: '71 123 456' },
  { iso: 'SY', nameAr: 'سوريا', nameEn: 'Syria', dialCode: '+963', example: '944 123 456' },
  { iso: 'SD', nameAr: 'السودان', nameEn: 'Sudan', dialCode: '+249', example: '91 123 4567' },
  { iso: 'LY', nameAr: 'ليبيا', nameEn: 'Libya', dialCode: '+218', example: '91 123 4567' },
  { iso: 'TN', nameAr: 'تونس', nameEn: 'Tunisia', dialCode: '+216', example: '20 123 456' },
  { iso: 'DZ', nameAr: 'الجزائر', nameEn: 'Algeria', dialCode: '+213', example: '551 23 45 67' },
  { iso: 'MA', nameAr: 'المغرب', nameEn: 'Morocco', dialCode: '+212', example: '612 345 678' },
  { iso: 'MR', nameAr: 'موريتانيا', nameEn: 'Mauritania', dialCode: '+222', example: '22 12 34 56' },
  { iso: 'SO', nameAr: 'الصومال', nameEn: 'Somalia', dialCode: '+252', example: '61 123 4567' },
  { iso: 'DJ', nameAr: 'جيبوتي', nameEn: 'Djibouti', dialCode: '+253', example: '77 12 34 56' },
  { iso: 'KM', nameAr: 'جزر القمر', nameEn: 'Comoros', dialCode: '+269', example: '321 23 45' },

  // دول عالمية شائعة
  { iso: 'TR', nameAr: 'تركيا', nameEn: 'Turkey', dialCode: '+90', example: '501 234 5678' },
  { iso: 'US', nameAr: 'الولايات المتحدة', nameEn: 'United States', dialCode: '+1', example: '202 555 0148' },
  { iso: 'GB', nameAr: 'المملكة المتحدة', nameEn: 'United Kingdom', dialCode: '+44', example: '7700 900123' },
  { iso: 'DE', nameAr: 'ألمانيا', nameEn: 'Germany', dialCode: '+49', example: '1512 3456789' },
  { iso: 'FR', nameAr: 'فرنسا', nameEn: 'France', dialCode: '+33', example: '6 12 34 56 78' },
  { iso: 'IT', nameAr: 'إيطاليا', nameEn: 'Italy', dialCode: '+39', example: '312 345 6789' },
  { iso: 'ES', nameAr: 'إسبانيا', nameEn: 'Spain', dialCode: '+34', example: '612 345 678' },
  { iso: 'NL', nameAr: 'هولندا', nameEn: 'Netherlands', dialCode: '+31', example: '6 12345678' },
  { iso: 'BE', nameAr: 'بلجيكا', nameEn: 'Belgium', dialCode: '+32', example: '470 12 34 56' },
  { iso: 'CH', nameAr: 'سويسرا', nameEn: 'Switzerland', dialCode: '+41', example: '78 123 45 67' },
  { iso: 'AT', nameAr: 'النمسا', nameEn: 'Austria', dialCode: '+43', example: '664 123456' },
  { iso: 'SE', nameAr: 'السويد', nameEn: 'Sweden', dialCode: '+46', example: '70 123 45 67' },
  { iso: 'NO', nameAr: 'النرويج', nameEn: 'Norway', dialCode: '+47', example: '406 12 345' },
  { iso: 'GR', nameAr: 'اليونان', nameEn: 'Greece', dialCode: '+30', example: '691 234 5678' },
  { iso: 'PL', nameAr: 'بولندا', nameEn: 'Poland', dialCode: '+48', example: '512 345 678' },
  { iso: 'RU', nameAr: 'روسيا', nameEn: 'Russia', dialCode: '+7', example: '912 345 67 89' },
  { iso: 'UA', nameAr: 'أوكرانيا', nameEn: 'Ukraine', dialCode: '+380', example: '50 123 4567' },
  { iso: 'CA', nameAr: 'كندا', nameEn: 'Canada', dialCode: '+1', example: '416 555 0198' },
  { iso: 'AU', nameAr: 'أستراليا', nameEn: 'Australia', dialCode: '+61', example: '412 345 678' },
  { iso: 'IN', nameAr: 'الهند', nameEn: 'India', dialCode: '+91', example: '98765 43210' },
  { iso: 'PK', nameAr: 'باكستان', nameEn: 'Pakistan', dialCode: '+92', example: '301 2345678' },
  { iso: 'BD', nameAr: 'بنغلاديش', nameEn: 'Bangladesh', dialCode: '+880', example: '1712 345678' },
  { iso: 'IR', nameAr: 'إيران', nameEn: 'Iran', dialCode: '+98', example: '912 345 6789' },
  { iso: 'CN', nameAr: 'الصين', nameEn: 'China', dialCode: '+86', example: '138 0013 8000' },
  { iso: 'JP', nameAr: 'اليابان', nameEn: 'Japan', dialCode: '+81', example: '90 1234 5678' },
  { iso: 'KR', nameAr: 'كوريا الجنوبية', nameEn: 'South Korea', dialCode: '+82', example: '10 1234 5678' },
  { iso: 'MY', nameAr: 'ماليزيا', nameEn: 'Malaysia', dialCode: '+60', example: '12 345 6789' },
  { iso: 'ID', nameAr: 'إندونيسيا', nameEn: 'Indonesia', dialCode: '+62', example: '812 3456 7890' },
  { iso: 'PH', nameAr: 'الفلبين', nameEn: 'Philippines', dialCode: '+63', example: '917 123 4567' },
  { iso: 'ET', nameAr: 'إثيوبيا', nameEn: 'Ethiopia', dialCode: '+251', example: '91 123 4567' },
  { iso: 'NG', nameAr: 'نيجيريا', nameEn: 'Nigeria', dialCode: '+234', example: '802 123 4567' },
  { iso: 'KE', nameAr: 'كينيا', nameEn: 'Kenya', dialCode: '+254', example: '712 345678' },
  { iso: 'ZA', nameAr: 'جنوب أفريقيا', nameEn: 'South Africa', dialCode: '+27', example: '71 123 4567' },
  { iso: 'BR', nameAr: 'البرازيل', nameEn: 'Brazil', dialCode: '+55', example: '11 91234 5678' },
];

export const DEFAULT_COUNTRY: CountryEntry = COUNTRIES[0]; // اليمن (+967)

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_INDIC = '۰۱۲۳۴۵۶۷۸۹';

export function normalizeDigits(raw: string): string {
  let out = '';
  for (const ch of raw) {
    const aIdx = ARABIC_INDIC.indexOf(ch);
    if (aIdx !== -1) {
      out += String(aIdx);
      continue;
    }
    const pIdx = PERSIAN_INDIC.indexOf(ch);
    if (pIdx !== -1) {
      out += String(pIdx);
      continue;
    }
    out += ch;
  }
  return out;
}

export function cleanLocalDigits(raw: string): string {
  return normalizeDigits(raw).replace(/\D/g, '');
}

export function isValidLocalPhone(localRaw: string): boolean {
  const digits = cleanLocalDigits(localRaw).replace(/^0+/, '');
  return digits.length >= 6 && digits.length <= 15;
}

export function composeInternationalPhone(country: CountryEntry, localRaw: string): string {
  let digits = cleanLocalDigits(localRaw);
  const dialDigits = country.dialCode.replace('+', '');
  if (digits.startsWith(`00${dialDigits}`)) {
    digits = digits.slice(dialDigits.length + 2);
  } else if (digits.length > dialDigits.length + 6 && digits.startsWith(dialDigits)) {
    digits = digits.slice(dialDigits.length);
  }
  digits = digits.replace(/^0+/, '');
  if (!digits) return '';
  return `${country.dialCode}${digits}`.slice(0, 32);
}

export function findCountryByPhone(phone: string): CountryEntry | null {
  const normalized = normalizeDigits(phone).trim();
  if (!normalized.startsWith('+')) return null;
  const sorted = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
  return sorted.find((c) => normalized.startsWith(c.dialCode)) || null;
}

function normalizeSearchText(text: string): string {
  return normalizeDigits(text)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove Arabic diacritics
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

export function filterCountries(query: string): CountryEntry[] {
  const q = normalizeSearchText(query);
  if (!q) return COUNTRIES;
  const qNoPlus = q.replace(/^\+/, '');
  return COUNTRIES.filter((c) => {
    const ar = normalizeSearchText(c.nameAr);
    const en = normalizeSearchText(c.nameEn);
    const iso = c.iso.toLowerCase();
    const dial = c.dialCode.replace('+', '');
    return (
      ar.includes(q) ||
      en.includes(q) ||
      iso.includes(q) ||
      dial.includes(qNoPlus) ||
      c.dialCode.includes(q)
    );
  });
}
