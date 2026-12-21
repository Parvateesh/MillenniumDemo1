'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { currentSeason } from '@/lib/season';

const subscribe = () => () => {};

export default function GiftHeroChip() {
  // Server render shows the normal chip; the browser swaps in the holiday wording in season.
  const holiday = useSyncExternalStore(subscribe, () => currentSeason() === 'christmas', () => false);
  return (
    <Link className={`gift-hero-chip${holiday ? ' gift-hero-chip--holiday' : ''}`} href="/gift-cards">
      {holiday
        ? <>🎄 Last-minute gift? Instant eGift cards <span>→</span></>
        : <>🎁 New: Gift cards &amp; eGift cards are here <span>→</span></>}
    </Link>
  );
}
