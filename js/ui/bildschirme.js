// Alle Bildschirme: Adresse → Funktion. Jede liefert { titel, knoten, zurueck?, ueber?, rechts? }.
// Neuer Bildschirm: Modul in js/ui/ anlegen, hier und in js/core/navigation.js eintragen.

import { essenScreen } from './essen.js';
import { heuteScreen } from './heute.js';
import { kalenderScreen } from './kalender.js';
import { tagScreen } from './tag.js';
import { trainingScreen } from './training.js';
import { fortschrittScreen } from './fortschritt.js';
import { schlafScreen } from './schlaf.js';
import { trendsScreen } from './trends.js';
import { fotosScreen } from './fotos.js';
import { checkinScreen } from './checkin.js';
import { mehrScreen } from './mehr.js';
import { rezepteScreen } from './rezepte.js';
import { lebensmittelScreen } from './lebensmittel.js';
import { cloudScreen } from './cloud.js';

export const SCREENS = {
  heute: heuteScreen,
  essen: essenScreen,
  kalender: kalenderScreen,
  tag: tagScreen,
  training: trainingScreen,
  schlaf: schlafScreen,
  trends: trendsScreen,
  fortschritt: fortschrittScreen,
  mehr: mehrScreen,
  rezepte: rezepteScreen,
  lebensmittel: lebensmittelScreen,
  cloud: cloudScreen,
  fotos: fotosScreen,
  checkin: checkinScreen,
};
