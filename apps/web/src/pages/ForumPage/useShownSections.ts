import { useSections } from '../../hooks/useForum';
import { useLanguage } from '../../i18n';
import { sectionName } from '../../lib/forumSchema';

interface ShownSection {
  slug: string;
  name: string;
  threads: number;
}

/** The open sections, and a closed one while its list is on the screen. */
export function useShownSections(current: string | null): ShownSection[] {
  const language = useLanguage();
  const { data: sections = [] } = useSections();
  return sections
    .filter(({ slug, closed }) => !closed || slug === current)
    .map(section => ({
      slug: section.slug,
      name: sectionName(section, language),
      threads: section.threads
    }));
}
