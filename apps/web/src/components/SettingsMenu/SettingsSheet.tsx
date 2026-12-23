import type { ReactElement } from 'react';
import { Dialog } from '@skyhood/ui';
import { useT } from '../../i18n';
import SettingsPanel from './SettingsPanel';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
}

/** Settings on phones. */
export default function SettingsSheet({ open, onClose }: SettingsSheetProps): ReactElement {
  const t = useT();
  return (
    <Dialog open={open} onClose={onClose} title={t.settings.title} closeLabel={t.common.done}>
      <SettingsPanel />
    </Dialog>
  );
}
