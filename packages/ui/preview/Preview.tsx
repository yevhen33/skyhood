import { useState, type ReactElement } from 'react';
import {
  Avatar,
  AVATAR_CHARACTERS,
  AVATAR_COLORS,
  Button,
  Card,
  Checkbox,
  Dialog,
  IconButton,
  Popover,
  RadioPills,
  SegmentedControl,
  Select,
  Switch,
  TextArea,
  TextField
} from '../src/index.ts';

const THEMES = ['light', 'dark'] as const;

interface ThemePanelProps {
  theme: (typeof THEMES)[number];
}

function ThemePanel({ theme }: ThemePanelProps): ReactElement {
  const [isOpen, setIsOpen] = useState(false);
  const [unit, setUnit] = useState<'ms' | 'kmh' | 'mph'>('kmh');
  return (
    <section
      data-theme={theme}
      aria-label={theme}
      className="grid content-start gap-8 bg-bg p-4 font-sans text-text md:p-12">
      <h1 className="text-2xl">Skyhood UI, {theme}</h1>
      <div className="grid gap-3">
        <div className="flex flex-wrap gap-3">
          {AVATAR_CHARACTERS.map((character, index) => (
            <Avatar
              key={character}
              size="lg"
              name={character}
              value={`${character}-${AVATAR_COLORS[index] ?? 'blue'}`}
            />
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Avatar value={null} name="Anna Kovalenko" size="lg" />
          <Avatar value={null} name="Олег" />
          <Avatar value="unknown-pink" name="@sky_fan" />
          {AVATAR_COLORS.map(color => (
            <Avatar key={color} value={`smile-${color}`} name={color} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        <Button>Send</Button>
        <Button variant="secondary">Back</Button>
        <Button variant="text">Done</Button>
      </div>
      <div className="flex flex-wrap gap-4">
        <Button disabled>Send</Button>
        <Button variant="secondary" disabled>
          Back
        </Button>
        <Button variant="text" disabled>
          Done
        </Button>
      </div>
      <div className="flex gap-2">
        <IconButton label="Add">+</IconButton>
        <IconButton label="Add" aria-disabled>
          +
        </IconButton>
      </div>
      <SegmentedControl
        legend="Wind speed"
        value={unit}
        onChange={setUnit}
        options={[
          { value: 'ms', label: 'm/s' },
          { value: 'kmh', label: 'km/h' },
          { value: 'mph', label: 'mph' }
        ]}
      />
      <Card title="Air" note="European index">
        <p>Any content fits here.</p>
      </Card>
      <RadioPills
        label="Rating"
        options={[
          { value: 'good', label: 'Good' },
          { value: 'bad', label: 'Bad' }
        ]}
        inputProps={{ name: `rating-${theme}` }}
      />
      <Checkbox label="I agree" />
      <div className="flex gap-4">
        <Switch aria-label="Off" />
        <Switch aria-label="On" defaultChecked />
        <Switch aria-label="Disabled" disabled />
      </div>
      <Checkbox label="I agree" error="You need to agree" />
      <TextField label="Name" required />
      <TextField label="Email" type="email" defaultValue="anna@" error="Enter a valid email" />
      <TextField label="City" defaultValue="Lviv" disabled />
      <Select label="Where" defaultValue="lviv">
        <option value="kyiv">Kyiv</option>
        <option value="lviv">Lviv</option>
      </Select>
      <TextArea label="Message" hint="Optional, at least 10 characters." />
      <div className="flex flex-wrap gap-4">
        <Popover trigger="°C · EN" label="Settings">
          <div className="grid gap-4">
            <p>Any content fits here.</p>
            <Button variant="secondary">An action</Button>
          </div>
        </Popover>
        <Button variant="secondary" onClick={() => setIsOpen(true)}>
          Open dialog
        </Button>
      </div>
      <Dialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title="Wednesday, 23 December"
        closeLabel="Done">
        <p className="text-text-secondary">Showers in the morning, dry by the evening.</p>
      </Dialog>
    </section>
  );
}

export function Preview(): ReactElement {
  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      {THEMES.map(theme => (
        <ThemePanel key={theme} theme={theme} />
      ))}
    </main>
  );
}
