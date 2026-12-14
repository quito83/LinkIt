import type { Metadata } from 'next';
import { FriendsView } from '@/components/friends/FriendsView';
import { detectInitialServerLanguage } from '@/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await detectInitialServerLanguage();
  const isEs = lang === 'es';
  return {
    title: isEs ? 'Amigos' : 'Friends',
    description: isEs
      ? 'Administrá tu círculo de amigos en LinkIt, aceptá solicitudes, mantené rachas diarias y pasá eslabones rápido.'
      : 'Manage your LinkIt circle, accept friend requests, keep daily streaks alive, and pass glowing links fast.',
  };
}

export default function FriendsPage() {
  return <FriendsView />;
}
