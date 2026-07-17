import './style.css';
import { boot } from './ui/app';
import { setupPWA } from './pwa/registerSW';
import { setupInstall } from './pwa/install';

boot();
setupPWA();
setupInstall();
