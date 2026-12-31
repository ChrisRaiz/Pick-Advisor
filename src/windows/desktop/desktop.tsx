import '../../styles/app.css';
import { createRoot } from 'react-dom/client';
import { startWatching } from '../../lib/animate';
import { AppWindow } from '../../lib/app-window';
import { kWindowNames } from '../../lib/consts';
import { DesktopApp } from './desktop-app';

new AppWindow(kWindowNames.desktop);
startWatching();
createRoot(document.getElementById('app')).render(<DesktopApp />);
