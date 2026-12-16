import { getWestBengalBengaliDate } from '@/utils/bengaliCalendar';

export type ObservanceCalendar = 'gregorian' | 'bengali';
export type ObservanceCategory = 'national' | 'cultural' | 'international';

export interface ObservanceItem {
  id: string;
  calendar: ObservanceCalendar;
  month: number; // 1-12 (Gregorian Jan=1..Dec=12, Bengali Boishakh=1..Chaitra=12)
  day: number; // 1-31
  titleBn: string;
  titleEn: string;
  category: ObservanceCategory;
  icon: string;
}

export const OBSERVANCES_DATA: ObservanceItem[] = [
  // ==========================================================
  // Bangladeshi National & Historic Days (Gregorian)
  // ==========================================================
  {
    id: 'bd-homecoming-day',
    calendar: 'gregorian',
    month: 1,
    day: 10,
    titleBn: 'বঙ্গবন্ধুর স্বদেশ প্রত্যাবর্তন দিবস',
    titleEn: "Bangabandhu's Homecoming Day",
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-shaheed-language-day',
    calendar: 'gregorian',
    month: 2,
    day: 21,
    titleBn: 'শহীদ দিবস ও আন্তর্জাতিক মাতৃভাষা দিবস',
    titleEn: 'Shaheed Day & International Mother Language Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-historic-7-march',
    calendar: 'gregorian',
    month: 3,
    day: 7,
    titleBn: 'ঐতিহাসিক ৭ই মার্চ দিবস',
    titleEn: 'Historic 7th March',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-national-childrens-day',
    calendar: 'gregorian',
    month: 3,
    day: 17,
    titleBn: 'জাতীয় শিশু দিবস',
    titleEn: "National Children's Day",
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-genocide-day',
    calendar: 'gregorian',
    month: 3,
    day: 25,
    titleBn: 'গণহত্যা দিবস',
    titleEn: 'Genocide Remembrance Day',
    category: 'national',
    icon: '🕯️',
  },
  {
    id: 'bd-independence-day',
    calendar: 'gregorian',
    month: 3,
    day: 26,
    titleBn: 'মহান স্বাধীনতা ও জাতীয় দিবস',
    titleEn: 'Independence & National Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-mujibnagar-day',
    calendar: 'gregorian',
    month: 4,
    day: 17,
    titleBn: 'মুজিবনগর দিবস',
    titleEn: 'Mujibnagar Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-six-point-day',
    calendar: 'gregorian',
    month: 6,
    day: 7,
    titleBn: 'ঐতিহাসিক ছয় দফা দিবস',
    titleEn: 'Historic Six-Point Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-july-uprising-day',
    calendar: 'gregorian',
    month: 8,
    day: 5,
    titleBn: 'জুলাই গণ-অভ্যুত্থান দিবস',
    titleEn: 'July Mass Uprising Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-jail-killing-day',
    calendar: 'gregorian',
    month: 11,
    day: 3,
    titleBn: 'জেলহত্যা দিবস',
    titleEn: 'Jail Killing Day',
    category: 'national',
    icon: '🕯️',
  },
  {
    id: 'bd-constitution-day',
    calendar: 'gregorian',
    month: 11,
    day: 4,
    titleBn: 'জাতীয় সংবিধান দিবস',
    titleEn: 'National Constitution Day',
    category: 'national',
    icon: '📜',
  },
  {
    id: 'bd-armed-forces-day',
    calendar: 'gregorian',
    month: 11,
    day: 21,
    titleBn: 'সশস্ত্র বাহিনী দিবস ও বিশ্ব টেলিভিশন দিবস',
    titleEn: 'Armed Forces Day & World TV Day',
    category: 'national',
    icon: '🇧🇩',
  },
  {
    id: 'bd-rokeya-anticorruption-day',
    calendar: 'gregorian',
    month: 12,
    day: 9,
    titleBn: 'বেগম রোকেয়া দিবস ও আন্তর্জাতিক দুর্নীতিবিরোধী দিবস',
    titleEn: 'Begum Rokeya Day & Anti-Corruption Day',
    category: 'national',
    icon: '📚',
  },
  {
    id: 'bd-martyred-intellectuals-day',
    calendar: 'gregorian',
    month: 12,
    day: 14,
    titleBn: 'শহীদ বুদ্ধিজীবী দিবস',
    titleEn: 'Martyred Intellectuals Day',
    category: 'national',
    icon: '🕯️',
  },
  {
    id: 'bd-victory-day',
    calendar: 'gregorian',
    month: 12,
    day: 16,
    titleBn: 'মহান বিজয় দিবস',
    titleEn: 'Victory Day of Bangladesh',
    category: 'national',
    icon: '🇧🇩',
  },

  // ==========================================================
  // Bengali Panjika Cultural Days (Month 1 = Boishakh .. 12 = Chaitra)
  // ==========================================================
  {
    id: 'bn-pohela-boishakh',
    calendar: 'bengali',
    month: 1,
    day: 1,
    titleBn: 'পহেলা বৈশাখ — বাংলা নববর্ষ',
    titleEn: 'Pohela Boishakh (Bengali New Year)',
    category: 'cultural',
    icon: '🎉',
  },
  {
    id: 'bn-rabindra-jayanti',
    calendar: 'bengali',
    month: 1,
    day: 25,
    titleBn: 'রবীন্দ্র জয়ন্তী',
    titleEn: "Rabindranath Tagore's Birth Anniversary",
    category: 'cultural',
    icon: '🎶',
  },
  {
    id: 'bn-nazrul-jayanti',
    calendar: 'bengali',
    month: 2,
    day: 11,
    titleBn: 'নজরুল জয়ন্তী',
    titleEn: "Kazi Nazrul Islam's Birth Anniversary",
    category: 'cultural',
    icon: '✍️',
  },
  {
    id: 'bn-barsha-boron',
    calendar: 'bengali',
    month: 3,
    day: 1,
    titleBn: 'বর্ষা বরণ (আষাঢ়ের প্রথম দিন)',
    titleEn: 'First Day of Monsoon (Asharh)',
    category: 'cultural',
    icon: '🌧️',
  },
  {
    id: 'bn-baishe-shrabon',
    calendar: 'bengali',
    month: 4,
    day: 22,
    titleBn: 'বাইশে শ্রাবণ — রবীন্দ্র প্রয়াণ দিবস',
    titleEn: 'Rabindranath Tagore Death Anniversary',
    category: 'cultural',
    icon: '🕯️',
  },
  {
    id: 'bn-nazrul-death',
    calendar: 'bengali',
    month: 5,
    day: 12,
    titleBn: 'কাজী নজরুল ইসলামের প্রয়াণ দিবস',
    titleEn: 'Kazi Nazrul Islam Death Anniversary',
    category: 'cultural',
    icon: '🕯️',
  },
  {
    id: 'bn-poush-utsab',
    calendar: 'bengali',
    month: 9,
    day: 1,
    titleBn: 'পৌষ উৎসব / শীতের শুরু',
    titleEn: 'Beginning of Poush',
    category: 'cultural',
    icon: '❄️',
  },
  {
    id: 'bn-pohela-falgun',
    calendar: 'bengali',
    month: 11,
    day: 1,
    titleBn: 'পহেলা ফাল্গুন — বসন্ত বরণ',
    titleEn: 'Pohela Falgun (Spring Festival)',
    category: 'cultural',
    icon: '🌼',
  },
  {
    id: 'bn-chaitra-sankranti',
    calendar: 'bengali',
    month: 12,
    day: 30,
    titleBn: 'চৈত্র সংক্রান্তি',
    titleEn: 'Chaitra Sankranti',
    category: 'cultural',
    icon: '🪷',
  },

  // ==========================================================
  // Major International & UN Observances (Months 1-12)
  // ==========================================================
  // January
  {
    id: 'intl-new-years-day',
    calendar: 'gregorian',
    month: 1,
    day: 1,
    titleBn: 'ইংরেজি নববর্ষ',
    titleEn: "New Year's Day",
    category: 'international',
    icon: '🎆',
  },
  {
    id: 'intl-education-day',
    calendar: 'gregorian',
    month: 1,
    day: 24,
    titleBn: 'আন্তর্জাতিক শিক্ষা দিবস',
    titleEn: 'International Day of Education',
    category: 'international',
    icon: '📚',
  },

  // February
  {
    id: 'intl-wetlands-day',
    calendar: 'gregorian',
    month: 2,
    day: 2,
    titleBn: 'বিশ্ব জলাভূমি দিবস',
    titleEn: 'World Wetlands Day',
    category: 'international',
    icon: '🌿',
  },
  {
    id: 'intl-cancer-day',
    calendar: 'gregorian',
    month: 2,
    day: 4,
    titleBn: 'বিশ্ব ক্যান্সার দিবস',
    titleEn: 'World Cancer Day',
    category: 'international',
    icon: '🎗️',
  },
  {
    id: 'intl-radio-day',
    calendar: 'gregorian',
    month: 2,
    day: 13,
    titleBn: 'বিশ্ব বেতার দিবস',
    titleEn: 'World Radio Day',
    category: 'international',
    icon: '📻',
  },
  {
    id: 'intl-valentines-day',
    calendar: 'gregorian',
    month: 2,
    day: 14,
    titleBn: 'ভালোবাসা দিবস',
    titleEn: "Valentine's Day",
    category: 'cultural',
    icon: '❤️',
  },

  // March
  {
    id: 'intl-wildlife-day',
    calendar: 'gregorian',
    month: 3,
    day: 3,
    titleBn: 'বিশ্ব বন্যপ্রাণী দিবস',
    titleEn: 'World Wildlife Day',
    category: 'international',
    icon: '🐾',
  },
  {
    id: 'intl-womens-day',
    calendar: 'gregorian',
    month: 3,
    day: 8,
    titleBn: 'আন্তর্জাতিক নারী দিবস',
    titleEn: "International Women's Day",
    category: 'international',
    icon: '👩',
  },
  {
    id: 'intl-pi-math-day',
    calendar: 'gregorian',
    month: 3,
    day: 14,
    titleBn: 'আন্তর্জাতিক গণিত দিবস / পাই দিবস',
    titleEn: 'Pi Day & International Day of Mathematics',
    category: 'international',
    icon: '📐',
  },
  {
    id: 'intl-consumer-rights-day',
    calendar: 'gregorian',
    month: 3,
    day: 15,
    titleBn: 'বিশ্ব ভোক্তা অধিকার দিবস',
    titleEn: 'World Consumer Rights Day',
    category: 'international',
    icon: '🛡️',
  },
  {
    id: 'intl-happiness-day',
    calendar: 'gregorian',
    month: 3,
    day: 20,
    titleBn: 'আন্তর্জাতিক সুখ দিবস',
    titleEn: 'International Day of Happiness',
    category: 'international',
    icon: '😊',
  },
  {
    id: 'intl-poetry-forest-day',
    calendar: 'gregorian',
    month: 3,
    day: 21,
    titleBn: 'বিশ্ব কবিতা ও বন দিবস',
    titleEn: 'World Poetry & Forest Day',
    category: 'international',
    icon: '🌲',
  },
  {
    id: 'intl-water-day',
    calendar: 'gregorian',
    month: 3,
    day: 22,
    titleBn: 'বিশ্ব পানি দিবস',
    titleEn: 'World Water Day',
    category: 'international',
    icon: '💧',
  },
  {
    id: 'intl-meteorological-day',
    calendar: 'gregorian',
    month: 3,
    day: 23,
    titleBn: 'বিশ্ব আবহাওয়া দিবস',
    titleEn: 'World Meteorological Day',
    category: 'international',
    icon: '⛅',
  },
  {
    id: 'intl-tb-day',
    calendar: 'gregorian',
    month: 3,
    day: 24,
    titleBn: 'বিশ্ব যক্ষ্মা দিবস',
    titleEn: 'World TB Day',
    category: 'international',
    icon: '🩺',
  },

  // April
  {
    id: 'intl-autism-day',
    calendar: 'gregorian',
    month: 4,
    day: 2,
    titleBn: 'বিশ্ব অটিজম সচেতনতা দিবস',
    titleEn: 'World Autism Awareness Day',
    category: 'international',
    icon: '🧩',
  },
  {
    id: 'intl-health-day',
    calendar: 'gregorian',
    month: 4,
    day: 7,
    titleBn: 'বিশ্ব স্বাস্থ্য দিবস',
    titleEn: 'World Health Day',
    category: 'international',
    icon: '🩺',
  },
  {
    id: 'intl-earth-day',
    calendar: 'gregorian',
    month: 4,
    day: 22,
    titleBn: 'বিশ্ব ধরিত্রী দিবস',
    titleEn: 'World Earth Day',
    category: 'international',
    icon: '🌍',
  },
  {
    id: 'intl-book-copyright-day',
    calendar: 'gregorian',
    month: 4,
    day: 23,
    titleBn: 'বিশ্ব বই ও কপিরাইট দিবস',
    titleEn: 'World Book & Copyright Day',
    category: 'international',
    icon: '📖',
  },

  // May
  {
    id: 'intl-workers-day',
    calendar: 'gregorian',
    month: 5,
    day: 1,
    titleBn: 'মহান মে দিবস / আন্তর্জাতিক শ্রমিক দিবস',
    titleEn: "International Workers' Day",
    category: 'international',
    icon: '⚒️',
  },
  {
    id: 'intl-press-freedom-day',
    calendar: 'gregorian',
    month: 5,
    day: 3,
    titleBn: 'বিশ্ব মুক্ত গণমাধ্যম দিবস',
    titleEn: 'World Press Freedom Day',
    category: 'international',
    icon: '📰',
  },
  {
    id: 'intl-red-cross-day',
    calendar: 'gregorian',
    month: 5,
    day: 8,
    titleBn: 'বিশ্ব রেড ক্রস দিবস',
    titleEn: 'World Red Cross Day',
    category: 'international',
    icon: '✚',
  },
  {
    id: 'intl-nurses-day',
    calendar: 'gregorian',
    month: 5,
    day: 12,
    titleBn: 'আন্তর্জাতিক নার্স দিবস',
    titleEn: 'International Nurses Day',
    category: 'international',
    icon: '🩺',
  },
  {
    id: 'intl-families-day',
    calendar: 'gregorian',
    month: 5,
    day: 15,
    titleBn: 'আন্তর্জাতিক পরিবার দিবস',
    titleEn: 'International Day of Families',
    category: 'international',
    icon: '👨‍👩‍👧‍👦',
  },
  {
    id: 'intl-telecom-day',
    calendar: 'gregorian',
    month: 5,
    day: 17,
    titleBn: 'বিশ্ব টেলিযোগাযোগ দিবস',
    titleEn: 'World Telecommunication Day',
    category: 'international',
    icon: '📡',
  },
  {
    id: 'intl-biodiversity-day',
    calendar: 'gregorian',
    month: 5,
    day: 22,
    titleBn: 'আন্তর্জাতিক জীববৈচিত্র্য দিবস',
    titleEn: 'International Biodiversity Day',
    category: 'international',
    icon: '🦋',
  },
  {
    id: 'intl-no-tobacco-day',
    calendar: 'gregorian',
    month: 5,
    day: 31,
    titleBn: 'বিশ্ব তামাকমুক্ত দিবস',
    titleEn: 'World No Tobacco Day',
    category: 'international',
    icon: '🚭',
  },

  // June
  {
    id: 'intl-environment-day',
    calendar: 'gregorian',
    month: 6,
    day: 5,
    titleBn: 'বিশ্ব পরিবেশ দিবস',
    titleEn: 'World Environment Day',
    category: 'international',
    icon: '🌱',
  },
  {
    id: 'intl-oceans-day',
    calendar: 'gregorian',
    month: 6,
    day: 8,
    titleBn: 'বিশ্ব মহাসাগর দিবস',
    titleEn: 'World Oceans Day',
    category: 'international',
    icon: '🌊',
  },
  {
    id: 'intl-against-child-labour',
    calendar: 'gregorian',
    month: 6,
    day: 12,
    titleBn: 'বিশ্ব শিশুশ্রম প্রতিরোধ দিবস',
    titleEn: 'World Day Against Child Labour',
    category: 'international',
    icon: '🧒',
  },
  {
    id: 'intl-blood-donor-day',
    calendar: 'gregorian',
    month: 6,
    day: 14,
    titleBn: 'বিশ্ব রক্তদাতা দিবস',
    titleEn: 'World Blood Donor Day',
    category: 'international',
    icon: '🩸',
  },
  {
    id: 'intl-refugee-day',
    calendar: 'gregorian',
    month: 6,
    day: 20,
    titleBn: 'বিশ্ব শরণার্থী দিবস',
    titleEn: 'World Refugee Day',
    category: 'international',
    icon: '🕊️',
  },
  {
    id: 'intl-music-yoga-day',
    calendar: 'gregorian',
    month: 6,
    day: 21,
    titleBn: 'বিশ্ব সংগীত ও যোগ দিবস',
    titleEn: 'World Music & Yoga Day',
    category: 'international',
    icon: '🎵',
  },

  // July
  {
    id: 'intl-population-day',
    calendar: 'gregorian',
    month: 7,
    day: 11,
    titleBn: 'বিশ্ব জনসংখ্যা দিবস',
    titleEn: 'World Population Day',
    category: 'international',
    icon: '🌐',
  },
  {
    id: 'intl-mandela-day',
    calendar: 'gregorian',
    month: 7,
    day: 18,
    titleBn: 'নেলসন ম্যান্ডেলা আন্তর্জাতিক দিবস',
    titleEn: 'Nelson Mandela Day',
    category: 'international',
    icon: '🕊️',
  },
  {
    id: 'intl-tiger-day',
    calendar: 'gregorian',
    month: 7,
    day: 29,
    titleBn: 'বিশ্ব বাঘ দিবস',
    titleEn: 'International Tiger Day',
    category: 'international',
    icon: '🐅',
  },

  // August
  {
    id: 'intl-indigenous-day',
    calendar: 'gregorian',
    month: 8,
    day: 9,
    titleBn: 'আন্তর্জাতিক আদিবাসী দিবস',
    titleEn: 'International Day of Indigenous Peoples',
    category: 'international',
    icon: '🌍',
  },
  {
    id: 'intl-youth-day',
    calendar: 'gregorian',
    month: 8,
    day: 12,
    titleBn: 'আন্তর্জাতিক যুব দিবস',
    titleEn: 'International Youth Day',
    category: 'international',
    icon: '🌟',
  },
  {
    id: 'intl-humanitarian-photo-day',
    calendar: 'gregorian',
    month: 8,
    day: 19,
    titleBn: 'বিশ্ব মানবিক ও আলোকচিত্র দিবস',
    titleEn: 'World Humanitarian & Photography Day',
    category: 'international',
    icon: '📷',
  },

  // September
  {
    id: 'intl-charity-day',
    calendar: 'gregorian',
    month: 9,
    day: 5,
    titleBn: 'আন্তর্জাতিক দাতব্য দিবস',
    titleEn: 'International Day of Charity',
    category: 'international',
    icon: '🤝',
  },
  {
    id: 'intl-literacy-day',
    calendar: 'gregorian',
    month: 9,
    day: 8,
    titleBn: 'আন্তর্জাতিক সাক্ষরতা দিবস',
    titleEn: 'International Literacy Day',
    category: 'international',
    icon: '📚',
  },
  {
    id: 'intl-democracy-day',
    calendar: 'gregorian',
    month: 9,
    day: 15,
    titleBn: 'আন্তর্জাতিক গণতন্ত্র দিবস',
    titleEn: 'International Day of Democracy',
    category: 'international',
    icon: '🏛️',
  },
  {
    id: 'intl-ozone-day',
    calendar: 'gregorian',
    month: 9,
    day: 16,
    titleBn: 'বিশ্ব ওজোন দিবস',
    titleEn: 'World Ozone Day',
    category: 'international',
    icon: '☀️',
  },
  {
    id: 'intl-peace-day',
    calendar: 'gregorian',
    month: 9,
    day: 21,
    titleBn: 'আন্তর্জাতিক শান্তি দিবস',
    titleEn: 'International Day of Peace',
    category: 'international',
    icon: '🕊️',
  },
  {
    id: 'intl-tourism-day',
    calendar: 'gregorian',
    month: 9,
    day: 27,
    titleBn: 'বিশ্ব পর্যটন দিবস',
    titleEn: 'World Tourism Day',
    category: 'international',
    icon: '✈️',
  },
  {
    id: 'intl-rabies-info-day',
    calendar: 'gregorian',
    month: 9,
    day: 28,
    titleBn: 'বিশ্ব জলাতঙ্ক ও তথ্য অধিকার দিবস',
    titleEn: 'World Rabies & Right to Know Day',
    category: 'international',
    icon: 'ℹ️',
  },
  {
    id: 'intl-heart-day',
    calendar: 'gregorian',
    month: 9,
    day: 29,
    titleBn: 'বিশ্ব হার্ট দিবস',
    titleEn: 'World Heart Day',
    category: 'international',
    icon: '❤️',
  },

  // October
  {
    id: 'intl-older-persons-day',
    calendar: 'gregorian',
    month: 10,
    day: 1,
    titleBn: 'আন্তর্জাতিক প্রবীণ দিবস',
    titleEn: 'International Day of Older Persons',
    category: 'international',
    icon: '🤍',
  },
  {
    id: 'intl-non-violence-day',
    calendar: 'gregorian',
    month: 10,
    day: 2,
    titleBn: 'আন্তর্জাতিক অহিংসা দিবস',
    titleEn: 'International Day of Non-Violence',
    category: 'international',
    icon: '🕊️',
  },
  {
    id: 'intl-teachers-day',
    calendar: 'gregorian',
    month: 10,
    day: 5,
    titleBn: 'বিশ্ব শিক্ষক দিবস',
    titleEn: "World Teachers' Day",
    category: 'international',
    icon: '👩‍🏫',
  },
  {
    id: 'intl-post-day',
    calendar: 'gregorian',
    month: 10,
    day: 9,
    titleBn: 'বিশ্ব ডাক দিবস',
    titleEn: 'World Post Day',
    category: 'international',
    icon: '✉️',
  },
  {
    id: 'intl-mental-health-day',
    calendar: 'gregorian',
    month: 10,
    day: 10,
    titleBn: 'বিশ্ব মানসিক স্বাস্থ্য দিবস',
    titleEn: 'World Mental Health Day',
    category: 'international',
    icon: '🧠',
  },
  {
    id: 'intl-girl-child-day',
    calendar: 'gregorian',
    month: 10,
    day: 11,
    titleBn: 'আন্তর্জাতিক কন্যাশিশু দিবস',
    titleEn: 'International Day of the Girl Child',
    category: 'international',
    icon: '👧',
  },
  {
    id: 'intl-handwashing-day',
    calendar: 'gregorian',
    month: 10,
    day: 15,
    titleBn: 'বিশ্ব হাত ধোয়া দিবস',
    titleEn: 'Global Handwashing Day',
    category: 'international',
    icon: '🧼',
  },
  {
    id: 'intl-food-day',
    calendar: 'gregorian',
    month: 10,
    day: 16,
    titleBn: 'বিশ্ব খাদ্য দিবস',
    titleEn: 'World Food Day',
    category: 'international',
    icon: '🌾',
  },
  {
    id: 'intl-poverty-eradication-day',
    calendar: 'gregorian',
    month: 10,
    day: 17,
    titleBn: 'আন্তর্জাতিক দারিদ্র্য বিমোচন দিবস',
    titleEn: 'Poverty Eradication Day',
    category: 'international',
    icon: '🤝',
  },
  {
    id: 'intl-un-day',
    calendar: 'gregorian',
    month: 10,
    day: 24,
    titleBn: 'জাতিসংঘ দিবস',
    titleEn: 'United Nations Day',
    category: 'international',
    icon: '🇺🇳',
  },

  // November
  {
    id: 'intl-diabetes-day',
    calendar: 'gregorian',
    month: 11,
    day: 14,
    titleBn: 'বিশ্ব ডায়াবেটিস দিবস',
    titleEn: 'World Diabetes Day',
    category: 'international',
    icon: '🩺',
  },
  {
    id: 'intl-tolerance-day',
    calendar: 'gregorian',
    month: 11,
    day: 16,
    titleBn: 'আন্তর্জাতিক সহিষ্ণুতা দিবস',
    titleEn: 'International Day for Tolerance',
    category: 'international',
    icon: '🕊️',
  },
  {
    id: 'intl-mens-day',
    calendar: 'gregorian',
    month: 11,
    day: 19,
    titleBn: 'আন্তর্জাতিক পুরুষ দিবস',
    titleEn: "International Men's Day",
    category: 'international',
    icon: '👨',
  },
  {
    id: 'intl-universal-childrens-day',
    calendar: 'gregorian',
    month: 11,
    day: 20,
    titleBn: 'বিশ্ব শিশু দিবস',
    titleEn: "Universal Children's Day",
    category: 'international',
    icon: '🧒',
  },

  // December
  {
    id: 'intl-aids-day',
    calendar: 'gregorian',
    month: 12,
    day: 1,
    titleBn: 'বিশ্ব এইডস দিবস',
    titleEn: 'World AIDS Day',
    category: 'international',
    icon: '🎗️',
  },
  {
    id: 'intl-persons-disabilities-day',
    calendar: 'gregorian',
    month: 12,
    day: 3,
    titleBn: 'আন্তর্জাতিক প্রতিবন্ধী দিবস',
    titleEn: 'International Day of Persons with Disabilities',
    category: 'international',
    icon: '♿',
  },
  {
    id: 'intl-volunteer-day',
    calendar: 'gregorian',
    month: 12,
    day: 5,
    titleBn: 'আন্তর্জাতিক স্বেচ্ছাসেবক দিবস',
    titleEn: 'International Volunteer Day',
    category: 'international',
    icon: '🙌',
  },
  {
    id: 'intl-human-rights-day',
    calendar: 'gregorian',
    month: 12,
    day: 10,
    titleBn: 'বিশ্ব মানবাধিকার দিবস',
    titleEn: 'Human Rights Day',
    category: 'international',
    icon: '⚖️',
  },
  {
    id: 'intl-mountain-day',
    calendar: 'gregorian',
    month: 12,
    day: 11,
    titleBn: 'আন্তর্জাতিক পর্বত দিবস',
    titleEn: 'International Mountain Day',
    category: 'international',
    icon: '🏔️',
  },
  {
    id: 'intl-migrants-day',
    calendar: 'gregorian',
    month: 12,
    day: 18,
    titleBn: 'আন্তর্জাতিক অভিবাসী দিবস',
    titleEn: 'International Migrants Day',
    category: 'international',
    icon: '✈️',
  },
  {
    id: 'intl-christmas-day',
    calendar: 'gregorian',
    month: 12,
    day: 25,
    titleBn: 'বড়দিন',
    titleEn: 'Christmas Day',
    category: 'cultural',
    icon: '🎄',
  },
];

export function getDhakaCivilDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    const parts = formatter.formatToParts(date);
    const getNum = (type: Intl.DateTimeFormatPartTypes, fallback: number) => {
      const raw = parts.find((p) => p.type === type)?.value;
      const num = raw ? Number.parseInt(raw, 10) : Number.NaN;
      return Number.isFinite(num) ? num : fallback;
    };
    return {
      year: getNum('year', date.getFullYear()),
      month: getNum('month', date.getMonth() + 1),
      day: getNum('day', date.getDate()),
    };
  } catch {
    return {
      year: date.getFullYear(),
      month: date.getMonth() + 1,
      day: date.getDate(),
    };
  }
}

const CATEGORY_ORDER: Record<ObservanceCategory, number> = {
  national: 0,
  cultural: 1,
  international: 2,
};

export function getDhakaDayKey(nowMs: number): string {
  const parts = getDhakaCivilDateParts(new Date(nowMs));
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  return `${parts.year}-${mm}-${dd}`;
}

export function getObservancesForCivilDate(
  year: number,
  month: number,
  day: number
): ObservanceItem[] {
  const dhakaLocalDate = new Date(year, month - 1, day);
  const bengali = getWestBengalBengaliDate(dhakaLocalDate);
  const bengaliMonth = bengali.monthIndex + 1;

  const matches = OBSERVANCES_DATA.filter((item) => {
    if (item.calendar === 'gregorian') {
      return item.month === month && item.day === day;
    }
    if (item.id === 'bn-chaitra-sankranti') {
      return (
        bengaliMonth === 12 &&
        (bengali.day === bengali.monthLength || bengali.day === 30)
      );
    }
    return item.month === bengaliMonth && item.day === bengali.day;
  });

  return [...matches].sort(
    (a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]
  );
}

export function getObservancesForDayKey(dayKey: string): ObservanceItem[] {
  const [yStr, mStr, dStr] = dayKey.split('-');
  const year = Number.parseInt(yStr, 10);
  const month = Number.parseInt(mStr, 10);
  const day = Number.parseInt(dStr, 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return [];
  }
  return getObservancesForCivilDate(year, month, day);
}

export function getTodayObservances(now: Date = new Date()): ObservanceItem[] {
  const dhaka = getDhakaCivilDateParts(now);
  return getObservancesForCivilDate(dhaka.year, dhaka.month, dhaka.day);
}
