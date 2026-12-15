import { SearchHero } from '@/components/home/SearchHero';
import { DateTimeWidgets } from '@/components/home/DateTimeWidgets';
import { QuickBookmarks } from '@/components/home/QuickBookmarks';
import { QuickScratchpad } from '@/components/home/QuickScratchpad';

export default function HomePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-5">
      {/* Bangla Date (West Bengal Panjika) at Top */}
      <DateTimeWidgets />

      {/* Multi-Engine Search Box */}
      <SearchHero />

      {/* Speed Dial Bookmarks */}
      <QuickBookmarks />

      {/* Quick Scratchpad */}
      <QuickScratchpad />
    </div>
  );
}
