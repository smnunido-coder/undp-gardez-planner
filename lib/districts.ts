/** Approximate district centres in the South-East, used to place site pins. */
export const DISTRICT_POINTS: Record<string, [number, number]> = {
  "Ghazni|Andar": [33.31, 68.4],
  "Ghazni|Ghazni City": [33.55, 68.42],
  "Ghazni|Khogyani": [33.16, 68.36],
  "Ghazni|Markaz": [33.54, 68.43],
  "Ghazni|Nawa": [32.32, 67.89],
  "Ghazni|Qarabagh": [33.2, 68.1],
  "Ghazni|Shahid Wali Mohammad": [33.48, 68.3],
  "Khost|Alishir Tarizai": [33.22, 69.7],
  "Khost|Bak": [33.5, 69.86],
  "Khost|Gurboz": [33.26, 69.86],
  "Khost|Mandozai (Ismail Khel)": [33.4, 69.8],
  "Khost|Matun": [33.34, 69.92],
  "Khost|Musakhil": [33.55, 70.05],
  "Khost|Nadirshah Koot": [33.36, 70.0],
  "Khost|Qalander": [33.29, 69.88],
  "Khost|Sabari": [33.46, 69.96],
  "Khost|Tani": [33.24, 69.76],
  "Khost|Tere Zayi": [33.31, 70.1],
  "Khost|Zazi Maidan": [33.43, 70.16],
  "Logar|Pul-e-Alam": [34.0, 69.02],
  "Paktika|Barmal": [32.72, 69.36],
  "Paktika|Jani Khel": [32.8, 68.42],
  "Paktika|Khairkot (Zarghon Shahar)": [32.82, 68.62],
  "Paktika|Mata Khan": [32.81, 68.9],
  "Paktika|Sar Hawza": [33.05, 69.01],
  "Paktika|Sarobi": [32.76, 69.05],
  "Paktika|Sharana": [33.13, 68.78],
  "Paktika|Urgun": [32.9, 69.16],
  "Paktika|Yahya Khail": [32.95, 68.66],
  "Paktika|Yousuf Khail": [32.84, 68.55],
  "Paktika|Ziruk": [32.55, 68.45],
  "Paktya|Ahmad Abad": [33.72, 69.26],
  "Paktya|Dand e Patan": [33.82, 69.86],
  "Paktya|Gardez": [33.6, 69.23],
  "Paktya|Samkanai": [33.66, 69.55],
  "Paktya|Zurmat": [33.45, 69.02],
};

const PROVINCE_POINTS: Record<string, [number, number]> = {
  Ghazni: [33.55, 68.42],
  Khost: [33.34, 69.92],
  Logar: [34.0, 69.02],
  Paktika: [32.9, 68.8],
  Paktya: [33.6, 69.23],
};

export function sitePoint(province: string, district: string, index: number): { lat: number; lng: number } {
  const base = DISTRICT_POINTS[`${province}|${district}`] ?? PROVINCE_POINTS[province] ?? [33.6, 69.23];
  const radius = 0.012 * (1 + (index % 5));
  const angle = index * 2.399;
  return {
    lat: Math.round((base[0] + Math.sin(angle) * radius) * 10000) / 10000,
    lng: Math.round((base[1] + Math.cos(angle) * radius) * 10000) / 10000,
  };
}
