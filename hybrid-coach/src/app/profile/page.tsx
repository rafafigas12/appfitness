import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import ProfileEditor, {
  type ProfileData,
} from '@/components/profile/ProfileEditor';
import AccountSecuritySection from '@/components/profile/AccountSecuritySection';

export const instant = false;

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'id, role, full_name, avatar_url, birth_date, nationality, gender, height_cm, weight_kg, instagram_handle, bio'
    )
    .eq('id', user.id)
    .single();

  const initialProfile: ProfileData = {
    id: user.id,
    email: user.email || '',
    role: profile?.role || 'athlete',
    full_name: profile?.full_name || '',
    avatar_url: profile?.avatar_url ?? null,
    birth_date: profile?.birth_date ?? null,
    nationality: profile?.nationality ?? null,
    gender: profile?.gender ?? null,
    height_cm: profile?.height_cm ?? null,
    weight_kg: profile?.weight_kg ?? null,
    instagram_handle: profile?.instagram_handle ?? null,
    bio: profile?.bio ?? null,
  };

  return (
    <main className="min-h-dvh bg-zinc-950 px-4 py-8 text-zinc-100 safe-top safe-bottom">
      <ProfileEditor initialProfile={initialProfile} />
      <AccountSecuritySection currentEmail={initialProfile.email} />
    </main>
  );
}
