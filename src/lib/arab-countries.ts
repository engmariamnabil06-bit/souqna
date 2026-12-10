export type ArabCountry = { code: string; name: string; currency: string; currencyName: string; exponent: number; localMethods: string[]; onlineProvider?: "MYFATOORAH"; payTabsSupported?: boolean; onlineLabel?: string };

// Arab League markets only. Country visibility does not imply payment or delivery availability.
export const ARAB_COUNTRIES: ArabCountry[] = [
  { code: "DZ", name: "الجزائر", currency: "DZD", currencyName: "الدينار الجزائري", exponent: 2, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"] },
  { code: "BH", name: "البحرين", currency: "BHD", currencyName: "الدينار البحريني", exponent: 3, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "Benefit / BenefitPay / بطاقات حسب الاتفاق" },
  { code: "KM", name: "جزر القمر", currency: "KMF", currencyName: "الفرنك القمري", exponent: 0, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"] },
  { code: "DJ", name: "جيبوتي", currency: "DJF", currencyName: "الفرنك الجيبوتي", exponent: 0, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"] },
  { code: "EG", name: "مصر", currency: "EGP", currencyName: "الجنيه المصري", exponent: 2, localMethods: ["فوري أو محفظة أو تحويل بنكي بعد التفعيل", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "بطاقات / فوري / محافظ / ميزة حسب اعتماد الحساب" , payTabsSupported: true },
  { code: "IQ", name: "العراق", currency: "IQD", currencyName: "الدينار العراقي", exponent: 3, localMethods: ["تحويل محلي أو محفظة بعد التعاقد", "الدفع عند الاستلام"] , payTabsSupported: true },
  { code: "JO", name: "الأردن", currency: "JOD", currencyName: "الدينار الأردني", exponent: 3, localMethods: ["تحويل بنكي أو CliQ بعد التعاقد", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "بطاقات ووسائل محلية حسب تفعيل الحساب" , payTabsSupported: true },
  { code: "KW", name: "الكويت", currency: "KWD", currencyName: "الدينار الكويتي", exponent: 3, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "KNET / بطاقات / Apple Pay حسب الاتفاق" , payTabsSupported: true },
  { code: "LB", name: "لبنان", currency: "LBP", currencyName: "الليرة اللبنانية", exponent: 2, localMethods: ["تحويل بنكي أو محفظة بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "LY", name: "ليبيا", currency: "LYD", currencyName: "الدينار الليبي", exponent: 3, localMethods: ["تحويل بنكي أو وسيلة محلية بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "MR", name: "موريتانيا", currency: "MRU", currencyName: "الأوقية الموريتانية", exponent: 2, localMethods: ["Bankily أو تحويل بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "MA", name: "المغرب", currency: "MAD", currencyName: "الدرهم المغربي", exponent: 2, localMethods: ["بطاقات CMI أو تحويل بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "OM", name: "عُمان", currency: "OMR", currencyName: "الريال العُماني", exponent: 3, localMethods: ["OmanNet أو تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "OmanNet / بطاقات حسب الاتفاق" , payTabsSupported: true },
  { code: "PS", name: "فلسطين", currency: "ILS", currencyName: "الشيكل", exponent: 2, localMethods: ["PalPay أو تحويل بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "QA", name: "قطر", currency: "QAR", currencyName: "الريال القطري", exponent: 2, localMethods: ["تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "بطاقات قطرية / دولية حسب الاتفاق" },
  { code: "SA", name: "السعودية", currency: "SAR", currencyName: "الريال السعودي", exponent: 2, localMethods: ["مدى أو تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "مدى / STC Pay / Apple Pay / بطاقات حسب الاتفاق" , payTabsSupported: true },
  { code: "SO", name: "الصومال", currency: "SOS", currencyName: "الشلن الصومالي", exponent: 2, localMethods: ["EVC Plus أو ZAAD بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "SD", name: "السودان", currency: "SDG", currencyName: "الجنيه السوداني", exponent: 2, localMethods: ["بنكك أو تحويل مصرفي بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "SY", name: "سوريا", currency: "SYP", currencyName: "الليرة السورية", exponent: 2, localMethods: ["وسيلة محلية مرخصة أو الدفع عند الاستلام"] },
  { code: "TN", name: "تونس", currency: "TND", currencyName: "الدينار التونسي", exponent: 3, localMethods: ["بطاقات محلية أو تحويل بعد التعاقد", "الدفع عند الاستلام"] },
  { code: "AE", name: "الإمارات", currency: "AED", currencyName: "الدرهم الإماراتي", exponent: 2, localMethods: ["بطاقات أو تحويل بنكي", "الدفع عند الاستلام"], onlineProvider: "MYFATOORAH", onlineLabel: "بطاقات إماراتية / Apple Pay حسب الاتفاق" , payTabsSupported: true },
  { code: "YE", name: "اليمن", currency: "YER", currencyName: "الريال اليمني", exponent: 2, localMethods: ["تحويل بنكي أو محفظة محلية بعد التعاقد", "الدفع عند الاستلام"] }
];

export const ARAB_COUNTRY_CODES = new Set(ARAB_COUNTRIES.map((c) => c.code));
export const ARAB_CURRENCY_CODES = new Set(ARAB_COUNTRIES.map((c) => c.currency));
export function getArabCountry(code: string) { return ARAB_COUNTRIES.find((c) => c.code === code.toUpperCase()); }
export function isArabCountry(code: string) { return ARAB_COUNTRY_CODES.has(code.toUpperCase()); }
export function getCurrencyForCountry(code: string) { return getArabCountry(code)?.currency; }
