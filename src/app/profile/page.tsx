import type { Metadata } from 'next';
import { ProfileView } from '@/components/profile/ProfileView';

export const metadata: Metadata = {
  title: 'Profile',
  description:
    'Customize your LinkIt traveler profile, equip link skins and map thread colors, switch ES/EN language, and view game rules.',
};

export default function ProfilePage() {
  return <ProfileView />;
}
