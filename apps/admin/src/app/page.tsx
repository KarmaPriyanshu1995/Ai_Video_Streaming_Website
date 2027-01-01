'use client';

import { useCallback, useEffect, useState } from 'react';
import { PAGES, Shell, type PageId } from '@/components/Shell';
import { SignIn } from '@/components/SignIn';
import { Toast } from '@/components/ui';
import { AdminProvider, type Notice } from '@/lib/admin';
import { signOut } from '@/lib/adminApi';
import { useHashRoute } from '@/lib/hooks';
import { AdsSection } from '@/sections/Ads';
import { HealthSection } from '@/sections/Health';
import { HomeSection } from '@/sections/Home';
import { MoneySection } from '@/sections/Money';
import { OffersSection } from '@/sections/Offers';
import { PeopleSection } from '@/sections/People';
import { SettingsSection } from '@/sections/Settings';
import { VideosSection } from '@/sections/Videos';

// Holds no secret: it only skips a request when nobody has signed in here.
const SIGNED_IN_KEY = 'storyloom_admin_signed_in';
const OLD_TOKEN_KEY = 'storyloom_admin_token';

const SECTIONS: Record<PageId, React.ComponentType<{ tab: string }>> = {
  home: HomeSection,
  videos: VideosSection,
  people: PeopleSection,
  money: MoneySection,
  offers: OffersSection,
  ads: AdsSection,
  settings: SettingsSection,
  health: HealthSection,
};

export default function AdminPage() {
  // null until this browser's session has been checked
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const route = useHashRoute();
  const page = PAGES.find((p) => p.id === route.page)?.id ?? 'home';
  const Section = SECTIONS[page];

  const handleSignedOut = useCallback(() => {
    localStorage.removeItem(SIGNED_IN_KEY);
    setSignedIn(false);
  }, []);
  const clearNotice = useCallback(() => setNotice(null), []);

  useEffect(() => {
    localStorage.removeItem(OLD_TOKEN_KEY); // from before the cookie
    setSignedIn(Boolean(localStorage.getItem(SIGNED_IN_KEY)));
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);

  if (signedIn === null) return <div className="min-h-screen" />;
  if (!signedIn) {
    return (
      <SignIn
        onSignedIn={() => {
          localStorage.setItem(SIGNED_IN_KEY, '1');
          setSignedIn(true);
        }}
      />
    );
  }

  return (
    <AdminProvider onSignedOut={handleSignedOut} notify={setNotice}>
      <Shell
        page={page}
        onSignOut={() => {
          handleSignedOut();
          signOut().catch(() => {});
        }}
      >
        <div key={page} className="page-enter">
          <Section tab={route.tab} />
        </div>
      </Shell>
      <Toast notice={notice} onDone={clearNotice} />
    </AdminProvider>
  );
}
