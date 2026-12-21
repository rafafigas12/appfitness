export const NATIONALITY_FLAGS: Record<string, string> = {
  PT: '🇵🇹',
  ES: '🇪🇸',
  BR: '🇧🇷',
  FR: '🇫🇷',
  GB: '🇬🇧',
  US: '🇺🇸',
  DE: '🇩🇪',
  IT: '🇮🇹',
  CH: '🇨🇭',
  AO: '🇦🇴',
  CV: '🇨🇻',
  MZ: '🇲🇿',
  OTHER: '🌍',
};

export function getNationalityFlag(code?: string | null): string {
  if (!code) return '';
  return NATIONALITY_FLAGS[code.toUpperCase()] ?? '';
}

export function calcAgeFromBirthDate(birthDate?: string | null): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age >= 0 && age < 120 ? age : null;
}

export function getInitials(name?: string | null): string {
  if (!name?.trim()) return 'AT';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
