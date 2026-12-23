import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactElement
} from 'react';
import { useNavigate } from 'react-router';
import { Button, classNames, IconButton } from '@skyhood/ui';
import { lazyModules } from '../../app/routeModules';
import { MIN_SEARCH_LENGTH } from '../../api/openMeteo';
import type { Place } from '../../api/types';
import { usePlaceSearch } from '../../hooks/queries';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useT } from '../../i18n';
import { Icon } from '../Icon/Icon';
import { optionId, type SearchMessage } from './searchOptions';

// Loaded when the browser is idle or the field gets the focus: the first screen doesn't need it.
const SearchPanel = lazy(lazyModules.searchPanel);

const DEBOUNCE_MS = 300;

interface SearchBoxProps {
  /** `popover`: the panel opens under the field. `page`: it's always open below it. */
  variant: 'popover' | 'page';
  focusOnMount?: boolean;
  /** Shows a Cancel button next to the field on phones. */
  onCancel?: () => void;
}

/** City search with favorites and recent cities. */
export function SearchBox({
  variant,
  focusOnMount = false,
  onCancel
}: SearchBoxProps): ReactElement {
  const navigate = useNavigate();
  const t = useT();
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const isPopover = variant === 'popover';
  const isPanelOpen = !isPopover || isOpen;
  const debouncedQuery = useDebouncedValue(query, DEBOUNCE_MS);
  const isTyping = query.trim().length > 0;
  const isQueryLongEnough = isTyping && debouncedQuery.trim().length >= MIN_SEARCH_LENGTH;
  const {
    data: results = [],
    isFetching,
    isError,
    isPlaceholderData,
    fetchStatus
  } = usePlaceSearch(debouncedQuery);
  const visibleResults = isQueryLongEnough ? results : [];
  // Results may still belong to an older query (debounce pending or keepPreviousData).
  const resultsMatchInput = debouncedQuery === query && !isPlaceholderData && !isFetching;
  const showResults = isPanelOpen && visibleResults.length > 0;

  useEffect(() => {
    if (focusOnMount) inputRef.current?.focus();
  }, [focusOnMount]);

  const close = () => {
    setIsOpen(false);
    setActiveIndex(-1);
  };

  useEffect(() => {
    if (!isOpen) return;
    function handlePointerDown(event: PointerEvent): void {
      if (!rootRef.current?.contains(event.target as Node)) close();
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [isOpen]);

  const changeQuery = (value: string) => {
    setQuery(value);
    setActiveIndex(-1);
    setIsOpen(true);
  };

  const finish = () => {
    setQuery('');
    close();
  };

  const selectPlace = (place: Place) => {
    finish();
    navigate(`/search/${place.id}`);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    // No related target means the click landed on plain text, possibly inside the panel.
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close();
  };

  const handleRootKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || !isPopover || !isOpen) return;
    event.preventDefault();
    inputRef.current?.focus();
    close();
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (visibleResults.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(index => (index + 1) % visibleResults.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(index => (index <= 0 ? visibleResults.length - 1 : index - 1));
    } else if (event.key === 'Enter') {
      // An explicitly highlighted option is always what the user saw; the implicit
      // "first result" shortcut is only safe once results match the typed text.
      const place =
        visibleResults[activeIndex] ?? (resultsMatchInput ? visibleResults[0] : undefined);
      if (place) {
        event.preventDefault();
        selectPlace(place);
      }
    }
  };

  let message: SearchMessage | undefined;
  if (isQueryLongEnough && visibleResults.length === 0) {
    if (fetchStatus === 'paused') message = t.search.offline;
    else if (isError) message = t.search.unavailable;
    else if (isFetching) message = { text: t.search.searching };
    else
      message = { title: t.search.noResultsTitle, text: t.search.noResults(debouncedQuery.trim()) };
  }

  return (
    // Escape is handled for the whole search, wherever focus is inside it.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={rootRef}
      className="relative font-sans text-text"
      onBlur={handleBlur}
      onKeyDown={handleRootKeyDown}>
      <div className="flex items-center gap-2">
        <div
          className={classNames(
            'flex min-w-0 flex-1 items-center gap-2 rounded-full border border-border-strong bg-card pl-4 transition-colors hover:border-text has-[input:focus]:border-primary has-[input:focus]:outline-1 has-[input:focus]:outline-primary',
            isPopover ? 'h-11 w-40 lg:w-70' : 'h-13'
          )}>
          <label htmlFor={`${listboxId}-input`} className="sr-only">
            {t.search.inputLabel}
          </label>
          <Icon name="search" size={20} className="shrink-0 text-text-secondary" />
          <input
            ref={inputRef}
            id={`${listboxId}-input`}
            type="text"
            role="combobox"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            placeholder={t.search.placeholder}
            aria-autocomplete="list"
            aria-expanded={showResults}
            aria-controls={showResults ? listboxId : undefined}
            aria-activedescendant={
              showResults && activeIndex >= 0 ? optionId(listboxId, activeIndex) : undefined
            }
            value={query}
            onChange={event => changeQuery(event.target.value)}
            onFocus={() => setIsOpen(true)}
            onClick={() => setIsOpen(true)}
            onKeyDown={handleInputKeyDown}
            // The whole field shows the focus ring.
            className={classNames(
              'h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-text outline-none placeholder:text-text-muted',
              isPopover ? 'text-sm' : 'text-base'
            )}
          />
          {isTyping && (
            <IconButton
              label={t.search.clear}
              onClick={() => {
                changeQuery('');
                inputRef.current?.focus();
              }}>
              <Icon name="close" size={20} />
            </IconButton>
          )}
        </div>
        {onCancel && (
          <Button variant="text" className="-mr-3 md:hidden" onClick={onCancel}>
            {t.search.cancel}
          </Button>
        )}
      </div>

      {isPanelOpen && (
        <div
          className={
            isPopover
              ? 'absolute top-full right-0 z-20 mt-2 max-h-[calc(100dvh-6rem)] w-110 overflow-y-auto rounded-lg border border-border bg-card px-6 py-4 shadow-popover transition motion-reduce:transition-none starting:-translate-y-1 starting:opacity-0'
              : 'pt-4'
          }>
          <Suspense fallback={null}>
            <SearchPanel
              listboxId={listboxId}
              isTyping={isTyping}
              results={visibleResults}
              activeIndex={activeIndex}
              message={message}
              onActivate={setActiveIndex}
              onSelect={selectPlace}
              onFinish={finish}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
