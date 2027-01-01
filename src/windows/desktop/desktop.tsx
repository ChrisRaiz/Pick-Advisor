import '../../styles/app.css';
import { createRoot } from 'react-dom/client';
import { startWatching } from '../../lib/animate';
import { AppWindow } from '../../lib/app-window';
import { kWindowNames } from '../../lib/consts';
import { startLook } from '../../lib/look';
import { DesktopApp } from './desktop-app';

new AppWindow(kWindowNames.desktop);
startLook();
startWatching();
createRoot(document.getElementById('app')).render(<DesktopApp />);
