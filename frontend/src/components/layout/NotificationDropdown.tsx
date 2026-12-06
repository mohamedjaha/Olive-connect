import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, Leaf, MapPin, Truck, Factory, ClipboardList, CalendarPlus, Activity } from 'lucide-react';
import { useNotifications, useMarquerNotificationLue } from '@/features/notifications/hooks';
import { libelleNotification, routeNotification } from '@/domain/notifications';
import type { TypeNotification } from '@/types/notification';
import type { Role } from '@/auth/roles';

const ICONE_TYPE: Record<TypeNotification, typeof Bell> = {
  COLLECTE_PLANIFIEE: Leaf,
  DEMANDE_CREEE: ClipboardList,
  ALERTE_CREEE: MapPin,
  TOURNEE_CREEE: CalendarPlus,
  AVANCEMENT_RECOLTE: Activity,
  TOURNEE_AFFECTEE: Truck,
  RECEPTION_CONFIRMEE: Factory,
  RECEPTION_A_TRAITER: Factory,
};

function formaterDate(valeur: string): string {
  const date = new Date(valeur);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('fr-FR');
}

/**
 * Cloche de notifications (M5 Fedi #1-3).
 *
 * - compteur des non lues sur l'icône ;
 * - liste déroulante des non lues, rafraîchie toutes les 30 s ;
 * - un clic marque la notification comme lue et ouvre l'écran concerné.
 */
export function NotificationDropdown({ role }: { role?: Role }) {
  const [ouvert, setOuvert] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);

  const { data: notifications = [] } = useNotifications();
  const marquerLue = useMarquerNotificationLue();

  const nonLues = notifications.filter((notification) => !notification.lu);
  const compteur = nonLues.length;

  useEffect(() => {
    if (!ouvert) return;

    const surClic = (evenement: MouseEvent) => {
      const cible = evenement.target as Node;
      if (zone.current?.contains(cible) || bouton.current?.contains(cible)) return;
      setOuvert(false);
    };
    const surEchap = (evenement: KeyboardEvent) => {
      if (evenement.key === 'Escape') setOuvert(false);
    };

    document.addEventListener('mousedown', surClic);
    document.addEventListener('keydown', surEchap);
    return () => {
      document.removeEventListener('mousedown', surClic);
      document.removeEventListener('keydown', surEchap);
    };
  }, [ouvert]);

  const traiter = (id: string) => {
    marquerLue.mutate(id);
    setOuvert(false);
  };

  return (
    <div className="relative">
      <button
        ref={bouton}
        type="button"
        className="btn btn--ghost relative"
        style={{ paddingInline: '0.5rem' }}
        aria-label={
          compteur > 0 ? `Notifications, ${compteur} non lue${compteur > 1 ? 's' : ''}` : 'Notifications'
        }
        aria-expanded={ouvert}
        aria-haspopup="dialog"
        onClick={() => setOuvert((etat) => !etat)}
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {compteur > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full flex items-center justify-center text-[10px] font-medium"
            style={{ background: 'var(--color-error)', color: 'white' }}
            aria-hidden="true"
          >
            {compteur > 9 ? '9+' : compteur}
          </span>
        )}
      </button>

      {ouvert && (
        <div
          ref={zone}
          className="absolute right-0 top-full mt-2 w-80 entry z-[100] animate-slide-down shadow-lg border border-solid"
          style={{ borderColor: 'var(--color-rule)', background: 'var(--color-paper-2)' }}
          role="dialog"
          aria-label="Notifications non lues"
        >
          <div
            className="flex items-center justify-between p-4 border-b border-solid"
            style={{ borderColor: 'var(--color-rule)' }}
          >
            <h3 className="font-medium" style={{ color: 'var(--color-ink)' }}>
              Notifications
            </h3>
            <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
              {compteur === 0 ? 'À jour' : `${compteur} non lue${compteur > 1 ? 's' : ''}`}
            </span>
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {nonLues.length === 0 ? (
              <div className="p-8 text-center">
                <Bell
                  className="w-12 h-12 mx-auto mb-3"
                  style={{ color: 'var(--color-muted)', opacity: 0.5 }}
                  aria-hidden="true"
                />
                <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                  Aucune notification non lue
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-solid" style={{ borderColor: 'var(--color-rule)' }}>
                {nonLues.map((notification) => {
                  const Icone = ICONE_TYPE[notification.type] ?? Bell;
                  return (
                    <li key={notification.id}>
                      <Link
                        to={routeNotification(notification.type, notification.objetId, role)}
                        onClick={() => traiter(notification.id)}
                        className="flex items-start gap-3 p-4 transition-colors hover:bg-[var(--color-paper-3)]"
                        style={{ background: 'var(--color-accent-soft)' }}
                      >
                        <span
                          className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ background: 'var(--color-paper-2)', color: 'var(--color-accent)' }}
                          aria-hidden="true"
                        >
                          <Icone className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span
                            className="block text-sm font-medium"
                            style={{ color: 'var(--color-ink)' }}
                          >
                            {libelleNotification(notification.type)}
                          </span>
                          <span className="block text-xs mt-1" style={{ color: 'var(--color-muted)' }}>
                            {notification.message}
                          </span>
                          <span
                            className="block text-[10px] mt-1"
                            style={{ color: 'var(--color-muted)' }}
                          >
                            {formaterDate(notification.dateCreation)}
                          </span>
                        </span>
                        <Check
                          className="w-4 h-4 flex-shrink-0"
                          style={{ color: 'var(--color-muted)' }}
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
