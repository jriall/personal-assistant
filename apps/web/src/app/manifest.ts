import type { MetadataRoute } from 'next';
import icon192 from '@/app-icons/icon-192.png';
import icon512 from '@/app-icons/icon-512.png';
import { NEW_TASK_ADDRESS } from '@/lib/new-task-address';

/** What a browser needs to install the web app in a window of its own. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    // Identifies the installed app, so changing it would make it another app.
    id: '/',
    name: 'Personal Assistant',
    short_name: 'Assistant',
    start_url: '/',
    display: 'standalone',
    // The same as --background and --top-bar in globals.css.
    background_color: '#1c1b1a',
    theme_color: '#100f0e',
    icons: [icon192, icon512].map(({ src, width, height }) => ({
      src,
      sizes: `${width}x${height}`,
      type: 'image/png',
    })),
    // In the menu of the app's icon on the taskbar.
    shortcuts: [
      { name: 'New task', url: NEW_TASK_ADDRESS },
      { name: 'Search', url: '/search' },
    ],
  };
}
