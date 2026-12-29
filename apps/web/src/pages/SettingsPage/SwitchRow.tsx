import type { ReactElement } from 'react';
import { Switch } from '@skyhood/ui';
import { Icon, type IconName } from '../../components/Icon/Icon';

/** The picture at the start of a line, on a soft circle. */
export function RowIcon({ name }: { name: IconName }): ReactElement {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft">
      <Icon name={name} size={20} />
    </span>
  );
}

interface SwitchRowProps {
  icon?: IconName;
  title: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (isOn: boolean) => void;
}

/** The whole line turns the switch on and off. */
export function SwitchLine({
  icon,
  title,
  hint,
  checked,
  disabled,
  onChange
}: SwitchRowProps): ReactElement {
  return (
    <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
      {icon && <RowIcon name={icon} />}
      <span className="grid min-w-0 flex-1">
        <span className="font-medium wrap-anywhere">{title}</span>
        {hint && <span className="text-sm text-text-secondary">{hint}</span>}
      </span>
      <Switch
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
      />
    </label>
  );
}

/** A line of a list with a switch, for a list with `divide-y`. */
export function SwitchRow(props: SwitchRowProps): ReactElement {
  return (
    <li>
      <SwitchLine {...props} />
    </li>
  );
}
