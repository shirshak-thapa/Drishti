import { useCallback, useEffect, useState } from 'react';
import { loadSettings, saveSettings } from '../lib/settings';

export function useSettings() {
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => saveSettings(settings), [settings]);

  const update = useCallback((patch) => {
    setSettings((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) }));
  }, []);

  return [settings, update];
}
