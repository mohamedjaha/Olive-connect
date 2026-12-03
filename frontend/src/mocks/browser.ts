import { setupWorker } from 'msw/browser';
import { vergersHandlers } from './vergers';
import { recoltesHandlers } from './recoltes';
import { alertesHandlers } from './alertes';
import { tourneesHandlers } from './tournees';
import { ressourcesHandlers } from './ressources';
import { pressoirsHandlers } from './pressoirs';
import { receptionsHandlers } from './receptions';
import { carteHandlers } from './carte';
import { notificationsHandlers } from './notifications';
import { utilisateursHandlers } from './utilisateurs';

export const worker = setupWorker(
  ...utilisateursHandlers,
  ...vergersHandlers,
  ...recoltesHandlers,
  ...alertesHandlers,
  ...tourneesHandlers,
  ...ressourcesHandlers,
  ...pressoirsHandlers,
  ...receptionsHandlers,
  ...carteHandlers,
  ...notificationsHandlers,
);
