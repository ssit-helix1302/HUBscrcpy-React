import { useEffect, useState } from 'react';
import { Launcher } from './components/Launcher';
import { getDesktopBridge } from './utils/desktopBridge';

export default function App() {
  const [isDark, setIsDark] = useState(true);

  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge) return;
    void bridge.getState().then((state) => {
      setIsDark(state.config.appearance_mode !== 'Light');
    });
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const handleToggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      const bridge = getDesktopBridge();
      if (bridge) {
        void bridge.saveConfig({ appearance_mode: next ? 'Dark' : 'Light' });
      }
      return next;
    });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9] flex flex-col">
      <main className="flex-1 w-full px-4 sm:px-6 py-4">
        <Launcher isDark={isDark} onToggleTheme={handleToggleTheme} />
      </main>
    </div>
  );
}
