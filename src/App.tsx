/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import WorldwideHotelDirectory from '../WorldwideHotelDirectory';
import { PreviewFlightResults, StaysPreview, PreviewBanner, type PreviewSearchParams } from './PreviewTravel';
import {
  buildAviasalesSearchUrl,
  buildAviasalesParams,
  formatIataDateDDMM,
} from './utils/flightRouting';

interface BookedTrip {
  id: string;
  airline: string;
  flightNo: string;
  origin: string;
  destination: string;
  date: string;
  price: number;
  passengerName: string;
  seat: string;
  status: string;
}

interface MultiCitySegment {
  id: string;
  origin: Airport;
  destination: Airport;
  date: Date | null;
}

interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
  tips?: string[];
  links?: { label: string; url: string }[];
  timestamp: string;
}

interface Airport {
  code: string;
  cityAr: string;
  nameAr: string;
  countryAr: string;
  cityEn: string;
  countryEn: string;
  nameEn?: string;
}

interface CurrencyOption {
  code: string;
  nameAr: string;
  symbol: string;
  rateToSar: number;
}

const CURRENCIES_DATA: CurrencyOption[] = [
  { code: 'SAR', nameAr: 'ريال سعودي', symbol: 'ر.س', rateToSar: 1.0 },
  { code: 'AED', nameAr: 'درهم إماراتي', symbol: 'د.إ', rateToSar: 0.98 },
  { code: 'KWD', nameAr: 'دينار كويتي', symbol: 'د.ك', rateToSar: 0.082 },
  { code: 'OMR', nameAr: 'ريال عماني', symbol: 'ر.ع', rateToSar: 0.102 },
  { code: 'BHD', nameAr: 'دينار بحريني', symbol: 'د.ب', rateToSar: 0.10 },
  { code: 'QAR', nameAr: 'ريال قطري', symbol: 'ر.ق', rateToSar: 0.97 },
  { code: 'USD', nameAr: 'دولار أمريكي', symbol: '$', rateToSar: 0.27 },
  { code: 'EUR', nameAr: 'يورو', symbol: '€', rateToSar: 0.25 },
];

const AIRPORTS_DATA: Airport[] = [
  // Saudi Arabia
  { code: 'JED', cityAr: 'جدة', nameAr: 'مطار الملك عبد العزيز الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Jeddah', countryEn: 'Saudi Arabia' },
  { code: 'RUH', cityAr: 'الرياض', nameAr: 'مطار الملك خالد الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Riyadh', countryEn: 'Saudi Arabia' },
  { code: 'DMM', cityAr: 'الدمام', nameAr: 'مطار الملك فهد الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Dammam', countryEn: 'Saudi Arabia' },
  { code: 'MED', cityAr: 'المدينة المنورة', nameAr: 'مطار الأمير محمد بن عبد العزيز الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Medina', countryEn: 'Saudi Arabia' },
  { code: 'TIF', cityAr: 'الطائف', nameAr: 'مطار الطائف الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Taif', countryEn: 'Saudi Arabia' },
  { code: 'AHB', cityAr: 'أبها', nameAr: 'مطار أبها الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Abha', countryEn: 'Saudi Arabia' },
  { code: 'ELQ', cityAr: 'القصيم', nameAr: 'مطار الأمير نايف بن عبد العزيز الدولي', countryAr: 'المملكة العربية السعودية', cityEn: 'Qassim', countryEn: 'Saudi Arabia' },

  // UAE & GCC
  { code: 'DXB', cityAr: 'دبي', nameAr: 'مطار دبي الدولي', countryAr: 'الإمارات العربية المتحدة', cityEn: 'Dubai', countryEn: 'UAE' },
  { code: 'AUH', cityAr: 'أبوظبي', nameAr: 'مطار زايد الدولي', countryAr: 'الإمارات العربية المتحدة', cityEn: 'Abu Dhabi', countryEn: 'UAE' },
  { code: 'SHJ', cityAr: 'الشارقة', nameAr: 'مطار الشارقة الدولي', countryAr: 'الإمارات العربية المتحدة', cityEn: 'Sharjah', countryEn: 'UAE' },
  { code: 'DOH', cityAr: 'الدوحة', nameAr: 'مطار حمد الدولي', countryAr: 'قطر', cityEn: 'Doha', countryEn: 'Qatar' },
  { code: 'KWI', cityAr: 'الكويت', nameAr: 'مطار الكويت الدولي', countryAr: 'الكويت', cityEn: 'Kuwait City', countryEn: 'Kuwait' },
  { code: 'BAH', cityAr: 'المنامة', nameAr: 'مطار البحرين الدولي', countryAr: 'البحرين', cityEn: 'Bahrain', countryEn: 'Bahrain' },
  { code: 'MCT', cityAr: 'مسقط', nameAr: 'مطار مسقط الدولي', countryAr: 'عمان', cityEn: 'Muscat', countryEn: 'Oman' },
  { code: 'AMM', cityAr: 'عمان', nameAr: 'مطار الملكة علياء الدولي', countryAr: 'الأردن', cityEn: 'Amman', countryEn: 'Jordan' },
  { code: 'BEY', cityAr: 'بيروت', nameAr: 'مطار بيروت رفيق الحريري الدولي', countryAr: 'لبنان', cityEn: 'Beirut', countryEn: 'Lebanon' },

  // USA (All major states & hubs)
  { code: 'JFK', cityAr: 'نيويورك', nameAr: 'مطار جون إف كينيدي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'New York', countryEn: 'USA' },
  { code: 'LGA', cityAr: 'نيويورك', nameAr: 'مطار لاغوارديا', countryAr: 'الولايات المتحدة', cityEn: 'New York', countryEn: 'USA' },
  { code: 'EWR', cityAr: 'نيويورك / نيوارك', nameAr: 'مطار نيوارك ليبرتي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Newark', countryEn: 'USA' },
  { code: 'LAX', cityAr: 'لوس أنجلوس', nameAr: 'مطار لوس أنجلوس الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Los Angeles', countryEn: 'USA' },
  { code: 'ORD', cityAr: 'شيكاغو', nameAr: 'مطار أوهير الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Chicago', countryEn: 'USA' },
  { code: 'MDW', cityAr: 'شيكاغو', nameAr: 'مطار ميدواي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Chicago', countryEn: 'USA' },
  { code: 'IAD', cityAr: 'واشنطن العاصمة', nameAr: 'مطار دالاس الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Washington DC', countryEn: 'USA' },
  { code: 'DCA', cityAr: 'واشنطن العاصمة', nameAr: 'مطار رونالد ريغان الوطني', countryAr: 'الولايات المتحدة', cityEn: 'Washington DC', countryEn: 'USA' },
  { code: 'MIA', cityAr: 'ميامي', nameAr: 'مطار ميامي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Miami', countryEn: 'USA' },
  { code: 'FLL', cityAr: 'فورت لودرديل', nameAr: 'مطار فورت لودرديل هوليوود الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Fort Lauderdale', countryEn: 'USA' },
  { code: 'SFO', cityAr: 'سان فرانسيسكو', nameAr: 'مطار سان فرانسيسكو الدولي', countryAr: 'الولايات المتحدة', cityEn: 'San Francisco', countryEn: 'USA' },
  { code: 'BOS', cityAr: 'بوسطن', nameAr: 'مطار لوجان الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Boston', countryEn: 'USA' },
  { code: 'ATL', cityAr: 'أتلانتا', nameAr: 'مطار هارتسفيلد جاكسون أتلانتا الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Atlanta', countryEn: 'USA' },
  { code: 'DFW', cityAr: 'دالاس / فورت وورث', nameAr: 'مطار دالاس فورت وورث الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Dallas', countryEn: 'USA' },
  { code: 'IAH', cityAr: 'هيوستن', nameAr: 'مطار جورج بوش الإنتريكونتيننتال', countryAr: 'الولايات المتحدة', cityEn: 'Houston', countryEn: 'USA' },
  { code: 'SEA', cityAr: 'سياتل', nameAr: 'مطار سياتل تاكوما الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Seattle', countryEn: 'USA' },
  { code: 'LAS', cityAr: 'لاس فيغاس', nameAr: 'مطار هاري ريد الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Las Vegas', countryEn: 'USA' },
  { code: 'MCO', cityAr: 'أورلاندو', nameAr: 'مطار أورلاندو الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Orlando', countryEn: 'USA' },
  { code: 'DEN', cityAr: 'دنفر', nameAr: 'مطار دنفر الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Denver', countryEn: 'USA' },
  { code: 'PHX', cityAr: 'فينيكس', nameAr: 'مطار فينيكس سكاي هاربر الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Phoenix', countryEn: 'USA' },
  { code: 'SAN', cityAr: 'سان دييغو', nameAr: 'مطار سان دييغو الدولي', countryAr: 'الولايات المتحدة', cityEn: 'San Diego', countryEn: 'USA' },
  { code: 'TPA', cityAr: 'تامبا', nameAr: 'مطار تامبا الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Tampa', countryEn: 'USA' },
  { code: 'PDX', cityAr: 'بورتلاند', nameAr: 'مطار بورتلاند الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Portland', countryEn: 'USA' },
  { code: 'HNL', cityAr: 'هونولولو', nameAr: 'مطار دانيل ك. إينوي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Honolulu', countryEn: 'USA' },
  { code: 'SLC', cityAr: 'سولت ليك سيتي', nameAr: 'مطار سولت ليك سيتي الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Salt Lake City', countryEn: 'USA' },
  { code: 'DTW', cityAr: 'ديترويت', nameAr: 'مطار ديترويت متروبوليتان', countryAr: 'الولايات المتحدة', cityEn: 'Detroit', countryEn: 'USA' },
  { code: 'MSP', cityAr: 'مينابوليس', nameAr: 'مطار منيابولس سانت بول الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Minneapolis', countryEn: 'USA' },
  { code: 'PHL', cityAr: 'فيلادلفيا', nameAr: 'مطار فيلادلفيا الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Philadelphia', countryEn: 'USA' },
  { code: 'CLT', cityAr: 'شارلوت', nameAr: 'مطار شارلوت دوغلاس الدولي', countryAr: 'الولايات المتحدة', cityEn: 'Charlotte', countryEn: 'USA' },

  // Europe (UK, France, Germany, Spain, Italy, etc.)
  { code: 'LHR', cityAr: 'لندن', nameAr: 'مطار هيترو لندن', countryAr: 'المملكة المتحدة', cityEn: 'London', countryEn: 'UK' },
  { code: 'LGW', cityAr: 'لندن', nameAr: 'مطار جاتويك لندن', countryAr: 'المملكة المتحدة', cityEn: 'London', countryEn: 'UK' },
  { code: 'STN', cityAr: 'لندن', nameAr: 'مطار ستانستد لندن', countryAr: 'المملكة المتحدة', cityEn: 'London', countryEn: 'UK' },
  { code: 'LCY', cityAr: 'لندن', nameAr: 'مطار لندن سيتي', countryAr: 'المملكة المتحدة', cityEn: 'London', countryEn: 'UK' },
  { code: 'CDG', cityAr: 'باريس', nameAr: 'مطار شارل ديغول الدولي', countryAr: 'فرنسا', cityEn: 'Paris', countryEn: 'France' },
  { code: 'ORY', cityAr: 'باريس', nameAr: 'مطار أورلي', countryAr: 'فرنسا', cityEn: 'Paris', countryEn: 'France' },
  { code: 'FCO', cityAr: 'روما', nameAr: 'مطار ليوناردو دا فينشي فيوميچينو', countryAr: 'إيطاليا', cityEn: 'Rome', countryEn: 'Italy' },
  { code: 'CIA', cityAr: 'روما', nameAr: 'مطار روما شيامبينو', countryAr: 'إيطاليا', cityEn: 'Rome', countryEn: 'Italy' },
  { code: 'MAD', cityAr: 'مدريد', nameAr: 'مطار أدولفو سواريز مدريد باراخاس', countryAr: 'إسبانيا', cityEn: 'Madrid', countryEn: 'Spain' },
  { code: 'BCN', cityAr: 'بارسلونا', nameAr: 'مطار بارسلونا إل برات', countryAr: 'إسبانيا', cityEn: 'Barcelona', countryEn: 'Spain' },
  { code: 'FRA', cityAr: 'فرانكفورت', nameAr: 'مطار فرانكفورت الدولي', countryAr: 'ألمانيا', cityEn: 'Frankfurt', countryEn: 'Germany' },
  { code: 'MUC', cityAr: 'ميونخ', nameAr: 'مطار ميونخ الدولي', countryAr: 'ألمانيا', cityEn: 'Munich', countryEn: 'Germany' },
  { code: 'AMS', cityAr: 'أمستردام', nameAr: 'مطار سخيبول أمستردام', countryAr: 'هولندا', cityEn: 'Amsterdam', countryEn: 'Netherlands' },
  { code: 'ZRH', cityAr: 'زيورخ', nameAr: 'مطار زيورخ الدولي', countryAr: 'سويسرا', cityEn: 'Zurich', countryEn: 'Switzerland' },
  { code: 'VIE', cityAr: 'فيينا', nameAr: 'مطار فيينا الدولي', countryAr: 'النمسا', cityEn: 'Vienna', countryEn: 'Austria' },
  { code: 'BRU', cityAr: 'بروكسل', nameAr: 'مطار بروكسل الدولي', countryAr: 'بلجيكا', cityEn: 'Brussels', countryEn: 'Belgium' },
  { code: 'ATH', cityAr: 'أثينا', nameAr: 'مطار أثينا الدولي', countryAr: 'اليونان', cityEn: 'Athens', countryEn: 'Greece' },
  { code: 'LIS', cityAr: 'لشبونة', nameAr: 'مطار لشبونة هومبرتو دلجادو', countryAr: 'البرتغال', cityEn: 'Lisbon', countryEn: 'Portugal' },
  { code: 'DUB', cityAr: 'دوبلن', nameAr: 'مطار دوبلن الدولي', countryAr: 'أيرلندا', cityEn: 'Dublin', countryEn: 'Ireland' },
  { code: 'WAW', cityAr: 'وارسو', nameAr: 'مطار شوپن وارسو', countryAr: 'بولندا', cityEn: 'Warsaw', countryEn: 'Poland' },
  { code: 'ARN', cityAr: 'ستوكهولم', nameAr: 'مطار ستوكهولم أرلاندا', countryAr: 'السويد', cityEn: 'Stockholm', countryEn: 'Sweden' },
  { code: 'CPH', cityAr: 'كوبنهاغن', nameAr: 'مطار كوبنهاغن', countryAr: 'الدنمارك', cityEn: 'Copenhagen', countryEn: 'Denmark' },

  // Morocco (All major passenger airports requested)
  { code: 'CMN', cityAr: 'الدار البيضاء', nameAr: 'مطار محمد الخامس الدولي', countryAr: 'المغرب', cityEn: 'Casablanca', countryEn: 'Morocco' },
  { code: 'RAK', cityAr: 'مراكش', nameAr: 'مطار مراكش المنارة الدولي', countryAr: 'المغرب', cityEn: 'Marrakech', countryEn: 'Morocco' },
  { code: 'RBA', cityAr: 'الرباط', nameAr: 'مطار الرباط سلا', countryAr: 'المغرب', cityEn: 'Rabat', countryEn: 'Morocco' },
  { code: 'AGA', cityAr: 'أغادير', nameAr: 'مطار أغادير المسيرة', countryAr: 'المغرب', cityEn: 'Agadir', countryEn: 'Morocco' },
  { code: 'TNG', cityAr: 'طنجة', nameAr: 'مطار طنجة ابن بطوطة الدولي', countryAr: 'المغرب', cityEn: 'Tangier', countryEn: 'Morocco' },
  { code: 'FEZ', cityAr: 'فاس', nameAr: 'مطار فاس سايس الدولي', countryAr: 'المغرب', cityEn: 'Fez', countryEn: 'Morocco' },
  { code: 'OUD', cityAr: 'وجدة', nameAr: 'مطار وجدة أنجاد الدولي', countryAr: 'المغرب', cityEn: 'Oujda', countryEn: 'Morocco' },
  { code: 'NDR', cityAr: 'الناظور', nameAr: 'مطار الناظور العروي', countryAr: 'المغرب', cityEn: 'Nador', countryEn: 'Morocco' },

  // Africa (Cairo, Johannesburg, Nairobi, Lagos, Dakar, Addis Ababa, etc.)
  { code: 'CAI', cityAr: 'القاهرة', nameAr: 'مطار القاهرة الدولي', countryAr: 'مصر', cityEn: 'Cairo', countryEn: 'Egypt' },
  { code: 'SSH', cityAr: 'شرم الشيخ', nameAr: 'مطار شرم الشيخ الدولي', countryAr: 'مصر', cityEn: 'Sharm El Sheikh', countryEn: 'Egypt' },
  { code: 'HRG', cityAr: 'الغردقة', nameAr: 'مطار الغردقة الدولي', countryAr: 'مصر', cityEn: 'Hurghada', countryEn: 'Egypt' },
  { code: 'LXR', cityAr: 'الأقصر', nameAr: 'مطار الأقصر الدولي', countryAr: 'مصر', cityEn: 'Luxor', countryEn: 'Egypt' },
  { code: 'JNB', cityAr: 'جوهانسبرغ', nameAr: 'مطار أور تامبو الدولي', countryAr: 'جنوب أفريقيا', cityEn: 'Johannesburg', countryEn: 'South Africa' },
  { code: 'CPT', cityAr: 'كيب تاون', nameAr: 'مطار كيب تاون الدولي', countryAr: 'جنوب أفريقيا', cityEn: 'Cape Town', countryEn: 'South Africa' },
  { code: 'NBO', cityAr: 'نيروبي', nameAr: 'مطار جومو كينياتا الدولي', countryAr: 'كينيا', cityEn: 'Nairobi', countryEn: 'Kenya' },
  { code: 'LOS', cityAr: 'لاغوس', nameAr: 'مطار مورتالا محمد الدولي', countryAr: 'نيجيريا', cityEn: 'Lagos', countryEn: 'Nigeria' },
  { code: 'DSS', cityAr: 'داكار', nameAr: 'مطار بليز دياني الدولي', countryAr: 'السنغال', cityEn: 'Dakar', countryEn: 'Senegal' },
  { code: 'ADD', cityAr: 'أديس أبابا', nameAr: 'مطار أديس أبابا بول الدولي', countryAr: 'إثيوبيا', cityEn: 'Addis Ababa', countryEn: 'Ethiopia' },
  { code: 'TUN', cityAr: 'تونس', nameAr: 'مطار تونس قرطاج الدولي', countryAr: 'تونس', cityEn: 'Tunis', countryEn: 'Tunisia' },
  { code: 'ALG', cityAr: 'الجزائر', nameAr: 'مطار هواري بومدين الدولي', countryAr: 'الجزائر', cityEn: 'Algiers', countryEn: 'Algeria' },
  { code: 'DAR', cityAr: 'دار السلام', nameAr: 'مطار جوليوس نيريري الدولي', countryAr: 'تنزانيا', cityEn: 'Dar es Salaam', countryEn: 'Tanzania' },
  { code: 'ACC', cityAr: 'أكرا', nameAr: 'مطار كوتوكا الدولي', countryAr: 'غانا', cityEn: 'Accra', countryEn: 'Ghana' },
  { code: 'EBB', cityAr: 'عنتيبي', nameAr: 'مطار عنتيبي الدولي', countryAr: 'أوغندا', cityEn: 'Entebbe', countryEn: 'Uganda' },

  // Turkey, Asia, and Pacific
  { code: 'IST', cityAr: 'إسطنبول', nameAr: 'مطار إسطنبول الدولي', countryAr: 'تركيا', cityEn: 'Istanbul', countryEn: 'Turkey' },
  { code: 'SAW', cityAr: 'إسطنبول', nameAr: 'مطار صبيحة كوكجن الدولي', countryAr: 'تركيا', cityEn: 'Istanbul', countryEn: 'Turkey' },
  { code: 'AYT', cityAr: 'أنطاليا', nameAr: 'مطار أنطاليا الدولي', countryAr: 'تركيا', cityEn: 'Antalya', countryEn: 'Turkey' },
  { code: 'BKK', cityAr: 'بانكوك', nameAr: 'مطار سوفارنابومي الدولي', countryAr: 'تايلاند', cityEn: 'Bangkok', countryEn: 'Thailand' },
  { code: 'SIN', cityAr: 'سنغافورة', nameAr: 'مطار شانغي سنغافورة', countryAr: 'سنغافورة', cityEn: 'Singapore', countryEn: 'Singapore' },
  { code: 'KUL', cityAr: 'كوالالمبور', nameAr: 'مطار كوالالمبور الدولي', countryAr: 'ماليزيا', cityEn: 'Kuala Lumpur', countryEn: 'Malaysia' },
  { code: 'HND', cityAr: 'طوكيو', nameAr: 'مطار هانيدا الدولي', countryAr: 'اليابان', cityEn: 'Tokyo', countryEn: 'Japan' },
  { code: 'NRT', cityAr: 'طوكيو', nameAr: 'مطار ناريتا الدولي', countryAr: 'اليابان', cityEn: 'Tokyo', countryEn: 'Japan' },
  { code: 'ICN', cityAr: 'سيول', nameAr: 'مطار إنتشون الدولي', countryAr: 'كوريا الجنوبية', cityEn: 'Seoul', countryEn: 'South Korea' },
  { code: 'PEK', cityAr: 'بكين', nameAr: 'مطار بكين العاصمة الدولي', countryAr: 'الصين', cityEn: 'Beijing', countryEn: 'China' },
  { code: 'PVG', cityAr: 'شانغهاي', nameAr: 'مطار شانغهاي بودنغ الدولي', countryAr: 'الصين', cityEn: 'Shanghai', countryEn: 'China' },
  { code: 'HKG', cityAr: 'هونغ كونغ', nameAr: 'مطار هونغ كونغ الدولي', countryAr: 'هونغ كونغ', cityEn: 'Hong Kong', countryEn: 'Hong Kong' },
  { code: 'DEL', cityAr: 'نيودلهي', nameAr: 'مطار أنديرا غاندي الدولي', countryAr: 'الهند', cityEn: 'New Delhi', countryEn: 'India' },
  { code: 'BOM', cityAr: 'مومباي', nameAr: 'مطار تشاتراباتي شيفاجي الدولي', countryAr: 'الهند', cityEn: 'Mumbai', countryEn: 'India' },
  { code: 'SYD', cityAr: 'سيدني', nameAr: 'مطار سيدني كينغسفورد سميث', countryAr: 'أستراليا', cityEn: 'Sydney', countryEn: 'Australia' },
  { code: 'MEL', cityAr: 'ملبورن', nameAr: 'مطار ملبورن الدولي', countryAr: 'أستراليا', cityEn: 'Melbourne', countryEn: 'Australia' },
  { code: 'AKL', cityAr: 'أوكلاند', nameAr: 'مطار أوكلاند الدولي', countryAr: 'نيوزيلندا', cityEn: 'Auckland', countryEn: 'New Zealand' },
];

interface StayParams {
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
}

// Klook city IDs used by the Travelpayouts tours widget (same IDs as Klook hotel search).
const KLOOK_TOUR_CITIES: Record<string, string> = {
  makkah: '701877', madinah: '701873', jeddah: '701613', riyadh: '701697',
  dubai: '78', istanbul: '186', marrakesh: '289', marrakech: '289',
};

// Affiliate booking link for a hotel (or a whole city when no hotel name is given).
// /go/hotel is handled by the Cloudflare Worker and redirects to Klook via Travelpayouts.
function hotelStayLink(city: string, hotelName: string, stay?: StayParams): string {
  const params = new URLSearchParams({ city });
  if (hotelName) params.set('name', hotelName);
  if (stay?.checkIn) params.set('in', stay.checkIn);
  if (stay?.checkOut) params.set('out', stay.checkOut);
  if (stay?.guests) params.set('guests', String(stay.guests));
  if (stay?.rooms) params.set('rooms', String(stay.rooms));
  return '/go/hotel?' + params.toString();
}

interface HotelDirectoryProperty {
  en: string;
  ar?: string;
  url: string;
}

interface HotelDirectoryCity {
  key: string;
  ar: string;
  en: string;
  properties: HotelDirectoryProperty[];
}

const featuredHotelCities: HotelDirectoryCity[] = [
  { key: "makkah", ar: "مكة", en: "Makkah", properties: [
    {"en":"Abraj Al Tayseer Tuwa Hotel","url":"https://www.ihg.com/spnd/hotels/us/en/makkah/qcatm/hoteldetail"},
    {"en":"Conrad Jabal Omar Makkah","url":"https://www.hilton.com/en/hotels/makcici-conrad-jabal-omar-makkah/"},
    {"en":"DoubleTree by Hilton Jabal Omar Makkah","url":"https://www.hilton.com/en/hotels/makdmdi-doubletree-jabal-omar-makkah/"},
    {"en":"DoubleTree by Hilton Makkah Aziziyah","url":"https://www.hilton.com/en/hotels/makdtdi-doubletree-makkah-aziziyah/"},
    {"en":"Hilton Hotel & Convention Jabal Omar Makkah","url":"https://www.hilton.com/en/hotels/makchhi-hilton-hotel-and-convention-jabal-omar-makkah/"},
    {"en":"Hilton Suites Jabal Omar Makkah","url":"https://www.hilton.com/en/hotels/maksuhi-hilton-suites-jabal-omar-makkah/"},
    {"en":"Ibis Styles Makkah","url":"https://makkah-madinah.accor.com/hotels/ibis-styles-makkah/"},
    {"en":"InterContinental Dar Al Tawhid Makkah","url":"https://www.ihg.com/intercontinental/hotels/us/en/makkah/qcahd/hoteldetail"},
    {"en":"Makkah Al Aziziah","url":"https://www.ihg.com/spnd/hotels/us/en/makkah/qcamh/hoteldetail"},
    {"en":"Makkah Clock Royal Tower, A Fairmont Hotel","url":"https://makkah-madinah.accor.com/hotels/makkah-clock-royal-tower-a-fairmont-hotel/","ar":"فيرمونت برج الساعة"},
    {"en":"Mercure Makkah Aziziah","url":"https://makkah-madinah.accor.com/hotels/mercure-makkah-aziziah/"},
    {"en":"Mövenpick Hajar Tower Makkah","url":"https://makkah-madinah.accor.com/hotels/movenpick-hotel-residence-makkah-hajar-tower/"},
    {"en":"Novotel Makkah Thakher City","url":"https://makkah-madinah.accor.com/hotels/novotel-makkah-thakher-city/"},
    {"en":"Novotel Residences Makkah","url":"https://makkah-madinah.accor.com/hotels/novotel-residences-makkah/"},
    {"en":"Pullman ZamZam Makkah","url":"https://makkah-madinah.accor.com/hotels/pullman-zamzam-makkah/"},
    {"en":"Raffles Makkah Palace","url":"https://makkah-madinah.accor.com/hotels/raffles-makkah-palace/"},
    {"en":"Spark by Hilton Makkah Aziziyah","url":"https://www.hilton.com/en/hotels/makazpe-spark-makkah-aziziyah/"},
    {"en":"Swissôtel Al Maqam Makkah","url":"https://makkah-madinah.accor.com/hotels/swissotel-al-maqam-makkah/"},
    {"en":"Swissôtel Makkah","url":"https://makkah-madinah.accor.com/hotels/swissotel-hotel-makkah/","ar":"سويس أوتيل مكة"},
    {"en":"voco Makkah","url":"https://www.ihg.com/voco/hotels/us/en/makkah/qcaks/hoteldetail"},
    {"en":"Wirgan Al Noor, Tapestry Collection by Hilton","url":"https://www.hilton.com/en/hotels/makwiup-wirgan-al-noor/"},
  ] },
  { key: "madinah", ar: "المدينة المنورة", en: "Madinah", properties: [
    {"en":"Crowne Plaza Madinah","url":"https://www.ihg.com/crowneplaza/hotels/us/en/madinah/medin/hoteldetail"},
    {"en":"Diyar Ajwa, Tapestry Collection by Hilton","url":"https://www.hilton.com/en/hotels/medinup-diyar-ajwa-tapestry-collection-by-hilton/"},
    {"en":"DoubleTree by Hilton Madinah Gate","url":"https://www.hilton.com/en/hotels/medmgdi-doubletree-madinah-gate/"},
    {"en":"Hampton by Hilton Madinah Central District","url":"https://www.hilton.com/en/hotels/medamhx-hampton-madinah-central-district/"},
    {"en":"InterContinental Dar Al Hijra IC Madinah","url":"https://www.ihg.com/intercontinental/hotels/us/en/madinah/medhb/hoteldetail"},
    {"en":"InterContinental Dar Al Iman Madinah","url":"https://www.ihg.com/intercontinental/hotels/us/en/madinah/medha/hoteldetail"},
    {"en":"Madinah Hilton","url":"https://www.hilton.com/en/hotels/medhihi-madinah-hilton/"},
    {"en":"New Madinah Hotel","url":"https://www.ihg.com/spnd/hotels/us/en/madinah/medvm/hoteldetail"},
  ] },
  { key: "jeddah", ar: "جدة", en: "Jeddah", properties: [
    {"en":"Crowne Plaza Jeddah Al Salam","url":"https://www.ihg.com/crowneplaza/hotels/us/en/jeddah/jedja/hoteldetail"},
    {"en":"DoubleTree by Hilton Jeddah Al Andalus Mall","url":"https://www.hilton.com/en/hotels/jeddydi-doubletree-jeddah-al-andalus-mall/"},
    {"en":"DoubleTree by Hilton Jeddah Al Nahda","url":"https://www.hilton.com/en/hotels/jedandi-doubletree-jeddah-al-nahda/"},
    {"en":"Hampton by Hilton Jeddah Souq7","url":"https://www.hilton.com/en/hotels/jedjihx-hampton-jeddah-souq7/"},
    {"en":"Holiday Inn Jeddah Gateway","url":"https://www.ihg.com/holidayinn/hotels/us/en/jeddah/jedpr/hoteldetail"},
    {"en":"InterContinental Jeddah","url":"https://www.ihg.com/intercontinental/hotels/us/en/jeddah/jedha/hoteldetail"},
    {"en":"Jeddah Hilton","url":"https://www.hilton.com/en/hotels/jedhihi-jeddah-hilton-hotel/","ar":"هيلتون جدة"},
    {"en":"The Hotel Galleria Jeddah, Curio Collection by Hilton","url":"https://www.hilton.com/en/hotels/jedgaqq-the-hotel-galleria-jeddah/"},
    {"en":"voco Jeddah Gate","url":"https://www.ihg.com/voco/hotels/us/en/jeddah/jedvc/hoteldetail"},
    {"en":"Waldorf Astoria Jeddah - Qasr Al Sharq","url":"https://www.hilton.com/en/hotels/jedwawa-waldorf-astoria-jeddah-qasr-al-sharq/"},
    {"en":"Centro Salama","url":"https://www.rotana.com/centrohotels/kingdomofsaudiarabia/jeddah/centrosalama/accommodation"},
    {"en":"Centro Shaheen Jeddah by Rotana","url":"https://www.rotana.com/centrohotels/kingdomofsaudiarabia/jeddah/centroshaheen"},
    {"en":"The Ritz-Carlton, Jeddah","url":"https://www.marriott.com/en-us/offers/destinations/saudi-arabia/jeddah.mi","ar":"الريتز كارلتون جدة"},
  ] },
  { key: "riyadh", ar: "الرياض", en: "Riyadh", properties: [
    {"en":"Fairmont Riyadh","url":"https://www.fairmont.com/en/hotels/riyadh/fairmont-riyadh.html","ar":"فيرمونت الرياض"},
    {"en":"Crowne Plaza Riyadh - Al Takhassusi","url":"https://www.ihg.com/crowneplaza/hotels/us/en/riyadh/ruhta/hoteldetail"},
    {"en":"Crowne Plaza Riyadh Al Waha","url":"https://www.ihg.com/crowneplaza/hotels/us/en/riyadh/ruhaw/hoteldetail"},
    {"en":"Crowne Plaza Riyadh Palace","url":"https://www.ihg.com/crowneplaza/hotels/us/en/riyadh/ruhrp/hoteldetail"},
    {"en":"Crowne Plaza Riyadh RDC Hotel & Convention","url":"https://www.ihg.com/crowneplaza/hotels/us/en/riyadh/ruhit/hoteldetail"},
    {"en":"Hilton Riyadh Hotel & Residences","url":"https://www.hilton.com/en/hotels/ruhchhi-hilton-riyadh-hotel-and-residences/"},
    {"en":"Hilton Riyadh King Saud University","url":"https://www.hilton.com/en/hotels/ruhkshi-hilton-riyadh-king-saud-university/"},
    {"en":"Hilton Riyadh Olaya","url":"https://www.hilton.com/en/hotels/ruhkfhi-hilton-riyadh-olaya/"},
    {"en":"Holiday Inn Riyadh - Al Qasr","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhaq/hoteldetail"},
    {"en":"Holiday Inn Riyadh - Izdihar","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhap/hoteldetail"},
    {"en":"Holiday Inn Riyadh - Meydan","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhhi/hoteldetail"},
    {"en":"Holiday Inn Riyadh - Olaya","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhol/hoteldetail"},
    {"en":"Holiday Inn Riyadh Al Malaz","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhra/hoteldetail"},
    {"en":"Holiday Inn Riyadh Rose Yard","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhry/hoteldetail"},
    {"en":"Holiday Inn Riyadh The Business District","url":"https://www.ihg.com/holidayinn/hotels/us/en/riyadh/ruhbd/hoteldetail"},
    {"en":"InterContinental Durrat Al Riyadh Resort & Spa","url":"https://www.ihg.com/intercontinental/hotels/us/en/riyadh/ruhrr/hoteldetail"},
    {"en":"InterContinental Riyadh","url":"https://www.ihg.com/intercontinental/hotels/us/en/riyadh/ruhha/hoteldetail"},
    {"en":"Kimpton KAFD Riyadh","url":"https://www.ihg.com/kimptonhotels/hotels/us/en/riyadh/ruhka/hoteldetail"},
    {"en":"Noted Collection Cantonal Hotel Riyadh","url":"https://www.ihg.com/noted-collection/hotels/us/en/riyadh/ruhno/hoteldetail"},
    {"en":"voco Riyadh","url":"https://www.ihg.com/voco/hotels/us/en/riyadh/ruhsd/hoteldetail"},
  ] },
  { key: "khobar", ar: "الخبر", en: "Al Khobar", properties: [
    {"en":"Carlton Al Moaibed Hotel","url":"https://www.ihg.com/spnd/hotels/us/en/khobar/dhaar/hoteldetail"},
    {"en":"Crowne Plaza Al Khobar","url":"https://www.ihg.com/crowneplaza/hotels/us/en/al-khobar/dhakb/hoteldetail"},
    {"en":"Hilton Al Khobar King Fahd Causeway","url":"https://www.hilton.com/en/hotels/dmmkfhi-hilton-al-khobar-king-fahd-causeway/"},
    {"en":"Holiday Inn & Suites Al Khobar","url":"https://www.ihg.com/holidayinn/hotels/us/en/al-khobar/dhasa/hoteldetail"},
    {"en":"Holiday Inn Al Khobar","url":"https://www.ihg.com/holidayinn/hotels/us/en/al-khobar/dhaal/hoteldetail"},
    {"en":"Holiday Inn Al Khobar - Corniche","url":"https://www.ihg.com/holidayinn/hotels/us/en/al-khobar/dhaak/hoteldetail"},
    {"en":"InterContinental Al Khobar","url":"https://www.ihg.com/intercontinental/hotels/us/en/al-khobar/dhaha/hoteldetail"},
    {"en":"Staybridge Suites Al Khobar","url":"https://www.ihg.com/staybridge/hotels/us/en/al-khobar/dhasb/hoteldetail"},
    {"en":"Staybridge Suites Al Khobar City","url":"https://www.ihg.com/staybridge/hotels/us/en/al-khobar/dhaao/hoteldetail"},
    {"en":"voco Al Khobar","url":"https://www.ihg.com/voco/hotels/us/en/al-khobar/dhako/hoteldetail"},
  ] },
  { key: "dammam", ar: "الدمام", en: "Dammam", properties: [
    {"en":"Hilton Dammam Airport","url":"https://www.hilton.com/en/hotels/dmmsahi-hilton-dammam-airport/"},
  ] },
  { key: "dubai", ar: "دبي", en: "Dubai", properties: [
    {"en":"Crowne Plaza Dubai - Deira","url":"https://www.ihg.com/crowneplaza/hotels/us/en/dubai/dxbcp/hoteldetail"},
    {"en":"Crowne Plaza Dubai - Festival City","url":"https://www.ihg.com/crowneplaza/hotels/us/en/dubai/dubfc/hoteldetail"},
    {"en":"Crowne Plaza Dubai Jumeirah","url":"https://www.ihg.com/crowneplaza/hotels/us/en/dubai/dxbjd/hoteldetail"},
    {"en":"Crowne Plaza Dubai Marina","url":"https://www.ihg.com/crowneplaza/hotels/us/en/dubai/dxbmr/hoteldetail"},
    {"en":"Garner Hotel Dubai Al Jaddaf","url":"https://www.ihg.com/garner-hotels/hotels/us/en/dubai/dxbba/hoteldetail"},
    {"en":"Hilton Dubai Al Habtoor City","url":"https://www.hilton.com/en/hotels/dxbahhi-hilton-dubai-al-habtoor-city/"},
    {"en":"Hilton Dubai Creek Hotel & Residences","url":"https://www.hilton.com/en/hotels/dxbjchi-hilton-dubai-creek-hotel-and-residences/"},
    {"en":"Hilton Dubai Jumeirah","url":"https://www.hilton.com/en/hotels/dxbjbhi-hilton-dubai-jumeirah/"},
    {"en":"Hilton Dubai Palm Jumeirah","url":"https://www.hilton.com/en/hotels/dxbpjhi-hilton-dubai-palm-jumeirah/"},
    {"en":"Hilton Dubai The Walk","url":"https://www.hilton.com/en/hotels/dxbbrhi-hilton-dubai-the-walk/"},
    {"en":"Holiday Inn & Suites Dubai Festival City","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dxbfc/hoteldetail"},
    {"en":"Holiday Inn & Suites Dubai Science Park","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dxbda/hoteldetail"},
    {"en":"Holiday Inn Dubai - Al Barsha","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dubhi/hoteldetail"},
    {"en":"Holiday Inn Dubai Al-Maktoum Airport","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dxbwc/hoteldetail"},
    {"en":"Holiday Inn Dubai Business Bay","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dxbby/hoteldetail"},
    {"en":"Holiday Inn Dubai Jumeirah Village Circle","url":"https://www.ihg.com/holidayinn/hotels/us/en/dubai/dxbdv/hoteldetail"},
    {"en":"Holiday Inn Express Dubai - Internet City","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/dubai/dxbic/hoteldetail"},
    {"en":"Holiday Inn Express Dubai - Jumeirah","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/dubai/dxbjm/hoteldetail"},
    {"en":"Holiday Inn Express Dubai - Safa Park","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/dubai/dxbsp/hoteldetail"},
    {"en":"Holiday Inn Express Dubai Airport","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/dubai/dxbga/hoteldetail"},
    {"en":"Hotel Indigo Dubai Downtown","url":"https://www.ihg.com/hotelindigo/hotels/us/en/dubai/dxbbp/hoteldetail"},
    {"en":"InterContinental Dubai Festival City","url":"https://www.ihg.com/intercontinental/hotels/us/en/dubai/dxbhb/hoteldetail"},
    {"en":"InterContinental Dubai Marina","url":"https://www.ihg.com/intercontinental/hotels/us/en/dubai/dxbpl/hoteldetail"},
    {"en":"InterContinental Residence Suites Dubai F.C","url":"https://www.ihg.com/intercontinental/hotels/us/en/dubai/dxbrs/hoteldetail"},
    {"en":"InterContinental Residences Dubai Business Bay","url":"https://www.ihg.com/intercontinental/hotels/us/en/dubai/dxbhc/hoteldetail"},
    {"en":"Staybridge Suites Dubai Al-Maktoum Airport","url":"https://www.ihg.com/staybridge/hotels/us/en/dubai/dxbsb/hoteldetail"},
    {"en":"Staybridge Suites Dubai Business Bay","url":"https://www.ihg.com/staybridge/hotels/us/en/dubai/dxbbu/hoteldetail"},
    {"en":"Staybridge Suites Dubai Financial Centre","url":"https://www.ihg.com/staybridge/hotels/us/en/dubai/dxbfn/hoteldetail"},
    {"en":"Staybridge Suites Dubai Internet City","url":"https://www.ihg.com/staybridge/hotels/us/en/dubai/dxbtt/hoteldetail"},
    {"en":"Vignette Collection Ciel Dubai Marina","url":"https://www.ihg.com/vignettecollection/hotels/us/en/dubai/dxbma/hoteldetail"},
    {"en":"Vignette Collection Th8 Palm Dubai Beach Resort","url":"https://www.ihg.com/vignettecollection/hotels/us/en/dubai/dxbpm/hoteldetail"},
    {"en":"voco Bonnington Dubai","url":"https://www.ihg.com/voco/hotels/us/en/dubai/dxbjl/hoteldetail"},
    {"en":"voco Dubai","url":"https://www.ihg.com/voco/hotels/us/en/dubai/dxbsz/hoteldetail"},
    {"en":"voco Dubai Monaco Heart of Europe","url":"https://www.ihg.com/voco/hotels/us/en/dubai/dxbca/hoteldetail"},
    {"en":"voco Dubai Nice The Heart of Europe","url":"https://www.ihg.com/voco/hotels/us/en/dubai/dxbnh/hoteldetail"},
    {"en":"voco Dubai The Palm","url":"https://www.ihg.com/voco/hotels/us/en/dubai/dxbpj/hoteldetail"},
  ] },
  { key: "sharjah", ar: "الشارقة", en: "Sharjah", properties: [
    {"en":"voco Sharjah","url":"https://www.ihg.com/voco/hotels/us/en/sharjah/shjvc/hoteldetail"},
  ] },
  { key: "istanbul", ar: "إسطنبول", en: "Istanbul", properties: [
    {"en":"Crowne Plaza Istanbul - Asia","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istit/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - Florya","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istfl/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - Harbiye","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istih/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - Old City","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istbm/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - Ortakoy Bosphorus","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istor/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - Oryapark","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istur/hoteldetail"},
    {"en":"Crowne Plaza Istanbul - West","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istiw/hoteldetail"},
    {"en":"Crowne Plaza Istanbul Tuzla Viaport Marina","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/isttv/hoteldetail"},
    {"en":"Crowne Plaza Istanbul Zeytinburnu","url":"https://www.ihg.com/crowneplaza/hotels/us/en/istanbul/istiz/hoteldetail"},
    {"en":"Garner Hotel Istanbul - Airport Arnavutkoy","url":"https://www.ihg.com/garner-hotels/hotels/us/en/arnavutkoy-istanbul/istfc/hoteldetail"},
    {"en":"Hilton Istanbul Airport","url":"https://www.hilton.com/en/hotels/istaphi-hilton-istanbul-airport/"},
    {"en":"Hilton Istanbul Bakirkoy","url":"https://www.hilton.com/en/hotels/istibhi-hilton-istanbul-bakirkoy/"},
    {"en":"Hilton Istanbul Bomonti Hotel & Conference Center","url":"https://www.hilton.com/en/hotels/istbhhi-hilton-istanbul-bomonti-hotel-and-conference-center/"},
    {"en":"Hilton Istanbul Bosphorus","url":"https://www.hilton.com/en/hotels/isthitw-hilton-istanbul-bosphorus/"},
    {"en":"Hilton Istanbul Kozyatagi","url":"https://www.hilton.com/en/hotels/istkohi-hilton-istanbul-kozyatagi/"},
    {"en":"Hilton Istanbul Maslak","url":"https://www.hilton.com/en/hotels/istmahi-hilton-istanbul-maslak/"},
    {"en":"Hilton Mall of Istanbul","url":"https://www.hilton.com/en/hotels/istmihi-hilton-mall-of-instanbul/"},
    {"en":"Holiday Inn Express Istanbul - Altunizade","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/istanbul/istal/hoteldetail"},
    {"en":"Holiday Inn Express Istanbul - Atakoy Metro","url":"https://www.ihg.com/holidayinnexpress/hotels/us/en/istanbul/istam/hoteldetail"},
    {"en":"Holiday Inn Istanbul - Old City","url":"https://www.ihg.com/holidayinn/hotels/us/en/istanbul/istod/hoteldetail"},
    {"en":"Holiday Inn Istanbul - Sisli","url":"https://www.ihg.com/holidayinn/hotels/us/en/istanbul/istsi/hoteldetail"},
    {"en":"InterContinental Istanbul","url":"https://www.ihg.com/intercontinental/hotels/us/en/istanbul/istha/hoteldetail"},
    {"en":"Vignette Collection L'Union Han Istanbul","url":"https://www.ihg.com/vignettecollection/hotels/us/en/istanbul/istki/hoteldetail"},
  ] },
  { key: "yalova", ar: "يالوفا", en: "Yalova", properties: [
    {"en":"Crowne Plaza Yalova","url":"https://www.ihg.com/crowneplaza/hotels/us/en/yalova/sawya/hoteldetail"},
  ] },
  { key: "marrakesh", ar: "مراكش", en: "Marrakech", properties: [
    {"en":"Fairmont Royal Palm Marrakech","url":"https://all.accor.com/hotel/B147/index.en.shtml"},
    {"en":"ibis Marrakech Centre Gare","url":"https://all.accor.com/hotel/2034/index.en.shtml"},
    {"en":"ibis Marrakech Palmeraie","url":"https://all.accor.com/hotel/6290/index.en.shtml"},
    {"en":"Ksar Char-Bagh, an SLH Hotel","url":"https://www.hilton.com/en/hotels/rakkclx-ksar-char-bagh/"},
    {"en":"Marrakech Riads Angsana Heritage Collection","url":"https://all.accor.com/hotel/B1V2/index.en.shtml"},
    {"en":"Mövenpick Marrakech","url":"https://all.accor.com/hotel/B4P6/index.en.shtml"},
    {"en":"Nobu Hotel Marrakech, an SLH Hotel","url":"https://www.hilton.com/en/hotels/raknmlx-nobu-hotel-marrakech/"},
    {"en":"Novotel Marrakech Hivernage","url":"https://all.accor.com/hotel/6218/index.en.shtml"},
    {"en":"Sofitel Marrakech Palais Imperial & Spa","url":"https://all.accor.com/hotel/3569/index.en.shtml"},
  ] },
];

function FeaturedHotels({ language, destination, stay }: { language: string; destination?: string; stay?: StayParams }) {
  const [cityKey, setCityKey] = useState('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  const arabic = language === 'ar';
  const translate = (ar: string, en: string) => arabic ? ar : en;
  const activeCity = destination ?? cityKey;
  const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').trim();
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const results = featuredHotelCities
    .filter(city => activeCity === 'all' || city.key === activeCity)
    .flatMap(city => city.properties.map(property => ({ city, property })))
    .filter(({ city, property }) => {
      const searchable = normalize([city.ar, city.en, property.ar, property.en].filter(Boolean).join(' '));
      return words.every(word => searchable.includes(word));
    });
  if (destination && !featuredHotelCities.some(city => city.key === destination)) return null;

  return (
    <section className="space-y-4" aria-label={translate('دليل الفنادق', 'Hotel directory')}>
      <div>
        <h2 className="text-xl font-bold text-slate-900">{translate('دليل الفنادق', 'Hotel directory')}</h2>
        <p className="mt-1 text-sm text-slate-600">{translate('تحقق من السعر والتوفر لتواريخك لدى شريكنا Klook.', 'Check rates and availability for your dates with our partner Klook.')}</p>
      </div>
      {!destination && (
        <div className="flex flex-wrap gap-2" aria-label={translate('فلترة حسب المدينة', 'Filter by city')}>
          {[{ key: 'all', ar: 'جميع المدن', en: 'All cities', properties: [] }, ...featuredHotelCities].map(city => (
            <button key={city.key} type="button" aria-pressed={cityKey === city.key} onClick={() => { setCityKey(city.key); setLimit(12); }} className={cityKey === city.key ? 'rounded-lg bg-blue-700 px-3 py-2 text-sm font-bold text-white' : 'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-800'}>
              {translate(city.ar, city.en)}{city.key !== 'all' && <span className="ms-1">({city.properties.length})</span>}
            </button>
          ))}
        </div>
      )}
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); setLimit(12); }} aria-label={translate('ابحث باسم الفندق أو المدينة', 'Search by hotel or city')} placeholder={translate('ابحث باسم الفندق أو المدينة', 'Search by hotel or city')} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:max-w-md" />
      <p className="text-sm text-slate-600" aria-live="polite">{translate(results.length + ' فندق في الدليل', results.length + (results.length === 1 ? ' hotel listed' : ' hotels listed'))}</p>
      {results.length === 0 && <p className="text-sm text-slate-700">{translate('لا توجد فنادق تطابق بحثك.', 'No hotels match your search.')}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {results.slice(0, limit).map(({ city, property }) => (
          <article key={property.url} className="flex flex-col items-start gap-2 rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-600">{translate(city.ar, city.en)}</p>
            <h3 className="text-base font-bold text-slate-900" dir="auto">{translate(property.ar || property.en, property.en)}</h3>
            <a href={hotelStayLink(city.en, property.en, stay)} target="_blank" rel="nofollow sponsored noopener" className="mt-auto rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-800">{translate('احجز عبر Klook', 'Book on Klook')}</a>
          </article>
        ))}
      </div>
      {limit < results.length && <button type="button" onClick={() => setLimit(current => current + 12)} className="rounded-lg border border-blue-700 px-4 py-2 text-sm font-bold text-blue-800">{translate('عرض المزيد من الفنادق', 'Show more hotels')}</button>}
    </section>
  );
}

function InstallmentBadge({ language }: { language: string; kind?: 'flight' | 'hotel' }) {
  const ar = language === 'ar';
  const chip = 'inline-flex items-center h-7 px-2.5 rounded-md border bg-white text-[12px] font-extrabold tracking-tight shadow-sm';
  return (
    <div className="w-full rounded-xl border border-emerald-200 bg-gradient-to-l from-emerald-50 to-teal-50 px-4 py-3 flex flex-col gap-2" dir={ar ? 'rtl' : 'ltr'}>
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-emerald-700 text-[24px] shrink-0">credit_card</span>
        <div className="text-start">
          <p className="text-sm font-bold text-emerald-900">
            {ar ? 'قسّطها مع تابي أو تمارا عند الحجز عبر Trip.com أو طيران ناس أو الخطوط السعودية' : 'Split it with Tabby or Tamara when booking via Trip.com, flynas or Saudia'}
          </p>
          <p className="text-xs text-emerald-800/80 mt-0.5">
            {ar ? 'الدفع يتم في صفحة الشريك، وخيارات الدفع المتاحة تختلف حسب الشريك، والتقسيط يخضع لموافقة تابي أو تمارا.' : 'Payment happens on the partner\'s site; available methods vary by partner, and installments are subject to Tabby/Tamara approval.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 ps-9" aria-label={ar ? 'طرق الدفع لدى الشركاء' : 'Payment methods at partners'}>
        <span className="text-[11px] text-emerald-900/70 me-1">{ar ? 'طرق الدفع لدى شركائنا:' : 'Partner payment methods:'}</span>
        <span className={`${chip} border-slate-200 text-[#1a1f71]`}>VISA</span>
        <span className={`${chip} border-slate-200 text-slate-800`}>Mastercard</span>
        <span className={`${chip} border-slate-200 text-slate-800`}>{ar ? 'مدى' : 'mada'}</span>
        <span className={`${chip} border-slate-200 text-slate-900`}>Apple Pay</span>
        <img src="/pay/tabby.png" alt="tabby" width={70} height={28} className="h-7 w-auto" loading="lazy" />
        <img src="/pay/tamara.png" alt="tamara" width={88} height={28} className="h-7 w-auto" loading="lazy" />
      </div>
    </div>
  );
}

function KlookTours({ language, city }: { language: string; city?: string }) {
  const arabic = language === 'ar';
  const cityId = KLOOK_TOUR_CITIES[(city || '').toLowerCase()];
  const ref = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || !cityId) return;
    box.innerHTML = '';
    const script = document.createElement('script');
    script.async = true;
    script.charset = 'utf-8';
    script.src = `https://tpwgt.com/content?currency=SAR&trs=580360&shmarker=777343&locale=en&city_id=${cityId}&category=2&amount=3&powered_by=true&campaign_id=137&promo_id=4497`;
    box.appendChild(script);
    return () => { box.innerHTML = ''; };
  }, [cityId]);
  if (!cityId) return null;
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4" aria-label={arabic ? 'جولات وأنشطة' : 'Tours and activities'}>
      <h2 className="text-lg font-bold text-slate-900">{arabic ? 'جولات وأنشطة من Klook' : 'Tours & activities from Klook'}</h2>
      <p className="mt-1 text-sm text-slate-600">{arabic ? 'احجز جولتك لدى شريكنا Klook، والسعر النهائي يظهر على موقعه.' : 'Book with our partner Klook; the final price is shown on their site.'}</p>
      <div ref={ref} dir="ltr" className="mt-3 min-h-[120px]" />
    </section>
  );
}

function HotelBookingPartners({ language }: { language: string }) {
  const arabic = language === 'ar';
  return (
    <section className="rounded-xl border border-blue-100 bg-blue-50 p-4" aria-label={arabic ? 'شركاء حجز الفنادق' : 'Hotel booking partners'}>
      <h2 className="text-lg font-bold text-slate-900">{arabic ? 'تحقق من أسعار الإقامة لدى شركائنا' : 'Check hotel prices with our partners'}</h2>
      <p className="mt-1 text-sm text-slate-700">{arabic ? 'اختر الشريك، ثم أدخل الوجهة والتواريخ على موقعه.' : 'Choose a partner and enter your destination and dates on their site.'}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href="https://klook.tpx.lu/E5xT8bbg" target="_blank" rel="sponsored noopener noreferrer" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white">{arabic ? 'ابحث عن إقامة على Klook' : 'Find stays on Klook'}</a>
        <a href="https://kkday.tpx.lu/m2W8qULR" target="_blank" rel="sponsored noopener noreferrer" className="rounded-lg border border-blue-700 bg-white px-4 py-2 text-sm font-bold text-blue-800">{arabic ? 'استكشف KKday' : 'Explore KKday'}</a>
      </div>
    </section>
  );
}

export default function App() {
  const API_BASE = ''; // API routes are served by the Cloudflare Worker on the same domain
  const [language, setLanguage] = useState<'ar' | 'en'>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      if (q === 'en' || q === 'ar') return q;
      const saved = localStorage.getItem('araboair_lang');
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {}
    return 'ar';
  });
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = language === 'ar'
      ? 'AraboAir | قارن أسعار الطيران والفنادق واحجز الأرخص'
      : 'AraboAir | Compare flight & hotel prices and book the cheapest';
    try { localStorage.setItem('araboair_lang', language); } catch {}
  }, [language]);
  const [activeTab, setActiveTab] = useState<'home' | 'flights' | 'hotels' | 'ai-assistant' | 'my-trips'>('home');
  const [searchModeTab, setSearchModeTab] = useState<'normal' | 'ai'>('normal');
  const [searchServiceTab, setSearchServiceTab] = useState<'flight' | 'hotel' | 'ai'>('flight');
  const [tripType, setTripType] = useState<'round' | 'one-way' | 'multi-city'>('round');

  // Multi-city Segments State
  const [multiCitySegments, setMultiCitySegments] = useState<MultiCitySegment[]>([
    { id: 'seg-1', origin: AIRPORTS_DATA[0], destination: AIRPORTS_DATA[11], date: new Date(Date.now() + 7 * 86_400_000) }, // JED -> IST
    { id: 'seg-2', origin: AIRPORTS_DATA[11], destination: AIRPORTS_DATA[4], date: new Date(Date.now() + 13 * 86_400_000) }, // IST -> DXB
  ]);

  // Currency State
  const [currentCurrency, setCurrentCurrency] = useState<CurrencyOption>(CURRENCIES_DATA[0]); // SAR
  const [currencyModalOpen, setCurrencyModalOpen] = useState(false);

  // Airport Selection State
  const [originAirport, setOriginAirport] = useState<Airport>(AIRPORTS_DATA[0]); // JED
  const [destinationAirport, setDestinationAirport] = useState<Airport>(AIRPORTS_DATA[11]); // IST

  // Airport Picker Modal state
  const [airportPickerOpen, setAirportPickerOpen] = useState(false);
  const [airportPickerType, setAirportPickerType] = useState<'origin' | 'destination' | null>(null);
  const [activeMultiCityIndex, setActiveMultiCityIndex] = useState<{ index: number; field: 'origin' | 'destination' } | null>(null);
  const [airportSearchQuery, setAirportSearchQuery] = useState('');
  const [airportLoading, setAirportLoading] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Calendar Date Range State
  const [departureDate, setDepartureDate] = useState<Date | null>(new Date(Date.now() + 7 * 86_400_000));
  const [returnDate, setReturnDate] = useState<Date | null>(new Date(Date.now() + 14 * 86_400_000));

  // Calendar Modal state
  const [calendarModalOpen, setCalendarModalOpen] = useState(false);
  const [tempDeparture, setTempDeparture] = useState<Date | null>(null);
  const [tempReturn, setTempReturn] = useState<Date | null>(null);
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonth, setViewMonth] = useState(9);

  // Travelers & Cabin State
  const [adults, setAdults] = useState(1);
  const [childrenCount, setChildrenCount] = useState(0);
  const [infants, setInfants] = useState(0);
  const [cabinClass, setCabinClass] = useState<'economy' | 'premium_economy' | 'business' | 'first'>('economy');

  const [travelersModalOpen, setTravelersModalOpen] = useState(false);
  const [tempAdults, setTempAdults] = useState(1);
  const [tempChildren, setTempChildren] = useState(0);
  const [tempInfants, setTempInfants] = useState(0);
  const [tempCabinClass, setTempCabinClass] = useState<'economy' | 'premium_economy' | 'business' | 'first'>('economy');

  const openTravelersModal = () => {
    setTempAdults(adults);
    setTempChildren(childrenCount);
    setTempInfants(infants);
    setTempCabinClass(cabinClass);
    setTravelersModalOpen(true);
  };

  const getCabinLabel = (c: string) => {
    if (language === 'en') {
      switch(c) {
        case 'premium_economy': return 'Premium Economy';
        case 'business': return 'Business Class';
        case 'first': return 'First Class';
        default: return 'Economy';
      }
    }
    switch(c) {
      case 'premium_economy': return 'اقتصادية مميزة';
      case 'business': return 'رجال الأعمال';
      case 'first': return 'الدرجة الأولى';
      default: return 'اقتصادية';
    }
  };

  const travelersDisplayString = (() => {
    const total = adults + childrenCount + infants;
    if (language === 'en') {
      if (total === 1 && adults === 1) {
        return `1 Traveler · ${getCabinLabel(cabinClass)}`;
      }
      const parts = [];
      if (adults > 0) parts.push(`${adults} ${adults === 1 ? 'Adult' : 'Adults'}`);
      if (childrenCount > 0) parts.push(`${childrenCount} ${childrenCount === 1 ? 'Child' : 'Children'}`);
      if (infants > 0) parts.push(`${infants} ${infants === 1 ? 'Infant' : 'Infants'}`);
      return `${parts.join(', ')} · ${getCabinLabel(cabinClass)}`;
    }
    if (total === 1 && adults === 1) {
      return `مسافر واحد · ${getCabinLabel(cabinClass)}`;
    }
    const parts = [];
    if (adults > 0) parts.push(`${adults} ${adults === 1 ? 'بالغ' : 'بالغين'}`);
    if (childrenCount > 0) parts.push(`${childrenCount} ${childrenCount === 1 ? 'طفل' : 'أطفال'}`);
    if (infants > 0) parts.push(`${infants} ${infants === 1 ? 'رضيع' : 'رضع'}`);
    return `${parts.join('، ')} · ${getCabinLabel(cabinClass)}`;
  })();

  // AI Flight Search Tab State
  const [aiSearchPrompt, setAiSearchPrompt] = useState('أريد رحلة من جدة إلى إسطنبول من 15 إلى 22 نوفمبر 2026، لمسافرين، بأقل سعر ومع توقفين كحد أقصى.');
  const [aiSelectedChips, setAiSelectedChips] = useState<string[]>(['مباشر', 'ذهاب وعودة', 'الأرخص']);
  const [aiParsing, setAiParsing] = useState(false);
  const [aiSummaryModal, setAiSummaryModal] = useState<{
    summaryText: string;
    originCode: string;
    destinationCode: string;
    departureDate: string;
    returnDate: string;
    maxStops: number;
    sortPreference: string;
    clarificationNeeded: string | null;
  } | null>(null);

  const getHotelDestDisplay = (key: string, defaultName: string) => {
    if (language === 'ar') return defaultName;
    return featuredHotelCities.find(city => city.key === key)?.en ?? defaultName;
  };

  // Dedicated Hotel Search Tab States
  const [hotelTabDest, setHotelTabDest] = useState('مكة المكرمة');
  const [hotelTabDestKey, setHotelTabDestKey] = useState('makkah');
  const [hotelTabCheckIn, setHotelTabCheckIn] = useState<Date>(new Date(Date.now() + 7 * 86400000));
  const [hotelTabCheckOut, setHotelTabCheckOut] = useState<Date>(new Date(Date.now() + 14 * 86400000));
  const [hotelTabRooms, setHotelTabRooms] = useState(1);
  const [hotelTabAdults, setHotelTabAdults] = useState(2);
  const [hotelTabChildren, setHotelTabChildren] = useState(0);

  const [hotelTabResults, setHotelTabResults] = useState<any[]>([]);
  const [hotelTabSearching, setHotelTabSearching] = useState(false);
  const [hotelTabSearched, setHotelTabSearched] = useState(false);
  const [hotelTabError, setHotelTabError] = useState<string | null>(null);

  const [hotelDestPickerOpen, setHotelDestPickerOpen] = useState(false);
  const [hotelGuestsModalOpen, setHotelGuestsModalOpen] = useState(false);

  // Hotels: our own availability API is not available, so search goes straight to the partner (Klook)
  // with the traveller's city, dates and guests, keeping affiliate tracking via /go/hotel.
  const handlePerformHotelSearch = () => {
    const url = hotelStayLink(hotelTabDestKey, '', {
      checkIn: formatDateToYYYYMMDD(hotelTabCheckIn),
      checkOut: formatDateToYYYYMMDD(hotelTabCheckOut),
      guests: hotelTabAdults + hotelTabChildren,
      rooms: hotelTabRooms,
    });
    window.open(url, '_blank', 'noopener');
    setHotelTabSearched(true);
    setHotelTabResults([]);
    setHotelTabError(language === 'ar'
      ? 'فتحنا لك نتائج الفنادق لتواريخك لدى Klook في نافذة جديدة. إن لم تظهر، اضغط زر Klook بالأسفل.'
      : 'We opened hotel results for your dates on Klook in a new tab. If it did not open, use the Klook button below.');
    setHotelTabSearching(false);
  };

  // Search Results State
  const [flightsList, setFlightsList] = useState<any[]>([]);
  const [flightSortBy, setFlightSortBy] = useState<'cheapest' | 'fastest' | 'recommended'>('cheapest');
  const [filterStops, setFilterStops] = useState<string>('all');
  const [filterAirline, setFilterAirline] = useState<string>('all');
  const [filterMaxPrice, setFilterMaxPrice] = useState<number>(15000);
  const [hotelsList, setHotelsList] = useState<any[]>([]);
  const [loadingHotels, setLoadingHotels] = useState(false);
  const [hotelError, setHotelError] = useState<string | null>(null);
  const [searchingFlights, setSearchingFlights] = useState(false);
  const [flightSearchPerformed, setFlightSearchPerformed] = useState(false);
  const [flightError, setFlightError] = useState<string | null>(null);
  const [configErrorDetails, setConfigErrorDetails] = useState<any | null>(null);
  const [dataSourceNotice, setDataSourceNotice] = useState<string>('');
  const searchSeq = useRef(0);
  const [flexibleFlightSearch, setFlexibleFlightSearch] = useState(false);

  // Exact Partner Search URLs & Preserved Route State
  const [partnerSearchUrl, setPartnerSearchUrl] = useState<string>('');
  // Dev preview only: true when the Worker answers /api/preview/config (araboair-dev). Production returns 404.
  const [previewMode, setPreviewMode] = useState(false);
  const [previewCountry, setPreviewCountry] = useState<string | null>(null);
  const [previewSearch, setPreviewSearch] = useState<PreviewSearchParams | null>(null);
  useEffect(() => {
    fetch('/api/preview/config').then(r => (r.ok ? r.json() : null)).then(c => {
      if (!c?.preview) return;
      setPreviewMode(true);
      setPreviewCountry(c.country || null);
      // Suggest the visitor's local currency unless they already picked one.
      let saved: string | null = null;
      try { saved = localStorage.getItem('araboair_currency'); } catch {}
      const code = saved || c.suggestedCurrency;
      const match = CURRENCIES_DATA.find(x => x.code === code);
      if (match) setCurrentCurrency(match);
    }).catch(() => {});
  }, []);
  useEffect(() => {
    if (previewMode) { try { localStorage.setItem('araboair_currency', currentCurrency.code); } catch {} }
  }, [currentCurrency, previewMode]);
  const [lastSearchedRoute, setLastSearchedRoute] = useState<{
    origin: Airport;
    destination: Airport;
    departureDate: Date | null;
    returnDate: Date | null;
    tripType: 'round' | 'one-way' | 'multi-city';
    adults: number;
    children: number;
    infants: number;
    cabinClass: string;
  } | null>(null);

  // Price Alerts & In-App Notifications State (Stored in localStorage)

  // AI Assistant state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      sender: 'ai',
      text: 'أهلاً بك! أنا مساعد AraboAir الذكي. اسألني عن وجهتك أو فندقك أو أفضل وقت للسفر.\nHi! I am the AraboAir assistant — ask me in English or Arabic.',
      tips: ['فنادق قريبة من الحرم', 'رحلة عائلية لدبي 4 أيام', 'Best time to visit AlUla?'],
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const chatBottomRef = useRef<HTMLDivElement>(null);

  // My Trips saved in localStorage
  const [myTrips, setMyTrips] = useState<BookedTrip[]>([]);

  const arabicMonths = [
    'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
    'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
  ];

  const arabicWeekdays = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];

  useEffect(() => {
    const savedTrips = localStorage.getItem('araboair_trips');
    if (savedTrips) {
      try {
        setMyTrips(JSON.parse(savedTrips));
      } catch (e) {
        console.error(e);
      }
    }

    fetchHotelsData();
  }, [destinationAirport, currentCurrency]);

  useEffect(() => {
    if (flightSearchPerformed) {
      handlePerformFlightSearch('price');
    }
  }, [currentCurrency]);

  useEffect(() => {
    if (chatBottomRef.current) {
      chatBottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages]);

  useEffect(() => {
    if (airportPickerOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [airportPickerOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAirportPickerOpen(false);
        setCalendarModalOpen(false);
        setAiSummaryModal(null);
        setCurrencyModalOpen(false);
        setNotificationsDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const formatDateToYYYYMMDD = (date: Date | null) => {
    if (!date) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const handlePerformFlightSearch = async (sortPref = 'price', flexible = false) => {
    if (tripType !== 'multi-city' && previewMode) {
      setPreviewSearch({
        origin: originAirport.code, destination: destinationAirport.code,
        departureDate: formatDateToYYYYMMDD(departureDate),
        returnDate: tripType === 'one-way' ? '' : formatDateToYYYYMMDD(returnDate),
        adults, children: childrenCount, infants, cabinClass,
      });
      setTimeout(() => document.getElementById('preview-results')?.scrollIntoView({ behavior: 'smooth' }), 50);
      return;
    }
    if (tripType !== 'multi-city') {
      const whiteLabelUrl = buildAviasalesSearchUrl({
        origin: originAirport.code,
        destination: destinationAirport.code,
        departureDate: formatDateToYYYYMMDD(departureDate),
        returnDate: tripType === 'one-way' ? '' : formatDateToYYYYMMDD(returnDate),
        adults,
        children: childrenCount,
        infants,
        cabinClass,
        whiteLabelUrl: 'https://flights.araboair.com',
      });
      window.location.href = `${whiteLabelUrl}?currency=${currentCurrency.code.toLowerCase()}&locale=${language === 'en' ? 'en' : 'ar'}`;
      return;
    }
    const currentSeq = ++searchSeq.current;
    setFlexibleFlightSearch(flexible);
    setSearchingFlights(true);
    setFlightError(null);
    setConfigErrorDetails(null);
    setFlightSearchPerformed(true);

    try {
      let searchOrigin = originAirport.code;
      let searchDest = destinationAirport.code;
      let depStr = formatDateToYYYYMMDD(departureDate);
      let retStr = formatDateToYYYYMMDD(returnDate);

      const segmentsForUrl = tripType === 'multi-city' && multiCitySegments.length > 0
        ? multiCitySegments.map((s) => ({
            origin: s.origin.code,
            destination: s.destination.code,
            date: formatDateToYYYYMMDD(s.date),
          }))
        : undefined;

      if (tripType === 'multi-city' && multiCitySegments.length > 0) {
        searchOrigin = multiCitySegments[0].origin.code;
        searchDest = multiCitySegments[multiCitySegments.length - 1].destination.code;
        if (multiCitySegments[0].date) {
          depStr = formatDateToYYYYMMDD(multiCitySegments[0].date);
        }
      }

      const computedPartnerUrl = buildAviasalesSearchUrl({
        origin: searchOrigin,
        destination: searchDest,
        departureDate: depStr,
        returnDate: tripType === 'one-way' ? '' : retStr,
        adults,
        children: childrenCount,
        infants,
        cabinClass,
        segments: segmentsForUrl,
      });


      setPartnerSearchUrl(computedPartnerUrl);
      setLastSearchedRoute({
        origin: originAirport,
        destination: destinationAirport,
        departureDate,
        returnDate,
        tripType,
        adults,
        children: childrenCount,
        infants,
        cabinClass,
      });

      const res = await fetch(`${API_BASE}/api/travel/search?origin=${searchOrigin}&destination=${searchDest}&currency=${currentCurrency.code}&sort=${sortPref}&departureDate=${depStr}&returnDate=${tripType === 'one-way' ? '' : retStr}&adults=${adults}&children=${childrenCount}&infants=${infants}&cabinClass=${cabinClass}&flexible=${flexible ? 1 : 0}`);
      const data = await res.json();

      if (currentSeq !== searchSeq.current) return;

      if (data.partnerSearchUrl) setPartnerSearchUrl(data.partnerSearchUrl);

      if (data.success) {
        setFlightsList(data.flights || []);
        setDataSourceNotice(data.disclaimer || '');
      } else {
        setFlightError(language === 'ar' ? 'خدمة البحث عن الرحلات غير متاحة حاليًا.' : 'Flight search is currently unavailable.');
        if (data.requiredConfig) {
          setConfigErrorDetails(data.requiredConfig);
        }
        setFlightsList([]);
      }
    } catch (err: any) {
      if (currentSeq === searchSeq.current) {
        setFlightError('حدث خطأ في الاتصال بخدمة البحث.');
        setFlightsList([]);
      }
    } finally {
      if (currentSeq === searchSeq.current) {
        setSearchingFlights(false);
      }
    }
  };

  const handleAiSearchSubmit = async () => {
    if (!aiSearchPrompt.trim()) return;
    setAiParsing(true);
    try {
      const res = await fetch(`${API_BASE}/api/travel/ai-parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: aiSearchPrompt }),
      });
      const data = await res.json();
      if (data.success) {
        setAiSummaryModal(data);
      } else {
        alert('تعذر تحليل الطلب عبر الذكاء الاصطناعي.');
      }
    } catch (e) {
      console.error(e);
      alert('حدث خطأ في الاتصال بخدمة الذكاء الاصطناعي.');
    } finally {
      setAiParsing(false);
    }
  };

  const confirmAiSearch = () => {
    if (!aiSummaryModal) return;
    const { originCode, destinationCode, departureDate: depStr, returnDate: retStr, sortPreference } = aiSummaryModal;

    const foundOrigin = AIRPORTS_DATA.find((a) => a.code === originCode);
    const foundDest = AIRPORTS_DATA.find((a) => a.code === destinationCode);

    if (foundOrigin) setOriginAirport(foundOrigin);
    if (foundDest) setDestinationAirport(foundDest);

    if (depStr) {
      const parsedDep = new Date(depStr);
      if (!isNaN(parsedDep.getTime())) setDepartureDate(parsedDep);
    }
    if (retStr) {
      const parsedRet = new Date(retStr);
      if (!isNaN(parsedRet.getTime())) {
        setReturnDate(parsedRet);
        setTripType('round');
      }
    }

    setAiSummaryModal(null);
    handlePerformFlightSearch(sortPreference || 'price');
  };

  const toggleAiChip = (chip: string) => {
    if (aiSelectedChips.includes(chip)) {
      setAiSelectedChips(aiSelectedChips.filter((c) => c !== chip));
    } else {
      setAiSelectedChips([...aiSelectedChips, chip]);
    }
  };


  const fetchHotelsData = async () => {
    setLoadingHotels(true);
    setHotelError(null);
    try {
      const res = await fetch(`${API_BASE}/api/travel/hotels?destination=${destinationAirport.cityEn}&currency=${currentCurrency.code}`);
      const data = await res.json();
      if (data.success) {
        setHotelsList(data.hotels);
      } else {
        setHotelError('تعذر جلب عروض الفنادق.');
      }
    } catch (err) {
      setHotelError('حدث خطأ في الاتصال بخدمة الفنادق.');
    } finally {
      setLoadingHotels(false);
    }
  };

  const handleSendChatMessage = async (textToSend?: string) => {
    const text = textToSend || chatInput;
    if (!text.trim()) return;

    const userMsg: ChatMessage = {
      sender: 'user',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setChatMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setChatInput('');

    try {
      const res = await fetch(`${API_BASE}/api/travel-ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: text, lang: language }),
      });
      const data = await res.json();

      const aiMsg: ChatMessage = {
        sender: 'ai',
        text: data.response || 'عذراً، لم أتمكن من الرد حالياً.',
        tips: data.tips || [],
        links: Array.isArray(data.links) ? data.links : [],
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const errorMsg: ChatMessage = {
        sender: 'ai',
        text: 'عذراً، حدث خطأ في الاتصال بالمساعد الذكي.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatMessages((prev) => [...prev, errorMsg]);
    }
  };

  const openAirportPicker = (type: 'origin' | 'destination', multiCityIndex?: number, field?: 'origin' | 'destination') => {
    if (multiCityIndex !== undefined && field) {
      setActiveMultiCityIndex({ index: multiCityIndex, field });
      setAirportPickerType(null);
    } else {
      setAirportPickerType(type);
      setActiveMultiCityIndex(null);
    }
    setAirportSearchQuery('');
    setAirportLoading(true);
    setAirportPickerOpen(true);
    setTimeout(() => setAirportLoading(false), 200);
  };

  const selectAirport = (airport: Airport) => {
    if (activeMultiCityIndex !== null) {
      const { index, field } = activeMultiCityIndex;
      const updated = [...multiCitySegments];
      updated[index] = {
        ...updated[index],
        [field]: airport,
      };
      setMultiCitySegments(updated);
    } else if (airportPickerType === 'origin') {
      if (airport.code === destinationAirport.code) {
        alert('لا يمكن اختيار نفس المطار للمغادرة والوصول.');
        return;
      }
      setOriginAirport(airport);
    } else if (airportPickerType === 'destination') {
      if (airport.code === originAirport.code) {
        alert('لا يمكن اختيار نفس المطار للمغادرة والوصول.');
        return;
      }
      setDestinationAirport(airport);
    }
    setAirportPickerOpen(false);
    setAirportPickerType(null);
    setActiveMultiCityIndex(null);
  };

  const addMultiCitySegment = () => {
    if (multiCitySegments.length >= 4) {
      alert('الحد الأقصى لمحطات الرحلة متعددة الوجهات هو 4 محطات.');
      return;
    }
    const lastSeg = multiCitySegments[multiCitySegments.length - 1];
    const newOrigin = lastSeg ? lastSeg.destination : AIRPORTS_DATA[11];
    const newDest = AIRPORTS_DATA[4];
    setMultiCitySegments([
      ...multiCitySegments,
      {
        id: `seg-${Date.now()}`,
        origin: newOrigin,
        destination: newDest,
        date: new Date(Date.now() + 7 * 86400000),
      },
    ]);
  };

  const removeMultiCitySegment = (id: string) => {
    if (multiCitySegments.length <= 1) {
      alert('يجب أن تحتوي الرحلة على محطة واحدة على الأقل.');
      return;
    }
    setMultiCitySegments(multiCitySegments.filter((s) => s.id !== id));
  };

  const filteredAirports = AIRPORTS_DATA.filter((a) => {
    const q = airportSearchQuery.toLowerCase();
    return (
      a.cityAr.toLowerCase().includes(q) ||
      a.nameAr.toLowerCase().includes(q) ||
      a.countryAr.toLowerCase().includes(q) ||
      a.cityEn.toLowerCase().includes(q) ||
      a.countryEn.toLowerCase().includes(q) ||
      a.code.toLowerCase().includes(q)
    );
  });

  const openCalendarModal = () => {
    setTempDeparture(departureDate);
    setTempReturn(returnDate);
    if (departureDate) {
      setViewYear(departureDate.getFullYear());
      setViewMonth(departureDate.getMonth());
    }
    setCalendarModalOpen(true);
  };

  const handleDateClick = (date: Date) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date < today) return;

    if (tripType === 'one-way') {
      setTempDeparture(date);
      setTempReturn(null);
    } else {
      if (!tempDeparture || (tempDeparture && tempReturn)) {
        setTempDeparture(date);
        setTempReturn(null);
      } else if (tempDeparture && !tempReturn) {
        if (date < tempDeparture) {
          setTempDeparture(date);
        } else {
          setTempReturn(date);
        }
      }
    }
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(viewYear - 1);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(viewYear + 1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const getDaysInMonth = (year: number, month: number) => {
    const days = [];
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    for (let i = 0; i < firstDayIndex; i++) {
      days.push(null);
    }

    for (let d = 1; d <= totalDays; d++) {
      days.push(new Date(year, month, d));
    }
    return days;
  };

  const englishMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const formatDateDisplay = (d: Date | null) => {
    if (!d) return '';
    const day = d.getDate();
    const monthName = language === 'ar' ? arabicMonths[d.getMonth()] : englishMonths[d.getMonth()];
    const year = d.getFullYear();
    return `${day} ${monthName} ${year}`;
  };

  const formattedDatesDisplay = (() => {
    if (!departureDate) return language === 'ar' ? 'اختر تواريخ الرحلة' : 'Select trip dates';
    if (language === 'en') {
      const depStr = `${departureDate.getDate()} ${englishMonths[departureDate.getMonth()]}`;
      if (tripType === 'one-way' || !returnDate) return depStr;
      const retStr = `${returnDate.getDate()} ${englishMonths[returnDate.getMonth()]}`;
      return `${depStr} – ${retStr}`;
    }
    if (tripType === 'one-way' || !returnDate) {
      return `${departureDate.getDate()} ${arabicMonths[departureDate.getMonth()]}`;
    }
    return `${departureDate.getDate()} ${arabicMonths[departureDate.getMonth()]} – ${returnDate.getDate()} ${arabicMonths[returnDate.getMonth()]}`;
  })();

  return (
    <div className="bg-[#f9f9ff] font-sans text-[#151c27] antialiased selection:bg-[#005ab4] selection:text-white min-h-screen flex flex-col relative" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="fixed top-0 w-full z-50 bg-[#f9f9ff]/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="h-14 lg:h-20 w-full px-3 sm:px-5 flex items-center justify-between gap-2 lg:gap-4">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('home')}>
              <img
                alt="AraboAir"
                className="h-7 lg:h-9 w-auto object-contain"
                src="/logo.png"
                width={230}
                height={72}
              />
            </div>
            <nav className="hidden lg:flex items-center gap-1">
              {[
                { id: 'home', label: language === 'ar' ? 'الرئيسية' : 'Home' },
                { id: 'flights', label: language === 'ar' ? 'رحلات الطيران' : 'Flights' },
                { id: 'hotels', label: language === 'ar' ? 'الفنادق' : 'Hotels' },
                { id: 'ai-assistant', label: language === 'ar' ? 'المساعد الذكي AI' : 'AI Assistant' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (tab.id === 'flights') {
                      setActiveTab('home');
                      setSearchServiceTab('flight');
                      setSearchModeTab('normal');
                    } else {
                      setActiveTab(tab.id as any);
                    }
                    // Always bring the user back to the top so the chosen section (e.g. the flight search form) is visible.
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-3 py-2 rounded-lg text-sm font-semibold transition-all ${
                    activeTab === tab.id || (tab.id === 'flights' && activeTab === 'home' && searchServiceTab === 'flight')
                      ? 'bg-[#0072e2] text-white shadow-sm'
                      : 'text-[#414753] hover:bg-[#e2e8f8] hover:text-[#151c27]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-3">

            <button
              onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f0f3ff] text-[#005ab4] hover:bg-[#e2e8f8] transition-colors text-sm font-bold shadow-2xs"
            >
              <span className="material-symbols-outlined text-[18px]">language</span>
              <span>{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>
            <button
              onClick={() => setCurrencyModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f0f3ff] text-[#005ab4] hover:bg-[#e2e8f8] transition-colors text-sm font-bold shadow-2xs"
            >
              <span className="material-symbols-outlined text-[16px]">payments</span>
              <span>{currentCurrency.code} ({currentCurrency.symbol})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="w-full pt-14 lg:pt-20 bg-[#f9f9ff] flex-1">
        {previewMode && <PreviewBanner lang={language} country={previewCountry} currency={currentCurrency.code} />}

        {activeTab === 'home' && (
          <div className="flex flex-col w-full">
            {/* Hero Visual Banner with Shell Bleed */}
            <section className="relative w-full overflow-hidden bg-white">
              <div
                className="absolute inset-0 w-full h-[620px] bg-cover bg-center"
                style={{
                  backgroundImage: `url('https://lh3.googleusercontent.com/aida-public/AB6AXuCBcnroO1cJXglgWQ2a2jQAbcN68UbBuk4-BU0PpYwXcV6_ULCaIcXwwg65-Wjlk_JVOnVeE-JKvdWR5CHv5YdT1AdXctsMTu6qaYqaA9XzZnu-KJfb77mwedKVFIiMGWJyi_kaoFlQ7mqa41mS0yyX7yGJHu5CGvp4cU6N6AnvytuzlxhYSj1iBbfX9NkQe4UwLY6wbhWhSFZCY1RHiv7k03eXvJBqeq1aaVXJqMcceYJwu3gqXNlY')`,
                }}
              >
                <div className="absolute inset-0 bg-gradient-to-b from-[#151c27]/40 via-[#f9f9ff]/40 to-[#f9f9ff]"></div>
                <div className="absolute inset-0 bg-gradient-to-r from-[#005ab4]/20 via-transparent to-[#006578]/15"></div>
              </div>

              <div className="relative w-full max-w-7xl mx-auto px-3 sm:px-5 pt-4 md:pt-10 pb-8 flex flex-col gap-3 md:gap-6">
                <div className="flex flex-col gap-2 max-w-3xl text-[#151c27] drop-shadow-sm">
                  <h1 className="text-2xl md:text-4xl font-bold text-[#151c27] tracking-tight">
                    {language === 'ar'
                      ? 'ابحث عن رحلات وفنادق'
                      : 'Find flights and hotels'}
                  </h1>
                  <p className="text-base text-[#414753] font-normal leading-relaxed">
                    {language === 'ar'
                      ? 'قارن الأسعار من مئات المواقع واحجز الأرخص.'
                      : 'Compare prices from hundreds of sites and book the cheapest.'}
                  </p>
                </div>

                {/* Rounded Service Tabs: رحلات الطيران | فنادق | المساعد الذكي */}
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2 bg-white/90 backdrop-blur-md p-1.5 rounded-2xl shadow-sm border border-slate-200/60">
                    <button
                      onClick={() => { setSearchServiceTab('flight'); setSearchModeTab('normal'); }}
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        searchServiceTab === 'flight' && searchModeTab === 'normal'
                          ? 'bg-[#005ab4] text-white shadow-sm'
                          : 'text-[#414753] hover:bg-slate-100'
                      }`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">flight_takeoff</span>
                      <span>{language === 'ar' ? 'رحلات الطيران' : 'Flights'}</span>
                    </button>
                    <button
                      onClick={() => { setSearchServiceTab('hotel'); setSearchModeTab('normal'); }}
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        searchServiceTab === 'hotel' && searchModeTab === 'normal'
                          ? 'bg-[#005ab4] text-white shadow-sm'
                          : 'text-[#414753] hover:bg-slate-100'
                      }`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">hotel</span>
                      <span>{language === 'ar' ? 'فنادق' : 'Hotels'}</span>
                    </button>
                    <button
                      onClick={() => { setSearchServiceTab('ai'); setSearchModeTab('ai'); }}
                      className={`inline-flex items-center gap-1 px-2.5 sm:px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
                        searchServiceTab === 'ai' || searchModeTab === 'ai'
                          ? 'bg-[#005ab4] text-white shadow-sm'
                          : 'text-[#414753] hover:bg-slate-100'
                      }`}
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
                      <span>{language === 'ar' ? 'المساعد الذكي' : 'AI Assistant'}</span>
                    </button>
                  </div>

                </div>

                {/* Search Panels based on Service Tab */}
                {searchServiceTab === 'flight' && searchModeTab === 'normal' ? (
                  <div className="w-full bg-white rounded-2xl shadow-xl p-4 md:p-6 flex flex-col gap-4 relative animate-in fade-in duration-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e7eefe] pb-3">
                      <div className="text-sm font-bold text-[#151c27] flex items-center gap-2">
                        <span className="material-symbols-outlined text-[#005ab4]">flight</span>
                        <span>{language === 'ar' ? 'البحث عن رحلات الطيران' : 'Flight Search'}</span>
                      </div>

                      <div className="flex items-center gap-4 text-sm flex-wrap">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[#151c27]">
                          <input
                            type="radio"
                            name="trip_type"
                            checked={tripType === 'round'}
                            onChange={() => setTripType('round')}
                            className="accent-[#005ab4] w-4 h-4 cursor-pointer"
                          />
                          <span>{language === 'ar' ? 'ذهاب وعودة' : 'Round Trip'}</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#414753] hover:text-[#151c27]">
                          <input
                            type="radio"
                            name="trip_type"
                            checked={tripType === 'one-way'}
                            onChange={() => setTripType('one-way')}
                            className="accent-[#005ab4] w-4 h-4 cursor-pointer"
                          />
                          <span>{language === 'ar' ? 'ذهاب فقط' : 'One Way'}</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#414753] hover:text-[#151c27]">
                          <input
                            type="radio"
                            name="trip_type"
                            checked={tripType === 'multi-city'}
                            onChange={() => setTripType('multi-city')}
                            className="accent-[#005ab4] w-4 h-4 cursor-pointer"
                          />
                          <span>{language === 'ar' ? 'رحلة متعددة الوجهات' : 'Multi-City'}</span>
                        </label>
                      </div>
                    </div>

                    {tripType === 'multi-city' ? (
                      <div className="flex flex-col gap-3 py-2">
                        <div className="text-xs text-[#005ab4] font-bold flex items-center justify-between">
                          <span>أضف حتى 4 محطات لرحلتك المتعددة:</span>
                          <button
                            onClick={addMultiCitySegment}
                            className="px-3 py-1 bg-[#005ab4] text-white text-xs rounded-lg font-bold hover:bg-[#00458d] transition-colors flex items-center gap-1"
                            type="button"
                          >
                            <span className="material-symbols-outlined text-[14px]">add</span>
                            <span>إضافة محطة</span>
                          </button>
                        </div>

                        {multiCitySegments.map((seg, idx) => (
                          <div key={seg.id} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-[#f0f3ff] p-3 rounded-xl border border-[#dce2f3]">
                            <div className="md:col-span-1 text-xs font-bold text-[#005ab4] text-center">
                              محطة {idx + 1}
                            </div>
                            <div
                              onClick={() => openAirportPicker('origin', idx, 'origin')}
                              className="md:col-span-4 bg-white p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:border-[#005ab4]"
                            >
                              <span className="text-[10px] text-slate-400 block">المغادرة (من)</span>
                              <span className="text-sm font-bold text-[#151c27]">{seg.origin.cityAr} ({seg.origin.code})</span>
                            </div>
                            <div
                              onClick={() => openAirportPicker('destination', idx, 'destination')}
                              className="md:col-span-4 bg-white p-2.5 rounded-lg border border-slate-200 cursor-pointer hover:border-[#005ab4]"
                            >
                              <span className="text-[10px] text-slate-400 block">الوصول (إلى)</span>
                              <span className="text-sm font-bold text-[#151c27]">{seg.destination.cityAr} ({seg.destination.code})</span>
                            </div>
                            <div className="md:col-span-2 bg-white p-2.5 rounded-lg border border-slate-200 text-sm font-semibold text-[#151c27]">
                              <span className="text-[10px] text-slate-400 block">التاريخ</span>
                              <span>{seg.date ? formatDateDisplay(seg.date) : 'اختر تاريخ'}</span>
                            </div>
                            <div className="md:col-span-1 flex justify-center">
                              {multiCitySegments.length > 1 && (
                                <button
                                  onClick={() => removeMultiCitySegment(seg.id)}
                                  className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center hover:bg-red-100 transition-colors"
                                  title="حذف المحطة"
                                  type="button"
                                >
                                  <span className="material-symbols-outlined text-[18px]">delete</span>
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2 md:gap-3 items-stretch relative">
                        <div
                          onClick={() => openAirportPicker('origin')}
                          className="lg:col-span-3 relative flex flex-col justify-center px-2.5 md:px-4 py-2.5 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer group"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'محطة المغادرة (من أين؟)' : 'Departure (From where?)'}</span>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-base font-bold text-[#151c27] truncate">
                              {language === 'ar' ? originAirport.cityAr : originAirport.cityEn} (<span dir="ltr">{originAirport.code}</span>)
                            </span>
                          </div>
                          <span className="text-xs text-[#414753] truncate">{language === 'ar' ? originAirport.nameAr : `${originAirport.cityEn} Airport (${originAirport.code})`}</span>
                        </div>

                        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 lg:static lg:translate-x-0 flex items-center justify-center lg:col-span-1">
                          <button
                            onClick={() => {
                              const temp = originAirport;
                              setOriginAirport(destinationAirport);
                              setDestinationAirport(temp);
                            }}
                            aria-label={language === 'ar' ? 'تبديل الوجهة والمغادرة' : 'Swap origin and destination'}
                            className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-white shadow-md flex items-center justify-center text-[#005ab4] hover:bg-[#d6e3ff] transition-transform active:scale-95"
                            type="button"
                          >
                            <span className="material-symbols-outlined text-[20px]">sync_alt</span>
                          </button>
                        </div>

                        <div
                          onClick={() => openAirportPicker('destination')}
                          className="lg:col-span-3 relative flex flex-col justify-center px-2.5 md:px-4 py-2.5 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer group"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'الوجهة المستهدفة (إلى أين؟)' : 'Destination (To where?)'}</span>
                          <div className="flex items-center justify-between gap-1 mt-0.5">
                            <span className="text-base font-bold text-[#151c27] truncate">
                              {language === 'ar' ? destinationAirport.cityAr : destinationAirport.cityEn} (<span dir="ltr">{destinationAirport.code}</span>)
                            </span>
                          </div>
                          <span className="text-xs text-[#414753] truncate">{language === 'ar' ? destinationAirport.nameAr : `${destinationAirport.cityEn} Airport (${destinationAirport.code})`}</span>
                        </div>

                        <div
                          onClick={openCalendarModal}
                          className="lg:col-span-3 flex flex-col justify-center px-4 py-2.5 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? `تواريخ الرحلة (${tripType === 'round' ? 'ذهاب - عودة' : 'ذهاب فقط'})` : `Trip Dates (${tripType === 'round' ? 'Round-trip' : 'One-way'})`}</span>
                          <div className="flex items-center gap-1 mt-0.5 text-base font-semibold text-[#151c27]">
                            <span className="material-symbols-outlined text-[#005ab4] text-[18px]">calendar_today</span>
                            <span className="truncate">{formattedDatesDisplay}</span>
                          </div>
                          <span className="text-xs text-[#006578]">{language === 'ar' ? 'اختر التواريخ بدقة' : 'Select dates'}</span>
                        </div>

                        <div
                          onClick={openTravelersModal}
                          className="lg:col-span-2 flex flex-col justify-center px-4 py-2.5 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'المسافرون ودرجة السفر' : 'Travelers & Cabin'}</span>
                          <div className="flex items-center gap-1 mt-0.5 text-base font-semibold text-[#151c27] truncate">
                            <span className="material-symbols-outlined text-[#414753] text-[18px]">group</span>
                            <span className="truncate">{travelersDisplayString}</span>
                          </div>
                          <span className="text-xs text-[#006578]">{language === 'ar' ? 'اضغط لتعديل الركاب والدرجة' : 'Click to edit'}</span>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                      <div className="flex flex-wrap items-center gap-2 text-[#414753] text-xs">
                        <span className="flex items-center gap-1 text-[#006578] font-semibold">
                          <span className="material-symbols-outlined text-[16px]">verified</span> {language === 'ar' ? `البحث بالعملة (${currentCurrency.code})` : `Search in (${currentCurrency.code})`}
                        </span>
                        <span>•</span>
                        <span>{language === 'ar' ? 'مقارنة الأسعار والترانزيت' : 'Price & transit comparison'}</span>
                      </div>
                      <button
                        onClick={() => handlePerformFlightSearch('price')}
                        disabled={searchingFlights}
                        className="w-full sm:w-auto min-w-[260px] h-[52px] px-8 rounded-xl bg-[#005ab4] text-white text-base font-bold flex items-center justify-center gap-2 shadow-md hover:bg-[#00458d] transition-all active:scale-[0.99] disabled:opacity-60"
                        type="button"
                      >
                        <span className="material-symbols-outlined text-[22px]">search</span>
                        <span>{searchingFlights ? (language === 'ar' ? 'جاري البحث...' : 'Searching...') : (language === 'ar' ? 'ابحث عن رحلات' : 'Search Flights')}</span>
                      </button>
                    </div>
                    <InstallmentBadge language={language} kind="flight" />
                  </div>
                ) : searchServiceTab === 'hotel' ? (
                  /* Dedicated Rounded Hotel Search Panel & Search Results / Empty State with Secondary Partner Referral Banner */
                  <div className="w-full flex flex-col gap-4 animate-in fade-in duration-200">
                    <div className="w-full bg-white rounded-2xl shadow-xl p-4 md:p-6 flex flex-col gap-4 relative">
                      <div className="flex items-center justify-between border-b border-[#e7eefe] pb-3">
                        <div className="text-sm font-bold text-[#151c27] flex items-center gap-2">
                          <span className="material-symbols-outlined text-[#005ab4]">hotel</span>
                          <span>{language === 'ar' ? 'البحث عن الفنادق وأماكن الإقامة' : 'Hotel Search & Accommodation'}</span>
                        </div>
                        <span className="text-xs text-[#414753]">{language === 'ar' ? 'اختر وجهتك وتواريخ الإقامة والنزلاء' : 'Select destination, stay dates & guests'}</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center relative">
                        {/* 1. المدينة أو الوجهة */}
                        <div
                          onClick={() => setHotelDestPickerOpen(true)}
                          className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'المدينة أو الوجهة' : 'City or Destination'}</span>
                          <div className="flex items-center gap-1.5 mt-0.5 text-base font-bold text-[#151c27]">
                            <span className="material-symbols-outlined text-[#005ab4] text-[18px]">location_on</span>
                            <span className="truncate">{getHotelDestDisplay(hotelTabDestKey, hotelTabDest)}</span>
                          </div>
                          <span className="text-[11px] text-[#006578]">{language === 'ar' ? 'اختر وجهتك المفضلة' : 'Choose destination'}</span>
                        </div>

                        {/* 2 & 3. تاريخ الوصول وتاريخ المغادرة */}
                        <div
                          onClick={openCalendarModal}
                          className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'تاريخ الوصول - المغادرة' : 'Check-in – Check-out'}</span>
                          <div className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-[#151c27]">
                            <span className="material-symbols-outlined text-[#005ab4] text-[18px]">calendar_today</span>
                            <span className="truncate">
                              {hotelTabCheckIn.getDate()} {language === 'ar' ? arabicMonths[hotelTabCheckIn.getMonth()] : hotelTabCheckIn.toLocaleString('en', { month: 'short' })} – {hotelTabCheckOut.getDate()} {language === 'ar' ? arabicMonths[hotelTabCheckOut.getMonth()] : hotelTabCheckOut.toLocaleString('en', { month: 'short' })}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#006578]">{language === 'ar' ? 'انقر لتعديل التواريخ' : 'Click to edit'}</span>
                        </div>

                        {/* 4. الغرف والضيوف */}
                        <div
                          onClick={() => setHotelGuestsModalOpen(true)}
                          className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                        >
                          <span className="text-xs text-[#414753]">{language === 'ar' ? 'الغرف والضيوف' : 'Rooms & Guests'}</span>
                          <div className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-[#151c27]">
                            <span className="material-symbols-outlined text-[#005ab4] text-[18px]">group</span>
                            <span className="truncate">{language === 'ar' ? `${hotelTabRooms} غرفة، ${hotelTabAdults + hotelTabChildren} ضيوف` : `${hotelTabRooms} Room, ${hotelTabAdults + hotelTabChildren} Guests`}</span>
                          </div>
                          <span className="text-[11px] text-[#414753]">{language === 'ar' ? 'تعديل الغرف والنزلاء' : 'Edit rooms & guests'}</span>
                        </div>

                        {/* 5. Search Button */}
                        <div className="flex items-end">
                          <button
                            onClick={handlePerformHotelSearch}
                            disabled={hotelTabSearching}
                            className="w-full h-[54px] rounded-xl bg-[#00a86b] hover:bg-[#00925d] text-white text-base font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.99] disabled:opacity-60"
                            type="button"
                          >
                            <span className="material-symbols-outlined text-[20px]">search</span>
                            <span>{hotelTabSearching ? (language === 'ar' ? 'جاري البحث...' : 'Searching...') : (language === 'ar' ? 'ابحث عن فنادق' : 'Search Hotels')}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Search Results or Empty State & Secondary Partner Referral Banner */}
                    {hotelTabSearched && (
                      <div className="w-full bg-white rounded-2xl shadow-xl p-6 flex flex-col gap-6 animate-in fade-in duration-300">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                          <div>
                            <h2 className="text-xl font-bold text-[#151c27]">
                              {language === 'ar'
                                ? `نتائج البحث في ${hotelTabDest} (${currentCurrency.code})`
                                : `Search Results in ${getHotelDestDisplay(hotelTabDestKey, hotelTabDest)} (${currentCurrency.code})`}
                            </h2>
                            <p className="text-xs text-[#414753]">
                              {language === 'ar'
                                ? `الفترة: ${hotelTabCheckIn.getDate()} ${arabicMonths[hotelTabCheckIn.getMonth()]} – ${hotelTabCheckOut.getDate()} ${arabicMonths[hotelTabCheckOut.getMonth()]} • ${hotelTabRooms} غرفة، ${hotelTabAdults + hotelTabChildren} ضيوف`
                                : `Period: ${hotelTabCheckIn.getDate()} ${englishMonths[hotelTabCheckIn.getMonth()]} – ${hotelTabCheckOut.getDate()} ${englishMonths[hotelTabCheckOut.getMonth()]} • ${hotelTabRooms} Room, ${hotelTabAdults + hotelTabChildren} Guests`}
                            </p>
                          </div>
                          <span className="px-3 py-1 bg-[#f0f3ff] text-[#005ab4] text-xs font-bold rounded-full">
                            {hotelTabError ? (language === 'ar' ? 'البحث غير متاح' : 'Search unavailable') : `${hotelTabResults.length} ${language === 'ar' ? 'فنادق متاحة' : 'hotels available'}`}
                          </span>
                        </div>

                        <HotelBookingPartners language={language} />
                        <KlookTours language={language} city={hotelTabDestKey} />
                        <FeaturedHotels language={language} destination={hotelTabDestKey} stay={{ checkIn: formatDateToYYYYMMDD(hotelTabCheckIn), checkOut: formatDateToYYYYMMDD(hotelTabCheckOut), guests: hotelTabAdults + hotelTabChildren, rooms: hotelTabRooms }} />

                        {hotelTabSearching ? (
                          <div className="py-16 text-center space-y-3">
                            <div className="w-10 h-10 border-4 border-[#005ab4] border-t-transparent rounded-full animate-spin mx-auto"></div>
                            <p className="text-sm text-[#414753]">
                              {language === 'ar'
                                ? `جاري البحث عن أفضل الفنادق المتاحة في ${hotelTabDest}...`
                                : `Searching for best available hotels in ${getHotelDestDisplay(hotelTabDestKey, hotelTabDest)}...`}
                            </p>
                          </div>
                        ) : hotelTabResults.length === 0 ? (
                          <div className="py-12 text-center bg-slate-50 rounded-2xl p-6 space-y-4 border border-slate-200/60">
                            <span className="material-symbols-outlined text-slate-400 text-[40px]">hotel</span>
                            <h3 className="text-base font-bold text-slate-700">
                              {hotelTabError ? (language === 'ar' ? 'تعذّر التحقق من التوفر لهذه التواريخ' : 'We could not check availability for these dates') : (language === 'ar' ? 'لا توجد نتائج لهذه الوجهة' : 'No results for this destination')}
                            </h3>
                            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                              {language === 'ar'
                                ? 'تصفّح فنادق المدينة في الدليل أعلاه، أو ابحث عن إقامة لدى شريكنا. يتحقق الزائر من السعر والتوفر لدى الشريك قبل الحجز.'
                                : 'Browse the city hotels in the directory above, or search stays with our partner. Prices and availability are confirmed on the partner site.'}
                            </p>
                            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                              <a
                                href={hotelStayLink(hotelTabDest, '')}
                                target="_blank"
                                rel="nofollow sponsored noopener"
                                className="px-5 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-all shadow-sm flex items-center gap-2"
                              >
                                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                                <span>{language === 'ar' ? 'ابحث عن إقامة على Klook' : 'Find stays on Klook'}</span>
                              </a>
                              <a
                                href="https://kkday.tpx.lu/m2W8qULR"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-5 py-2.5 rounded-xl bg-[#00a86b] text-white text-xs font-bold hover:bg-[#00925d] transition-all shadow-sm flex items-center gap-2"
                              >
                                <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                                <span>استكشف الإقامة على KKday</span>
                              </a>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {hotelTabResults.map((hotel) => (
                              <div
                                key={hotel.id}
                                className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all border border-slate-200/80 flex flex-col sm:flex-row gap-4 p-4 items-center"
                              >
                                <div className="w-full sm:w-40 h-40 rounded-xl overflow-hidden bg-slate-200 flex-shrink-0 relative flex items-center justify-center">
                                  {hotel.img ? (
                                    <img
                                      key={`hotel-img-${hotel.id}`}
                                      src={hotel.img}
                                      alt={hotel.name}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        (e.target as HTMLElement).style.display = 'none';
                                        const ph = (e.target as HTMLElement).nextElementSibling as HTMLElement;
                                        if (ph) ph.style.display = 'flex';
                                      }}
                                    />
                                  ) : null}
                                  <div className={`absolute inset-0 bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-semibold p-2 text-center ${hotel.img ? 'hidden' : 'flex'}`}>
                                    صورة الفندق غير متوفرة
                                  </div>
                                  <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-md px-2 py-0.5 rounded-full text-xs font-bold text-[#005ab4] shadow-xs z-10">
                                    ★ {hotel.rating}
                                  </div>
                                </div>

                                <div className="flex-1 flex flex-col justify-between space-y-3 w-full">
                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs text-[#006578] font-bold">{hotel.city} • {hotel.neighborhood}</span>
                                      <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{hotel.stars}</span>
                                    </div>
                                    <h3 className="font-bold text-base text-[#151c27]">{hotel.name}</h3>
                                    <p className="text-xs text-slate-600">غرفة مزدوجة • إفطار مشمول • إلغاء مجاني</p>
                                  </div>

                                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                    <div>
                                      <div className="flex items-baseline gap-1" dir="ltr">
                                        <span className="text-base font-bold text-[#005ab4]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                          {Math.round(hotel.price * currentCurrency.rateToSar)}
                                        </span>
                                        <span className="text-[10px] text-slate-500">{currentCurrency.code} / ليلة (شامل الضرائب)</span>
                                      </div>
                                      <span className="text-[9px] text-slate-400 block">عبر {hotel.provider} • ضمان أفضل سعر</span>
                                    </div>

                                    <a
                                      href={hotel.partnerUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-4 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-all shadow-xs text-center"
                                    >
                                      شاهد العرض
                                    </a>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Secondary Partner Referral Banner (Klook & KKday) */}
                    <div className="w-full bg-[#f0f3ff] rounded-2xl p-5 border border-[#dce2f3] flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
                      <div className="space-y-1 text-center sm:text-right">
                        <h4 className="font-bold text-sm text-[#151c27]">خيارات إضافية لدى شركائنا (Klook & KKday)</h4>
                        <p className="text-xs text-[#414753]">ابحث عن الأنشطة والإقامة والفعاليات عبر شركائنا المعتمدين.</p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <a
                          href="https://klook.tpx.lu/E5xT8bbg"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-all shadow-xs"
                        >
                          استكشف Klook
                        </a>
                        <a
                          href="https://kkday.tpx.lu/m2W8qULR"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-xl bg-[#00a86b] text-white text-xs font-bold hover:bg-[#00925d] transition-all shadow-xs"
                        >
                          استكشف KKday
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* AI Search Tab */
                  <div className="w-full bg-white rounded-2xl shadow-xl p-6 flex flex-col gap-6 animate-in fade-in duration-200 border border-[#afecff]">
                    <div className="flex flex-col gap-1">
                      <h2 className="text-xl font-bold text-[#151c27]">{language === 'ar' ? 'صف رحلتك' : 'Describe Your Trip'}</h2>
                      <p className="text-xs text-[#414753]">{language === 'ar' ? 'اكتب وجهتك وتواريخك وتفضيلاتك بكلماتك بالعملة المفضلة.' : 'Write your destination, dates & preferences in your own words in your preferred currency.'}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(language === 'ar' ? ['مباشر', 'ذهاب وعودة', 'الأرخص'] : ['Direct', 'Round Trip', 'Cheapest']).map((chip) => {
                        const isSelected = aiSelectedChips.includes(chip);
                        return (
                          <button
                            key={chip}
                            onClick={() => toggleAiChip(chip)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                              isSelected
                                ? 'bg-[#005ab4] text-white shadow-xs'
                                : 'bg-[#f0f3ff] text-[#414753] hover:bg-[#e2e8f8]'
                            }`}
                            type="button"
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-col lg:flex-row gap-3 items-stretch">
                      <textarea
                        rows={3}
                        value={aiSearchPrompt}
                        onChange={(e) => setAiSearchPrompt(e.target.value)}
                        placeholder={language === 'ar' ? 'أريد رحلة من جدة إلى إسطنبول من 15 إلى 22 نوفمبر 2026، لمسافرين، بأقل سعر ومع توقفين كحد أقصى.' : 'I want a flight from Jeddah to Istanbul from Nov 15 to Nov 22, 2026, for 2 travelers, at the cheapest price with max 2 stops.'}
                        className="flex-1 p-4 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#005ab4] bg-slate-50/50 leading-relaxed resize-none"
                      />
                      <button
                        onClick={handleAiSearchSubmit}
                        disabled={aiParsing || searchingFlights}
                        className="h-auto min-h-[52px] lg:w-60 px-6 rounded-xl bg-[#005ab4] text-white text-sm font-bold flex items-center justify-center gap-2 shadow-md hover:bg-[#00458d] transition-all disabled:opacity-60"
                        type="button"
                      >
                        <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
                        <span>{aiParsing ? (language === 'ar' ? 'جاري التحليل...' : 'Analyzing...') : (language === 'ar' ? 'ابحث عن رحلات' : 'Search Flights')}</span>
                      </button>
                    </div>
                  </div>
                )}



                {previewMode && previewSearch && (
                  <div id="preview-results">
                    <PreviewFlightResults params={previewSearch} lang={language} currency={currentCurrency.code} onClose={() => setPreviewSearch(null)} />
                  </div>
                )}

                {/* Redesigned Metasearch Results Section */}
                {flightSearchPerformed && (() => {
                  const filteredFlights = flightsList.filter((f) => {
                    const convertedPrice = f.price * currentCurrency.rateToSar;
                    if (convertedPrice > filterMaxPrice) return false;
                    if (filterStops === 'direct' && f.duration !== 'مباشر') return false;
                    if (filterStops === '1' && f.duration !== 'توقف واحد') return false;
                    if (filterStops === '2+' && !f.duration.includes('توقفان') && f.duration === 'مباشر') return false;
                    if (filterAirline !== 'all' && f.airline !== filterAirline) return false;
                    return true;
                  }).sort((a, b) => {
                    const priceA = a.price * currentCurrency.rateToSar;
                    const priceB = b.price * currentCurrency.rateToSar;
                    const durA = a.durationMinutes ?? Infinity;
                    const durB = b.durationMinutes ?? Infinity;
                    if (flightSortBy === 'cheapest') return priceA - priceB;
                    if (flightSortBy === 'fastest') return durA - durB;
                    if (flightSortBy === 'recommended') return (durA * 0.4 + priceA * 0.06) - (durB * 0.4 + priceB * 0.06);
                    return priceA - priceB;
                  });

                  return (
                    <div className="w-full bg-[#f8fafc] rounded-3xl shadow-xl p-6 lg:p-8 flex flex-col gap-6 mt-6 animate-in fade-in duration-300 border border-slate-200/90">
                      {/* Results Header */}
                      <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-[#005ab4]/10 text-[#005ab4] flex items-center justify-center font-bold shadow-xs">
                            <span className="material-symbols-outlined text-[24px]">flight_takeoff</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <h2 className="text-xl font-extrabold text-[#151c27]" dir="ltr">
                                {originAirport.code} ➔ {destinationAirport.code}
                              </h2>
                              <span className="px-2.5 py-0.5 bg-[#f0f3ff] text-[#005ab4] text-xs font-bold rounded-full">
                                {flightError ? (language === 'ar' ? 'البحث غير متاح' : 'Search unavailable') : `${filteredFlights.length} ${language === 'ar' ? 'عروض متاحة' : 'offers available'}`}
                              </span>
                            </div>
                            <p className="text-xs text-[#414753] mt-1">
                              {tripType === 'multi-city'
                                ? `رحلة متعددة الوجهات | ${travelersDisplayString}`
                                : `من ${originAirport.cityAr} إلى ${destinationAirport.cityAr} | ${formattedDatesDisplay} | ${travelersDisplayString}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">
                          <a
                            href={partnerSearchUrl || buildAviasalesSearchUrl({ origin: originAirport.code, destination: destinationAirport.code, departureDate: formatDateToYYYYMMDD(departureDate), returnDate: tripType === 'one-way' ? '' : formatDateToYYYYMMDD(returnDate), adults, children: childrenCount, infants, cabinClass })}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-4 py-2 bg-[#005ab4] text-white text-xs font-bold rounded-xl hover:bg-[#00458d] transition-all flex items-center gap-1.5 shadow-md"
                          >
                            <span>البحث لدى Aviasales</span>
                            <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                          </a>
                        </div>
                      </div>

                      {/* Main 3-Column Metasearch Layout */}
                      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                        {/* Right Sidebar: Filters Panel (RTL) */}
                        <div className="lg:col-span-1 bg-white rounded-2xl p-5 shadow-sm border border-slate-200/80 flex flex-col gap-6 sticky top-4">
                          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-sm text-[#151c27] flex items-center gap-2">
                              <span className="material-symbols-outlined text-[18px] text-[#005ab4]">tune</span>
                              <span>تصفية النتائج</span>
                            </h3>
                            <button
                              onClick={() => {
                                setFilterStops('all');
                                setFilterAirline('all');
                                setFilterMaxPrice(15000);
                              }}
                              className="text-xs text-[#005ab4] hover:underline font-semibold"
                            >
                              إعادة تعيين
                            </button>
                          </div>

                          {/* Stops Filter */}
                          <div className="flex flex-col gap-2.5">
                            <label className="text-xs font-bold text-[#151c27]">المحطات (الترانزيت)</label>
                            <div className="grid grid-cols-2 gap-2">
                              {[
                                { id: 'all', label: 'الكل' },
                                { id: 'direct', label: 'مباشر فقط' },
                                { id: '1', label: 'توقف واحد' },
                                { id: '2+', label: 'توقفان أو أكثر' },
                              ].map((stopOpt) => (
                                <button
                                  key={stopOpt.id}
                                  onClick={() => setFilterStops(stopOpt.id)}
                                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-all border text-center ${
                                    filterStops === stopOpt.id
                                      ? 'bg-[#005ab4] text-white border-[#005ab4] shadow-xs'
                                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                  }`}
                                  type="button"
                                >
                                  {stopOpt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {/* Price Range Slider */}
                          <div className="flex flex-col gap-2.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#151c27]">الحد الأقصى للسعر</span>
                              <span className="font-mono text-[#005ab4] font-bold" dir="ltr">
                                {filterMaxPrice} {currentCurrency.code}
                              </span>
                            </div>
                            <input
                              type="range"
                              min="200"
                              max="15000"
                              step="100"
                              value={filterMaxPrice}
                              onChange={(e) => setFilterMaxPrice(Number(e.target.value))}
                              className="w-full accent-[#005ab4] cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-slate-400">
                              <span>200 {currentCurrency.code}</span>
                              <span>15,000+ {currentCurrency.code}</span>
                            </div>
                          </div>

                          {/* Partner Source Info */}
                          <div className="p-3.5 bg-[#f0f3ff] rounded-xl text-xs text-[#005ab4] border border-[#dce2f3] space-y-1.5">
                            <div className="font-bold flex items-center gap-1">
                              <span className="material-symbols-outlined text-[16px]">verified</span>
                              <span>شركاء الحجز المعتمدون</span>
                            </div>
                            <p className="text-[11px] text-[#414753] leading-relaxed">
                              يمكنك مراجعة التوفر والسعر النهائي لدى مزوّد الحجز.
                            </p>
                          </div>
                        </div>

                        {/* Center & Left: Sort Bar and Results List */}
                        <div className="lg:col-span-3 flex flex-col gap-4">
                          {/* Sort Bar Tabs */}
                          <div className="bg-white rounded-2xl p-2 shadow-sm border border-slate-200/80 flex items-center justify-between flex-wrap gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {[
                                { id: 'cheapest', label: 'الأرخص سعراً', icon: 'payments' },
                                { id: 'fastest', label: 'الأسرع وصولاً', icon: 'bolt' },
                                { id: 'recommended', label: 'الموصى به (الأفضل)', icon: 'thumb_up' },
                              ].map((tab) => (
                                <button
                                  key={tab.id}
                                  onClick={() => setFlightSortBy(tab.id as any)}
                                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                                    flightSortBy === tab.id
                                      ? 'bg-[#005ab4] text-white shadow-md'
                                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200/60'
                                  }`}
                                  type="button"
                                >
                                  <span className="material-symbols-outlined text-[16px]">{tab.icon}</span>
                                  <span>{tab.label}</span>
                                </button>
                              ))}
                            </div>
                            <div className="text-xs text-slate-500 px-2 font-medium">
                              ترتيب حسب: <strong className="text-[#151c27]">{flightSortBy === 'cheapest' ? 'الأرخص' : flightSortBy === 'fastest' ? 'الأسرع' : 'الموصى به'}</strong>
                            </div>
                          </div>

                          {/* Results Display */}
                          {searchingFlights ? (
                            <div className="py-20 text-center space-y-3 bg-white rounded-2xl shadow-sm border border-slate-200">
                              <div className="w-12 h-12 border-4 border-[#005ab4] border-t-transparent rounded-full animate-spin mx-auto"></div>
                              <p className="text-sm text-[#414753] font-medium">جاري البحث عن أسعار الرحلات المرجعية ({currentCurrency.code})...</p>
                            </div>
                          ) : flightError ? (
                            <div className="py-16 text-center bg-white rounded-2xl p-6 space-y-4 border border-red-100 shadow-sm">
                              <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                                <span className="material-symbols-outlined text-[24px]">error</span>
                              </div>
                              <h4 className="font-bold text-base text-red-700">تعذر جلب الرحلات</h4>
                              <p className="text-xs text-slate-600 max-w-md mx-auto">{flightError}</p>
                              <button
                                onClick={() => handlePerformFlightSearch('price')}
                                className="px-6 py-2.5 bg-[#005ab4] text-white text-xs font-bold rounded-xl shadow-md"
                              >
                                إعادة المحاولة
                              </button>
                            </div>
                          ) : filteredFlights.length === 0 ? (
                            <div className="py-16 text-center space-y-6 bg-white rounded-2xl p-8 border border-slate-200 shadow-sm">
                              <div className="w-16 h-16 rounded-2xl bg-[#f0f3ff] text-[#005ab4] flex items-center justify-center mx-auto shadow-xs">
                                <span className="material-symbols-outlined text-[32px]">flight_takeoff</span>
                              </div>
                              <div className="space-y-2 max-w-xl mx-auto">
                                <h4 className="font-bold text-lg text-[#151c27]">
                                  {language === 'ar' ? (flexibleFlightSearch ? 'لا توجد أسعار مرجعية ضمن 7 أيام من تواريخك' : 'لا توجد أسعار مرجعية لهذه التواريخ') : (flexibleFlightSearch ? 'No reference fares within 7 days of your dates' : 'No reference fares for these dates')}
                                </h4>
                                <p className="text-xs text-[#414753] leading-relaxed">
                                  {language === 'ar' ? 'يمكنك التحقق من التوفر والعملة لدى Aviasales.' : 'Check availability and currency directly with Aviasales.'}
                                </p>
                              </div>

                              <div className="flex flex-wrap justify-center gap-3 pt-2">
                                {tripType !== 'multi-city' && !flexibleFlightSearch && adults === 1 && !childrenCount && !infants && cabinClass === 'economy' && (
                                  <button type="button" onClick={() => handlePerformFlightSearch('price', true)} className="rounded-xl border border-[#005ab4] bg-white px-4 py-3 text-sm font-bold text-[#005ab4]">
                                    {language === 'ar' ? 'البحث قبل أو بعد 7 أيام' : 'Search within ±7 days'}
                                  </button>
                                )}
                                <a
                                  href={partnerSearchUrl || buildAviasalesSearchUrl({ origin: originAirport.code, destination: destinationAirport.code, departureDate: formatDateToYYYYMMDD(departureDate), returnDate: tripType === 'one-way' ? '' : formatDateToYYYYMMDD(returnDate), adults, children: childrenCount, infants, cabinClass })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-6 py-3 bg-[#005ab4] text-white text-sm font-bold rounded-xl hover:bg-[#00458d] transition-all shadow-md flex items-center gap-2"
                                >
                                  <span>البحث لدى Aviasales</span>
                                  <span className="material-symbols-outlined text-[18px]">open_in_new</span>
                                </a>
                              </div>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-4">
                              {flexibleFlightSearch && <p className="rounded-lg bg-blue-50 p-3 text-sm text-slate-700">{language === 'ar' ? 'أسعار مرجعية لتواريخ قريبة. راجع التواريخ المبينة لكل عرض.' : 'Reference fares for nearby dates. Check the dates shown on each fare.'}</p>}
                              {filteredFlights.map((flight) => (
                                <div
                                  key={flight.id}
                                  className="bg-white rounded-2xl p-5 shadow-sm hover:shadow-md transition-all border border-slate-200/90 grid grid-cols-1 md:grid-cols-[200px_120px_160px_120px_150px_140px] items-center gap-4 group"
                                >
                                  {/* 1. Airline Column */}
                                  <div className="flex items-center gap-3">
                                    {flight.airlineLogo ? (
                                      <img
                                        src={flight.airlineLogo}
                                        alt={flight.airline}
                                        className="w-12 h-12 rounded-xl object-contain bg-[#f0f3ff] p-1 shadow-xs"
                                        onError={(e) => {
                                          (e.target as HTMLElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <div className="w-12 h-12 rounded-xl bg-[#f0f3ff] flex items-center justify-center font-bold text-[#005ab4] font-mono text-base shadow-xs">
                                        {flight.code}
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <h3 className="font-bold text-sm text-[#151c27] truncate">{flight.airline}</h3>
                                      <span className="text-xs text-slate-500 block truncate font-mono" dir="ltr">{flight.flightNo || 'مجدولة'}</span>
                                    </div>
                                  </div>

                                  {/* 2. Departure Column */}
                                  <div className="flex flex-col items-center justify-center text-center">
                                    <span className="text-[10px] text-slate-400 font-semibold mb-0.5">المغادرة</span>
                                    <span className="text-base font-extrabold text-[#151c27] tracking-tight" style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                                      {flight.depTime}
                                    </span>
                                    <span className="text-xs text-slate-500 font-bold" dir="ltr">{flight.depCode}</span>
                                    <span className="text-xs text-slate-500" dir="ltr">{flight.departureDate}{flight.returnDate && ' / ' + flight.returnDate}</span>
                                  </div>

                                  {/* 3. Route & Duration Column */}
                                  <div className="flex flex-col items-center justify-center text-center px-2">
                                    <span className="text-xs text-[#006578] font-bold">{flight.duration}</span>
                                    <div className="w-full relative flex items-center my-1.5">
                                      <div className="w-full h-0.5 bg-[#dce2f3]"></div>
                                      <span className="material-symbols-outlined text-[#005ab4] text-[18px] absolute inset-x-0 mx-auto -top-2 bg-white px-1">flight</span>
                                    </div>
                                    <span className="text-[10px] text-slate-400">مباشر / ترانزيت</span>
                                  </div>

                                  {/* 4. Arrival Column */}
                                  <div className="flex flex-col items-center justify-center text-center">
                                    <span className="text-[10px] text-slate-400 font-semibold mb-0.5">الوصول</span>
                                    <span className="text-base font-extrabold text-[#151c27] tracking-tight" style={{ fontVariantNumeric: 'tabular-nums' }} dir="ltr">
                                      {flight.arrTime}
                                    </span>
                                    <span className="text-xs text-slate-500 font-bold" dir="ltr">{flight.arrCode}</span>
                                  </div>

                                  {/* 5. Price Column */}
                                  <div className="text-right flex flex-col items-end">
                                    <div className="flex items-baseline gap-1 justify-end" dir="ltr">
                                      <span className="text-xl font-extrabold text-[#005ab4]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                        {Math.round(flight.price * currentCurrency.rateToSar)}
                                      </span>
                                      <span className="text-xs text-slate-600 font-bold">{currentCurrency.code}</span>
                                    </div>
                                                                         {flight.airlineLogo ? (
                                       <img
                                         src={flight.airlineLogo}
                                         alt={flight.airline}
                                         className="w-6 h-6 rounded-md object-contain bg-[#f0f3ff] p-0.5 mt-1"
                                         onError={(e) => {
                                           (e.target as HTMLElement).style.display = 'none';
                                         }}
                                       />
                                     ) : (
                                       <span className="text-[10px] text-slate-500 block font-medium">{flight.airline}</span>
                                     )}
                                    <span className="text-[10px] text-slate-400 block">{flight.priceType}</span>
                                  </div>

                                  {/* 6. Action Button Column */}
                                  <div className="flex justify-end md:justify-center">
                                    <a
                                      href={flight.partnerUrl || partnerSearchUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="w-full md:w-auto px-4 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-all shadow-md text-center flex items-center justify-center gap-1.5"
                                    >
                                      <span>اختر</span>
                                      <span className="material-symbols-outlined text-[14px]">open_in_new</span>
                                    </a>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </section>

            {/* Section: Mid-year holiday destinations (links to static hotel guides) */}
            <section className="w-full max-w-7xl mx-auto px-5 pt-8">
              <div className="mb-4">
                <h2 className="text-2xl font-bold text-[#151c27]">{language === 'ar' ? 'وجهات إجازة منتصف العام' : 'Mid-year holiday destinations'}</h2>
                <p className="text-sm text-[#414753]">{language === 'ar' ? 'أفكار لرحلتك القادمة: فنادق وجولات وكل ما تحتاجه في مكان واحد' : 'Ideas for your next trip: hotels, tours and essentials in one place'}</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { slug: 'alula', name: language === 'ar' ? 'العلا' : 'AlUla', note: language === 'ar' ? 'منتجعات الصحراء في أجمل مواسمها' : 'Desert resorts at their best', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/13/Al_Ula_%286748577917%29.jpg/500px-Al_Ula_%286748577917%29.jpg' },
                  { slug: 'riyadh', name: language === 'ar' ? 'الرياض' : 'Riyadh', note: language === 'ar' ? 'موسم الرياض والفعاليات' : 'Riyadh Season & events', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Riyadh_Skyline.jpg/500px-Riyadh_Skyline.jpg' },
                  { slug: 'dubai', name: language === 'ar' ? 'دبي' : 'Dubai', note: language === 'ar' ? 'الأقرب للعائلات' : 'Closest for families', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/1b/Dubai_Skyline_and_Burj_Khalifa_-_25072008.jpg/500px-Dubai_Skyline_and_Burj_Khalifa_-_25072008.jpg' },
                  { slug: 'istanbul', name: language === 'ar' ? 'إسطنبول' : 'Istanbul', note: language === 'ar' ? 'الأكثر طلبًا في الشتاء' : 'Most popular this winter', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Historical_peninsula_and_modern_skyline_of_Istanbul.jpg/500px-Historical_peninsula_and_modern_skyline_of_Istanbul.jpg' },
                  { slug: 'baku', name: language === 'ar' ? 'باكو' : 'Baku', note: language === 'ar' ? 'أجواء شتوية وجبال' : 'Winter vibes & mountains', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/2e/Flame_towers_from_Baku_boulevard.JPG/500px-Flame_towers_from_Baku_boulevard.JPG' },
                  { slug: 'cairo', name: language === 'ar' ? 'القاهرة' : 'Cairo', note: language === 'ar' ? 'رحلة اقتصادية للعائلة' : 'Budget family trip', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/db/Cairo_From_Tower_%28cropped%29.jpg/500px-Cairo_From_Tower_%28cropped%29.jpg' }
                ].map(d => (
                  <a key={d.slug} href={`${language === 'en' ? '/en' : ''}/hotels/${d.slug}/`} className="group rounded-2xl overflow-hidden bg-white border border-[#e2e8f8] shadow-sm hover:shadow-md transition-all">
                    <div className="h-28 overflow-hidden"><img src={d.img} alt={d.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform" /></div>
                    <div className="p-3">
                      <div className="font-bold text-[#151c27]">{d.name}</div>
                      <div className="text-xs text-[#414753]">{d.note}</div>
                    </div>
                  </a>
                ))}
              </div>
              <a href={(language === 'en' ? '/en' : '') + '/hotels/'} className="inline-block mt-3 text-sm font-bold text-[#005ab4] hover:underline">{language === 'ar' ? 'كل أدلة الوجهات ←' : 'All destination guides →'}</a>
            </section>

            {/* Section: Secondary Travel Services Grid including Kiwitaxi, Localrent & Airalo */}
            <section className="w-full max-w-7xl mx-auto px-5 py-8">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-2xl font-bold text-[#151c27]">{language === 'ar' ? 'خدمات السفر المتكاملة' : 'Travel essentials'}</h2>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'كل ما يلزم رحلتك من حجز المقعد وحتى انتقالات المطار وتأجير السيارات وشرائح الاتصال' : 'Everything for your trip: airport transfers, car rental, eSIM data and more'}</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <div className="p-6 rounded-2xl bg-gradient-to-br from-[#005ab4]/10 via-white to-[#006578]/10 border border-[#afecff] shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#d6e3ff] text-[#005ab4] flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">airport_shuttle</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'انتقالات المطار (Kiwitaxi و GetTransfer)' : 'Airport transfers (Kiwitaxi & GetTransfer)'}</h3>
                      <span className="text-xs text-[#005ab4] font-semibold">{language === 'ar' ? 'خدمات نقل موثوقة ومريحة' : 'Reliable, comfortable rides'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'استكشف خدمات النقل من وإلى المطار' : 'Book rides to and from the airport'}</p>
                  <a
                    href="https://kiwitaxi.tpx.lu/phKkWBAl"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#005ab4] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#00458d] transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'عرض خيارات النقل لدى Kiwitaxi' : 'See Kiwitaxi transfers'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                  <a
                    href="https://gettransfer.tpx.lu/OGSvZGKP"
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    className="-mt-2 w-full h-11 rounded-xl bg-[#f26b1d] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#d95c14] transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'عروض أسعار أرخص لدى GetTransfer' : 'Cheaper driver offers on GetTransfer'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                  <p className="-mt-2 text-[11px] leading-relaxed text-slate-500">{language === 'ar' ? 'Kiwitaxi: سعر ثابت مسبقًا • GetTransfer: عروض من سائقين وغالبًا أرخص' : 'Kiwitaxi: fixed upfront price • GetTransfer: offers from drivers, often cheaper'}</p>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#afecff] text-[#001f27] flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">directions_car</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'تأجير السيارات (Localrent)' : 'Car rental (Localrent)'}</h3>
                      <span className="text-xs text-[#006578] font-semibold">{language === 'ar' ? 'أفضل أسعار استئجار السيارات عالمياً' : 'Great car rental prices worldwide'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'احجز سيارتك المفضلة بكل سهولة وأمان عبر شريكنا المعتمد.' : 'Book your car easily and safely with our partner.'}</p>
                  <a
                    href="https://localrent.tpx.lu/QRRUwLpL"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#006578] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#004e5d] transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'استكشف السيارات لدى Localrent' : 'Browse cars on Localrent'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[#dae2ff] text-[#365aaf] flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">sim_card</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'شرائح الإنترنت eSIM (Airalo)' : 'eSIM data (Airalo)'}</h3>
                      <span className="text-xs text-[#365aaf] font-semibold">{language === 'ar' ? 'تفعيل فوري في أكثر من 200 دولة' : 'Instant activation in 200+ countries'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'استكشف باقات الإنترنت لرحلتك' : 'Find a data plan for your trip'}</p>
                  <a
                    href="https://airalo.tpx.lu/Emz5PDYg"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-[#365aaf] text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-[#174296] transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'عرض باقات Airalo' : 'See Airalo plans'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">gavel</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'تعويضات الرحلات (AirHelp)' : 'Flight compensation (AirHelp)'}</h3>
                      <span className="text-xs text-amber-700 font-semibold">{language === 'ar' ? 'تعويض حتى 600€ عن التأخير والإلغاء' : 'Up to €600 for delays and cancellations'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'احصل على تعويضك المالي في حال تأخر أو إلغاء رحلتك الجوية.' : 'Claim compensation if your flight was delayed or cancelled.'}</p>
                  <a
                    href="https://airhelp.tpx.lu/PLQj9OIx"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-amber-700 transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'فحص التعويض لدى AirHelp' : 'Check with AirHelp'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">local_activity</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'الأنشطة والجولات (KKday)' : 'Tours & activities (KKday)'}</h3>
                      <span className="text-xs text-orange-600 font-semibold">{language === 'ar' ? 'جولات سياحية وأنشطة حول العالم' : 'Tours and activities worldwide'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'احجز أجمل الأنشطة والفعاليات السياحية بكل سهولة وأمان.' : 'Book top tours and experiences easily and safely.'}</p>
                  <a
                    href="https://kkday.tpx.lu/m2W8qULR"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-orange-600 transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'استكشف الأنشطة لدى KKday' : 'Explore KKday'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>

                <div className="p-6 rounded-2xl bg-white border border-slate-100 shadow-sm flex flex-col justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-sm">
                      <span className="material-symbols-outlined text-[26px]">verified</span>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-[#151c27]">{language === 'ar' ? 'تعويضات الطيران (Compensair)' : 'Flight compensation (Compensair)'}</h3>
                      <span className="text-xs text-emerald-700 font-semibold">{language === 'ar' ? 'مطالبة تعويض الرحلات المتأخرة' : 'Claim for delayed flights'}</span>
                    </div>
                  </div>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'احصل على تعويضك حتى 600 يورو عند تأخير أو إلغاء رحلتك.' : 'Get up to €600 when your flight is delayed or cancelled.'}</p>
                  <a
                    href="https://compensair.tpx.lu/ccOwgcza"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full h-11 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-2 hover:bg-emerald-700 transition-all text-center shadow-sm"
                  >
                    <span>{language === 'ar' ? 'فحص التعويض لدى Compensair' : 'Check with Compensair'}</span>
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  </a>
                </div>
              </div>
            </section>

            <div className="mx-auto w-full max-w-7xl space-y-5 px-4 py-8">
              <HotelBookingPartners language={language} />
              <WorldwideHotelDirectory language={language} />
            </div>
          </div>
        )}

        {/* Tab: Dedicated Hotels View */}
        {activeTab === 'hotels' && (
          <div className="max-w-7xl mx-auto px-5 py-8 space-y-8 animate-in fade-in duration-200">
            {/* Header & Description */}
            <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[#005ab4]">
                <span className="material-symbols-outlined text-[24px]">hotel</span>
                <h1 className="text-2xl md:text-3xl font-bold text-[#151c27]">{language === 'ar' ? 'حجز الفنادق وأماكن الإقامة' : 'Hotels & stays'}</h1>
              </div>
              <p className="text-sm text-[#414753]">{language === 'ar' ? 'ابحث عن أماكن الإقامة وقارن الأسعار، ويكتمل الحجز لدى الشريك.' : 'Search stays and compare prices; you book directly with our partner.'}</p>
              {previewMode && <StaysPreview lang={language} currency={currentCurrency.code} />}
            </div>

            {/* Dedicated Hotel Search Form */}
            <div className="bg-white rounded-2xl p-6 md:p-8 shadow-xl border border-slate-200/80 space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
                {/* 1. Destination Input */}
                <div
                  onClick={() => setHotelDestPickerOpen(true)}
                  className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                >
                  <span className="text-xs text-[#414753]">{language === 'ar' ? 'المدينة أو الوجهة' : 'City or Destination'}</span>
                  <div className="flex items-center gap-1.5 mt-0.5 text-base font-bold text-[#151c27]">
                    <span className="material-symbols-outlined text-[#005ab4] text-[18px]">location_on</span>
                    <span className="truncate">{getHotelDestDisplay(hotelTabDestKey, hotelTabDest)}</span>
                  </div>
                  <span className="text-[11px] text-[#006578]">{language === 'ar' ? 'اختر وجهتك المفضلة' : 'Choose destination'}</span>
                </div>

                {/* 2. Check-in & Check-out Dates */}
                <div
                  onClick={openCalendarModal}
                  className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                >
                  <span className="text-xs text-[#414753]">{language === 'ar' ? 'تاريخ الوصول - المغادرة' : 'Check-in – Check-out'}</span>
                  <div className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-[#151c27]">
                    <span className="material-symbols-outlined text-[#005ab4] text-[18px]">calendar_today</span>
                    <span className="truncate">
                      {hotelTabCheckIn.getDate()} {language === 'ar' ? arabicMonths[hotelTabCheckIn.getMonth()] : hotelTabCheckIn.toLocaleString('en', { month: 'short' })} – {hotelTabCheckOut.getDate()} {language === 'ar' ? arabicMonths[hotelTabCheckOut.getMonth()] : hotelTabCheckOut.toLocaleString('en', { month: 'short' })}
                    </span>
                  </div>
                  <span className="text-[11px] text-[#006578]">{language === 'ar' ? 'انقر لتعديل التواريخ' : 'Click to edit'}</span>
                </div>

                {/* 3. Rooms & Guests */}
                <div
                  onClick={() => setHotelGuestsModalOpen(true)}
                  className="flex flex-col justify-center px-4 py-3 rounded-xl bg-[#f0f3ff] hover:bg-[#e7eefe] transition-colors cursor-pointer"
                >
                  <span className="text-xs text-[#414753]">{language === 'ar' ? 'الغرف والضيوف' : 'Rooms & Guests'}</span>
                  <div className="flex items-center gap-1 mt-0.5 text-sm font-semibold text-[#151c27]">
                    <span className="material-symbols-outlined text-[#005ab4] text-[18px]">group</span>
                    <span className="truncate">{language === 'ar' ? `${hotelTabRooms} غرفة، ${hotelTabAdults + hotelTabChildren} ضيوف` : `${hotelTabRooms} Room, ${hotelTabAdults + hotelTabChildren} Guests`}</span>
                  </div>
                  <span className="text-[11px] text-[#414753]">{language === 'ar' ? 'تعديل الغرف والنزلاء' : 'Edit rooms & guests'}</span>
                </div>

                {/* 4. Search Button */}
                <div className="flex items-end">
                  <button
                    onClick={handlePerformHotelSearch}
                    disabled={hotelTabSearching}
                    onKeyDown={(e) => e.key === 'Enter' && handlePerformHotelSearch()}
                    className="w-full h-[54px] rounded-xl bg-[#005ab4] text-white text-base font-bold flex items-center justify-center gap-2 shadow-md hover:bg-[#00458d] transition-all active:scale-[0.99] disabled:opacity-60"
                    type="button"
                  >
                    <span className="material-symbols-outlined text-[20px]">search</span>
                    <span>{hotelTabSearching ? (language === 'ar' ? 'جاري البحث...' : 'Searching...') : (language === 'ar' ? 'ابحث عن فنادق' : 'Search Hotels')}</span>
                  </button>
                </div>
              </div>
            </div>

            <HotelBookingPartners language={language} />
            <KlookTours language={language} city={hotelTabDestKey} />
            <FeaturedHotels language={language} destination={hotelTabDestKey} stay={{ checkIn: formatDateToYYYYMMDD(hotelTabCheckIn), checkOut: formatDateToYYYYMMDD(hotelTabCheckOut), guests: hotelTabAdults + hotelTabChildren, rooms: hotelTabRooms }} />



            {/* Hotel Search Results */}
            {hotelTabSearched && (
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <h2 className="text-xl font-bold text-[#151c27]">
                  {language === 'ar' ? `نتائج البحث في ${hotelTabDest} (${currentCurrency.code})` : `Results in ${getHotelDestDisplay(hotelTabDestKey, hotelTabDest)} (${currentCurrency.code})`}
                </h2>
                <span className="px-3 py-1 bg-[#f0f3ff] text-[#005ab4] text-xs font-bold rounded-full">
                  {hotelTabError ? (language === 'ar' ? 'النتائج لدى Klook' : 'Results on Klook') : `${hotelTabResults.length}`}
                </span>
              </div>

              {hotelTabSearching ? (
                <div className="py-20 text-center space-y-3 bg-white rounded-2xl shadow-sm">
                  <div className="w-10 h-10 border-4 border-[#005ab4] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-sm text-[#414753]">جاري البحث عن أفضل الفنادق المتاحة في {hotelTabDest}...</p>
                </div>
              ) : hotelTabError ? (
                <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5 text-start space-y-2">
                  <p className="text-sm font-bold text-blue-900">{hotelTabError}</p>
                  <p className="text-xs leading-relaxed text-blue-900">{language === 'ar' ? 'تصفّح فنادق المدينة في الدليل أعلاه أو ابحث عن إقامة لدى شريكنا Klook. يتحقق الزائر من السعر والتوفر لدى الشريك قبل الحجز.' : 'Browse city hotels in the guide above or search stays on our partner Klook, where you check price and availability before booking.'}</p>
                  <a
                    href={hotelStayLink(hotelTabDestKey, '', { checkIn: formatDateToYYYYMMDD(hotelTabCheckIn), checkOut: formatDateToYYYYMMDD(hotelTabCheckOut), guests: hotelTabAdults + hotelTabChildren, rooms: hotelTabRooms })}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    className="inline-block rounded-xl bg-[#005ab4] px-5 py-2.5 text-xs font-bold text-white"
                  >{language === 'ar' ? 'ابحث عن إقامة على Klook' : 'Find stays on Klook'}</a>
                </div>
              ) : hotelTabResults.length === 0 ? (
                <div className="py-20 text-center bg-white rounded-2xl shadow-sm p-6 space-y-3">
                  <span className="material-symbols-outlined text-slate-300 text-[48px]">hotel</span>
                  <h3 className="text-base font-bold text-slate-700">لا توجد فنادق متاحة لهذه الوجهة في التواريخ المحددة</h3>
                  <p className="text-xs text-slate-500">جرب تغيير تواريخ الوصول والمغادرة أو اختيار وجهة أخرى.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {hotelTabResults.map((hotel) => (
                    <div
                      key={hotel.id}
                      className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all border border-slate-200/80 flex flex-col md:flex-row gap-4 p-4 items-center"
                    >
                      <div className="w-full md:w-48 h-48 rounded-xl overflow-hidden bg-slate-100 flex-shrink-0 relative">
                        <img
                          src={hotel.img}
                          alt={hotel.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = 'none';
                          }}
                        />
                        <div className="absolute top-2 right-2 bg-white/90 backdrop-blur-md px-2 py-0.5 rounded-full text-xs font-bold text-[#005ab4] shadow-xs">
                          ★ {hotel.rating}
                        </div>
                      </div>

                      <div className="flex-1 flex flex-col justify-between space-y-3 w-full">
                        <div className="space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[#006578] font-bold">{hotel.city} • {hotel.neighborhood}</span>
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded">{hotel.stars}</span>
                          </div>
                          <h3 className="font-bold text-base text-[#151c27]">{hotel.name}</h3>
                          <p className="text-xs text-slate-600">غرفة مزدوجة فاخرة • إفطار مجاني مشمول • إلغاء مجاني</p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                          <div>
                            <div className="flex items-baseline gap-1" dir="ltr">
                              <span className="text-xl font-bold text-[#005ab4]" style={{ fontVariantNumeric: 'tabular-nums' }}>
                                {Math.round(hotel.price * currentCurrency.rateToSar)}
                              </span>
                              <span className="text-xs text-slate-600">{currentCurrency.code} / لكل ليلة</span>
                            </div>
                            <span className="text-[10px] text-slate-400 block">{hotel.pricingBasis} (عبر {hotel.provider})</span>
                          </div>

                          <a
                            href={hotel.partnerUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-5 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-all shadow-sm text-center"
                          >
                            شاهد العرض
                          </a>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}
          </div>
        )}


        {/* Tab: AI Assistant View */}
        {activeTab === 'ai-assistant' && (
          <div className="max-w-4xl mx-auto px-5 py-8 space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#005ab4] to-[#006578] text-white flex items-center justify-center shadow-md">
                  <span className="material-symbols-outlined text-[26px]">smart_toy</span>
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-[#151c27]">{language === 'ar' ? 'المساعد الذكي للسفر' : 'AI travel assistant'}</h1>
                  <p className="text-sm text-[#414753]">{language === 'ar' ? 'اسأل عن وجهتك وميزانيتك ووقت السفر، وسيقترح لك المساعد الروابط المناسبة.' : 'Ask about your destination, budget and travel dates, and the assistant will suggest the right links.'}</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm flex flex-col h-[500px]">
              <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                {chatMessages.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${
                        msg.sender === 'user'
                          ? 'bg-[#005ab4] text-white rounded-br-sm'
                          : 'bg-[#f0f3ff] text-[#151c27] rounded-bl-sm border border-[#e7eefe]'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>
                      {msg.links && msg.links.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-3">
                          {msg.links.map((l, i) => (
                            <a
                              key={i}
                              href={l.url}
                              target={l.url.startsWith('/') ? '_self' : '_blank'}
                              rel={l.url.startsWith('/') ? undefined : 'nofollow sponsored noopener'}
                              className="px-3 py-1.5 bg-[#005ab4] text-white text-xs rounded-lg font-bold hover:bg-[#00458d]"
                            >
                              {l.label}
                            </a>
                          ))}
                        </div>
                      )}
                      {msg.tips && msg.tips.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3 pt-2 border-t border-slate-200/60">
                          {msg.tips.map((tip, i) => (
                            <button
                              key={i}
                              onClick={() => handleSendChatMessage(tip)}
                              className="px-2.5 py-1 bg-white text-[#00458d] text-xs rounded-lg font-semibold hover:bg-slate-50 shadow-xs"
                            >
                              💡 {tip}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                    <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.timestamp}</span>
                  </div>
                ))}
                <div ref={chatBottomRef} />
              </div>

              <div className="pt-4 border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                  placeholder={language === 'ar' ? 'اكتب سؤالك لمساعد AraboAir الذكي...' : 'Ask the AraboAir assistant...'}
                  className="flex-1 h-12 px-4 rounded-xl border border-[#c1c6d6] text-sm outline-none focus:border-[#005ab4]"
                />
                <button
                  onClick={() => handleSendChatMessage()}
                  className="h-12 px-6 bg-[#005ab4] text-white rounded-xl text-xs font-bold hover:bg-[#00458d]"
                >{language === 'ar' ? 'إرسال' : 'Send'}</button>
              </div>
            </div>
          </div>
        )}

      </main>

      {/* Currency Selector Modal */}
      {currencyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">اختر العملة المفضلة</h3>
              <button onClick={() => setCurrencyModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 max-h-[60vh] overflow-y-auto">
              {CURRENCIES_DATA.map((c) => {
                const isSelected = currentCurrency.code === c.code;
                return (
                  <button
                    key={c.code}
                    onClick={() => {
                      setCurrentCurrency(c);
                      setCurrencyModalOpen(false);
                    }}
                    className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${
                      isSelected
                        ? 'bg-[#005ab4] text-white border-[#005ab4] shadow-sm'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-[#151c27]'
                    }`}
                  >
                    <div className="flex flex-col items-start">
                      <span className="font-bold text-sm">{c.code}</span>
                      <span className={`text-xs ${isSelected ? 'text-white/80' : 'text-slate-500'}`}>{c.nameAr}</span>
                    </div>
                    <span className={`font-mono text-sm font-bold px-2 py-1 rounded ${isSelected ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                      {c.symbol}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* AI Search Summary / Confirmation Modal */}
      {aiSummaryModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">ملخص رحلتك المحللة بالذكاء الاصطناعي</h3>
              <button onClick={() => setAiSummaryModal(null)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="p-4 bg-[#f0f3ff] rounded-xl text-sm text-[#151c27] space-y-2">
              <div className="font-bold text-[#005ab4]">تأكيد تفاصيل البحث:</div>
              <div>{aiSummaryModal.summaryText}</div>
              {aiSummaryModal.clarificationNeeded && (
                <div className="p-3 bg-amber-50 text-amber-900 rounded-lg text-xs border border-amber-200 mt-2">
                  <strong>تنبيه توضيحي:</strong> {aiSummaryModal.clarificationNeeded}
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                onClick={() => setAiSummaryModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                تعديل الطلب
              </button>
              <button
                onClick={confirmAiSearch}
                className="px-6 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-colors shadow-sm"
              >
                تأكيد وبدء البحث
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Travelers & Cabin Modal */}
      {travelersModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">المسافرون ودرجة السفر</h3>
              <button onClick={() => setTravelersModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-5">
              {/* Adults Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">البالغون</h4>
                  <span className="text-xs text-slate-500">12 سنة فأكثر</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTempAdults(Math.max(1, tempAdults - 1))}
                    disabled={tempAdults <= 1}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8] disabled:opacity-40 disabled:cursor-not-allowed"
                    type="button"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold text-base" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tempAdults}
                  </span>
                  <button
                    onClick={() => setTempAdults(tempAdults + 1)}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8]"
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Children Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">الأطفال</h4>
                  <span className="text-xs text-slate-500">من 2 إلى 11 سنة</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTempChildren(Math.max(0, tempChildren - 1))}
                    disabled={tempChildren <= 0}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8] disabled:opacity-40 disabled:cursor-not-allowed"
                    type="button"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold text-base" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tempChildren}
                  </span>
                  <button
                    onClick={() => setTempChildren(tempChildren + 1)}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8]"
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Infants Counter */}
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">الرضع</h4>
                  <span className="text-xs text-slate-500">أقل من سنتين</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTempInfants(Math.max(0, tempInfants - 1))}
                    disabled={tempInfants <= 0}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8] disabled:opacity-40 disabled:cursor-not-allowed"
                    type="button"
                  >
                    -
                  </button>
                  <span className="w-6 text-center font-bold text-base" style={{ fontVariantNumeric: 'tabular-nums' }}>
                    {tempInfants}
                  </span>
                  <button
                    onClick={() => {
                      if (tempInfants >= tempAdults) {
                        alert('لا يمكن أن يتجاوز عدد الرضع عدد البالغين.');
                        return;
                      }
                      setTempInfants(tempInfants + 1);
                    }}
                    className="w-9 h-9 rounded-xl bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center hover:bg-[#e2e8f8]"
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-3 border-t border-slate-100">
              <h4 className="font-bold text-sm text-[#151c27]">درجة السفر</h4>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'economy', label: 'الدرجة الاقتصادية' },
                  { id: 'premium_economy', label: 'الاقتصادية المميزة' },
                  { id: 'business', label: 'درجة رجال الأعمال' },
                  { id: 'first', label: 'الدرجة الأولى' },
                ].map((cabin) => {
                  const isSelected = tempCabinClass === cabin.id;
                  return (
                    <button
                      key={cabin.id}
                      onClick={() => setTempCabinClass(cabin.id as any)}
                      className={`p-3 rounded-xl border text-right text-xs font-bold transition-all flex items-center justify-between ${
                        isSelected
                          ? 'bg-[#005ab4] text-white border-[#005ab4] shadow-xs'
                          : 'bg-[#f9f9ff] text-[#151c27] border-slate-200 hover:bg-slate-100'
                      }`}
                      type="button"
                    >
                      <span>{cabin.label}</span>
                      <span className={`w-4 h-4 rounded-full border flex items-center justify-center ${isSelected ? 'border-white bg-white' : 'border-slate-300'}`}>
                        {isSelected && <span className="w-2 h-2 rounded-full bg-[#005ab4]"></span>}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setTravelersModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
                type="button"
              >
                إلغاء
              </button>
              <button
                onClick={() => {
                  setAdults(tempAdults);
                  setChildrenCount(tempChildren);
                  setInfants(tempInfants);
                  setCabinClass(tempCabinClass);
                  setTravelersModalOpen(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-colors shadow-sm"
                type="button"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Integrated Searchable Airport Picker Modal */}
      {airportPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-lg w-full max-h-[85vh] sm:max-h-[80vh] p-6 shadow-2xl flex flex-col gap-4 animate-in fade-in slide-in-from-bottom-6 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">
                {activeMultiCityIndex !== null
                  ? `اختر مطار المحطة ${activeMultiCityIndex.index + 1} (${activeMultiCityIndex.field === 'origin' ? 'المغادرة' : 'الوصول'})`
                  : airportPickerType === 'origin'
                  ? 'اختر مطار المغادرة (من أين؟)'
                  : 'اختر مطار الوصول (إلى أين؟)'}
              </h3>
              <button
                onClick={() => setAirportPickerOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="relative">
              <span className="material-symbols-outlined absolute right-3 top-3.5 text-slate-400 text-[20px]">search</span>
              <input
                ref={searchInputRef}
                type="text"
                value={airportSearchQuery}
                onChange={(e) => setAirportSearchQuery(e.target.value)}
                placeholder="ابحث بالمدينة، اسم المطار، أو رمز IATA..."
                className="w-full h-12 pr-10 pl-4 rounded-xl border border-slate-200 text-sm outline-none focus:border-[#005ab4] bg-slate-50/50"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1 max-h-[50vh]">
              {airportLoading ? (
                <div className="py-12 text-center space-y-2">
                  <div className="w-8 h-8 border-3 border-[#005ab4] border-t-transparent rounded-full animate-spin mx-auto"></div>
                  <p className="text-xs text-slate-500">جارِ البحث...</p>
                </div>
              ) : filteredAirports.length === 0 ? (
                <div className="py-12 text-center space-y-2">
                  <span className="material-symbols-outlined text-slate-300 text-[36px]">search_off</span>
                  <p className="text-sm text-slate-500">لا توجد مطارات مطابقة لبحثك</p>
                </div>
              ) : (
                filteredAirports.map((airport) => (
                  <div
                    key={airport.code}
                    onClick={() => selectAirport(airport)}
                    className="p-3.5 rounded-xl flex items-center justify-between bg-white hover:bg-slate-50 border border-slate-100 cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#f0f3ff] text-[#005ab4] flex items-center justify-center font-bold text-sm">
                        <span dir="ltr">{airport.code}</span>
                      </div>
                      <div>
                        <div className="font-bold text-sm text-[#151c27]">
                          {airport.cityAr} — {airport.nameAr} — <span dir="ltr" className="text-[#005ab4] font-mono">{airport.code}</span> — {airport.countryAr}
                        </div>
                        <div className="text-xs text-slate-500" dir="ltr">
                          {airport.cityEn}, {airport.countryEn}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700" dir="ltr">
                      {airport.code}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Custom Date-Range Picker Modal */}
      {calendarModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">اختر تواريخ الرحلة</h3>
              <button onClick={() => setCalendarModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3 bg-[#f0f3ff] rounded-xl text-xs">
              <div>
                <span className="text-[#414753] block font-medium">المغادرة</span>
                <strong className="text-[#005ab4] text-sm">{formatDateDisplay(tempDeparture) || 'اختر تاريخ'}</strong>
              </div>
              {tripType === 'round' && (
                <div>
                  <span className="text-[#414753] block font-medium">العودة</span>
                  <strong className="text-[#005ab4] text-sm">{formatDateDisplay(tempReturn) || 'اختر تاريخ'}</strong>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-2 py-1">
              <button
                onClick={prevMonth}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#151c27] transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">chevron_right</span>
              </button>
              <h4 className="text-base font-bold text-[#151c27]">
                {arabicMonths[viewMonth]} {viewYear}
              </h4>
              <button
                onClick={nextMonth}
                className="w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-[#151c27] transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">chevron_left</span>
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-xs font-bold text-[#414753] py-1 border-b border-slate-100">
              {arabicWeekdays.map((wd, i) => (
                <div key={i}>{wd}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-sm py-2">
              {getDaysInMonth(viewYear, viewMonth).map((d, index) => {
                if (!d) return <div key={`empty-${index}`} />;

                const today = new Date();
                today.setHours(0, 0, 0, 0);
                const isPast = d < today;

                const isDep = tempDeparture && d.toDateString() === tempDeparture.toDateString();
                const isRet = tempReturn && d.toDateString() === tempReturn.toDateString();
                const isInBetween =
                  tempDeparture &&
                  tempReturn &&
                  d > tempDeparture &&
                  d < tempReturn;

                let btnClass = 'w-10 h-10 mx-auto rounded-full flex items-center justify-center text-xs font-semibold transition-all ';
                if (isPast) {
                  btnClass += 'text-slate-300 cursor-not-allowed';
                } else if (isDep || isRet) {
                  btnClass += 'bg-[#005ab4] text-white shadow-md scale-105';
                } else if (isInBetween) {
                  btnClass += 'bg-[#f0f3ff] text-[#00458d] rounded-none';
                } else {
                  btnClass += 'text-[#151c27] hover:bg-slate-100';
                }

                return (
                  <button
                    key={d.toISOString()}
                    disabled={isPast}
                    onClick={() => handleDateClick(d)}
                    className={btnClass}
                  >
                    {d.getDate()}
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                onClick={() => setCalendarModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                إلغاء
              </button>
              <button
                disabled={!tempDeparture || (tripType === 'round' && !tempReturn)}
                onClick={() => {
                  setDepartureDate(tempDeparture);
                  setReturnDate(tempReturn);
                  setCalendarModalOpen(false);
                }}
                className="px-6 py-2.5 rounded-xl bg-[#005ab4] text-white text-xs font-bold hover:bg-[#00458d] transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hotel Destination Picker Modal */}
      {hotelDestPickerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">اختر وجهة الفندق</h3>
              <button onClick={() => setHotelDestPickerOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {featuredHotelCities.map((city) => (
                <div
                  key={city.key}
                  onClick={() => {
                    setHotelTabDest(city.ar);
                    setHotelTabDestKey(city.key);
                    setHotelDestPickerOpen(false);
                  }}
                  className="p-3.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-100 cursor-pointer flex items-center justify-between font-bold text-sm text-[#151c27]"
                >
                  <span>{language === 'ar' ? city.ar : city.en}</span>
                  <span className="material-symbols-outlined text-[#005ab4] text-[18px]">chevron_left</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Hotel Guests Modal */}
      {hotelGuestsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-lg font-bold text-[#151c27]">الغرف والضيوف</h3>
              <button onClick={() => setHotelGuestsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">الغرف</h4>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setHotelTabRooms(Math.max(1, hotelTabRooms - 1))} disabled={hotelTabRooms <= 1} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">-</button>
                  <span className="font-bold text-base">{hotelTabRooms}</span>
                  <button onClick={() => setHotelTabRooms(hotelTabRooms + 1)} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">+</button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">البالغون</h4>
                  <span className="text-xs text-slate-500">12 سنة فأكثر</span>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setHotelTabAdults(Math.max(1, hotelTabAdults - 1))} disabled={hotelTabAdults <= 1} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">-</button>
                  <span className="font-bold text-base">{hotelTabAdults}</span>
                  <button onClick={() => setHotelTabAdults(hotelTabAdults + 1)} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">+</button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#151c27]">الأطفال</h4>
                  <span className="text-xs text-slate-500">من 2 إلى 11 سنة</span>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={() => setHotelTabChildren(Math.max(0, hotelTabChildren - 1))} disabled={hotelTabChildren <= 0} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">-</button>
                  <span className="font-bold text-base">{hotelTabChildren}</span>
                  <button onClick={() => setHotelTabChildren(hotelTabChildren + 1)} className="w-8 h-8 rounded-lg bg-[#f0f3ff] text-[#005ab4] font-bold flex items-center justify-center">+</button>
                </div>
              </div>
            </div>
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setHotelGuestsModalOpen(false)}
                className="px-6 py-2.5 bg-[#005ab4] text-white rounded-xl text-xs font-bold hover:bg-[#00458d]"
              >
                تأكيد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full bg-[#f0f3ff] shadow-[0_-1px_8px_rgba(0,0,0,0.02)] mt-auto">
        <div className="w-full px-5 py-12">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 mb-12">
            <div className="lg:col-span-2 flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <img alt="AraboAir" className="h-8 w-auto object-contain" src="/logo.png" width={255} height={80} />
                <span className="font-bold text-lg text-[#005ab4]">& Partners</span>
              </div>
              <p className="text-sm text-[#414753] max-w-md">
                {language === 'ar' ? 'قارن أسعار الطيران والفنادق من مئات المواقع، واحجز مباشرة لدى شركائنا مثل Aviasales وKlook.' : 'Compare flight and hotel prices across hundreds of sites and book directly with partners like Aviasales and Klook.'}
              </p>
            </div>
          </div>
          <nav className="mb-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-bold" aria-label={language === 'ar' ? 'أدلة الفنادق' : 'Hotel guides'}>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/makkah/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق مكة القريبة من الحرم' : 'Hotels in Makkah (near the Haram)'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/madinah/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق المدينة المنورة' : 'Hotels in Madinah'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/jeddah/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق جدة' : 'Hotels in Jeddah'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/riyadh/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق الرياض' : 'Hotels in Riyadh'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/dammam/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق الدمام' : 'Hotels in Dammam'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/dubai/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق دبي' : 'Hotels in Dubai'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/casablanca/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق الدار البيضاء' : 'Hotels in Casablanca'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/khobar/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق الخبر' : 'Hotels in Al Khobar'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/alula/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق العلا' : 'Hotels in AlUla'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/abha/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق أبها' : 'Hotels in Abha'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/yanbu/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق ينبع' : 'Hotels in Yanbu'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/cairo/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق القاهرة' : 'Hotels in Cairo'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/istanbul/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق إسطنبول' : 'Hotels in Istanbul'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/baku/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق باكو' : 'Hotels in Baku'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/marrakech/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'فنادق مراكش' : 'Hotels in Marrakech'}</a>
            <a href={(language === 'en' ? '/en' : '') + '/hotels/'} className="text-[#005ab4] hover:underline">{language === 'ar' ? 'كل أدلة الفنادق' : 'All hotel guides'}</a>
          </nav>
          <div className="pt-6 border-t border-[#e2e8f8] flex flex-col md:flex-row items-center justify-between gap-4 text-[#414753] text-xs">
            <p>© AraboAir Travel Intelligence.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
