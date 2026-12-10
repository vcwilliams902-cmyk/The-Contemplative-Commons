import { BookOpen, Compass, X } from 'lucide-react';
import { INSPECTABLES, type InspectableItem } from '../data/blueprintData';

interface ReadingDrawerProps {
  item: InspectableItem;
  onClose: () => void;
  onSelectItem: (id: string) => void;
}

export function ReadingDrawer({ item, onClose, onSelectItem }: ReadingDrawerProps) {
  const libraryItems = INSPECTABLES.filter((entry) => entry.kind === 'library');
  const archItems = INSPECTABLES.filter((entry) => entry.kind === 'architecture');

  return (
    <div
      role="dialog"
      aria-label={item.title}
      className="fixed left-1/2 bottom-36 -translate-x-1/2 z-30 w-[min(740px,92vw)] max-h-[58vh] flex flex-col rounded-xl bg-[#181613]/95 border border-[#ebe2d4]/15 shadow-2xl text-[#f5efe6] pointer-events-auto"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-[#ebe2d4]/10">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#b7ada0]">
            <span>{item.kicker}</span>
            <span aria-hidden="true">·</span>
            <span>{item.acousticProfile}</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#f5efe6] mt-1 leading-tight">
            {item.title}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close reading sheet"
          className="shrink-0 p-2 rounded-lg text-[#b7ada0] hover:text-[#f5efe6] hover:bg-[#ebe2d4]/10 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#d4af6a]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="editorial-scroll overflow-y-auto px-6 py-4 space-y-5">
        <p className="text-sm leading-relaxed text-[#e3dacf]">{item.summary}</p>

        <div className="pt-1 border-t border-[#ebe2d4]/10">
          <p className="text-xs font-medium text-[#d4af6a] mb-1">Architectural & Material Note</p>
          <p className="text-sm leading-relaxed text-[#c6bcb0]">{item.architecturalNote}</p>
        </div>

        {item.books && item.books.length > 0 && (
          <div className="pt-2 border-t border-[#ebe2d4]/10">
            <div className="flex items-center gap-2 text-xs font-medium text-[#d4af6a] mb-3">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Curated Shelf Selections · The Living Canon</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3.5">
              {item.books.map((book) => (
                <div
                  key={book.title}
                  className="pb-3 border-b border-[#ebe2d4]/8 last:border-b-0"
                >
                  <div className="font-display text-lg font-medium text-[#f5efe6] leading-snug">
                    {book.title}
                  </div>
                  <div className="text-xs text-[#b7ada0] mt-0.5">
                    <span>{book.author}</span>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono-tabular">{book.year}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#c6bcb0] mt-1">{book.note}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer Quick Index to browse other shelves and architectural notes */}
      <div className="px-6 py-3 border-t border-[#ebe2d4]/10 bg-[#12100e]/90 rounded-b-xl flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
          <Compass className="w-3.5 h-3.5 text-[#b7ada0] shrink-0 mr-1" />
          {(item.kind === 'library' ? libraryItems : archItems).map((sibling) => {
            const active = sibling.id === item.id;
            return (
              <button
                key={sibling.id}
                type="button"
                onClick={() => onSelectItem(sibling.id)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#d4af6a]/20 text-[#f5efe6] font-medium'
                    : 'text-[#b7ada0] hover:text-[#f5efe6] hover:bg-[#ebe2d4]/8'
                }`}
              >
                {sibling.title.split(' & ')[0]}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() =>
            onSelectItem(item.kind === 'library' ? archItems[0].id : libraryItems[0].id)
          }
          className="text-xs text-[#d4af6a] hover:text-[#ebd097] transition-colors whitespace-nowrap shrink-0"
        >
          {item.kind === 'library' ? 'View Architecture Notes' : 'Browse Living Library'}
        </button>
      </div>
    </div>
  );
}
