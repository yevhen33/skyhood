import type { ReactElement } from 'react';
import { Icon, type IconName } from '../components/Icon/Icon';
import { useT } from '../i18n';

const STEP_ICONS: readonly IconName[] = ['share', 'add', 'check'];

/** How to put the app on the home screen of an iPhone or iPad: Safari has no button for it. */
export function InstallSteps(): ReactElement {
  const t = useT();
  return (
    <ol className="grid gap-4">
      {t.install.steps.map((step, index) => (
        <li key={step} className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-medium text-accent">
            {index + 1}
          </span>
          <span className="min-w-0 flex-1">{step}</span>
          <Icon name={STEP_ICONS[index] ?? 'check'} className="shrink-0 text-accent" />
        </li>
      ))}
    </ol>
  );
}
