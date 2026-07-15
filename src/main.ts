import './style.css';
import { boot } from './ui/app';
import { setupPWA } from './pwa/registerSW';

boot();
setupPWA();
