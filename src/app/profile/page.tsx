import type { Metadata } from 'next';
import { ProfileView } from '@/components/profile/ProfileView';
import { detectInitialServerLanguage } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await detectInitialServerLanguage();
  const isEs = lang === 'es';
  return {
    title: isEs ? 'Perfil' : 'Profile',
    description: isEs
      ? 'Personalizá tu perfil en LinkIt, equipá diseños de eslabón y colores del mapa, cambiá de idioma y revisá las reglas.'
      : 'Customize your LinkIt traveler profile, equip link skins and map thread colors, switch ES/EN language, and view game rules.',
  };
}

export default function ProfilePage() {
  return <ProfileView />;
}
