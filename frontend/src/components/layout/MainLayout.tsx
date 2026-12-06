import { Outlet, Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, Home, MapPin, TreePine, AlertTriangle, Truck, Factory, ClipboardCheck, Settings, User, ChevronDown, LogOut, Building2 } from 'lucide-react';
import { useState } from 'react';
import { useSession } from '@/auth/SessionContext';
import { libelleRole, normaliserRole } from '@/auth/roles';
import { NotificationDropdown } from './NotificationDropdown';

const navigation = [
  { name: 'Accueil', href: '/', icon: Home, public: true },
  { name: 'Vergers', href: '/vergers', icon: TreePine, roles: ['AGRICULTEUR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { name: 'Récoltes', href: '/recoltes', icon: TreePine, roles: ['AGRICULTEUR', 'RESPONSABLE_COLLECTE'] },
  { name: 'Alertes', href: '/alertes', icon: AlertTriangle, roles: ['AGRICULTEUR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { name: 'Tournées', href: '/tournees', icon: Truck, roles: ['RESPONSABLE_COLLECTE', 'CHEF_EQUIPE', 'AGRICULTEUR', 'ADMIN'] },
  { name: 'Carte', href: '/carte', icon: MapPin, public: true },
  { name: 'Ressources', href: '/ressources', icon: Truck, roles: ['RESPONSABLE_LOGISTIQUE', 'ADMIN'] },
  { name: 'Pressoirs', href: '/pressoirs', icon: Factory, roles: ['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { name: 'Réceptions', href: '/receptions', icon: ClipboardCheck, roles: ['RESPONSABLE_PRESSOIR', 'RESPONSABLE_COLLECTE', 'ADMIN'] },
  { name: 'Intranet', href: '/intranet', icon: Building2, roles: ['ADMIN', 'RESPONSABLE_COLLECTE'] },
  { name: 'Administration', href: '/admin', icon: Settings, roles: ['ADMIN'] },
];

export function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { user, logout, profilComplet } = useSession();

  const userRole = normaliserRole(user?.roles[0]);
  const userName = user?.nom ?? 'Utilisateur';
  const navigationSurDeuxLignes = userRole === 'ADMIN';

  // Aucune section privée avant l'attribution d'un rôle par un administrateur.
  const filteredNav = navigation.filter(
    (item) => item.public || (profilComplet && item.roles && item.roles.includes(userRole)),
  );

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: 'var(--color-paper)' }}>
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-solid" style={{ borderColor: 'var(--color-rule)', background: 'var(--color-paper-2)' }}>
        <div className="container">
          <div className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 ${navigationSurDeuxLignes ? '' : 'lg:grid-cols-[auto_minmax(0,1fr)_auto]'}`}>
            {/* Logo / Brand */}
            <Link to="/" className="col-start-1 row-start-1 flex min-h-16 items-center gap-2" aria-label="OliveConnect - Accueil">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--color-accent)' }}>
                <TreePine className="w-5 h-5" style={{ color: 'var(--color-accent-ink)' }} />
              </div>
              <span className="text-xl font-bold hidden sm:block" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>OliveConnect</span>
            </Link>

            {/* Desktop Navigation */}
            <nav
              className={`col-span-2 row-start-2 hidden min-w-0 flex-wrap items-center gap-1 pb-2 lg:flex ${navigationSurDeuxLignes ? '' : 'lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:py-2'}`}
              aria-label="Navigation principale"
            >
              {filteredNav.map(item => (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                      isActive
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)]'
                        : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                    }`
                  }
                >
                  <span className="flex items-center gap-1.5">
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </span>
                </NavLink>
              ))}
            </nav>

            {/* Right side: notifications, user menu, mobile menu button */}
            <div className={`col-start-2 row-start-1 flex min-h-16 min-w-0 items-center justify-self-end gap-2 sm:gap-3 ${navigationSurDeuxLignes ? '' : 'lg:col-start-3'}`}>
              <NotificationDropdown role={userRole} />
              {/* User menu */}
              <div className="relative min-w-0">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="btn btn--ghost flex max-w-full items-center gap-2"
                  style={{ paddingInline: '0.5rem' }}
                  aria-label={`Menu de ${userName}`}
                  title={userName}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                >
                  <div className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center" style={{ background: 'var(--color-green-soft)', color: 'var(--color-green)' }} aria-hidden="true">
                    <User className="w-5 h-5" />
                  </div>
                  <span className="min-w-0 max-w-[min(32vw,14rem)] truncate text-sm font-medium" style={{ color: 'var(--color-ink)' }}>{userName}</span>
                  <ChevronDown className="w-4 h-4 hidden sm:block shrink-0" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] entry z-20">
                      <div className="px-4 py-2 border-b border-solid">
                        <p className="text-sm font-medium break-words" style={{ color: 'var(--color-ink)' }}>{userName}</p>
                        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>{libelleRole(userRole)}</p>
                      </div>
                      <Link
                        to="/profil"
                        className="block px-4 py-2 text-sm hover:bg-[var(--color-paper-3)] transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                        style={{ color: 'var(--color-ink)' }}
                      >
                        Mon profil
                      </Link>
                      <Link
                        to="/aide"
                        className="block px-4 py-2 text-sm hover:bg-[var(--color-paper-3)] transition-colors"
                        onClick={() => setUserMenuOpen(false)}
                        style={{ color: 'var(--color-ink)' }}
                      >
                        Aide
                      </Link>
                      <hr className="my-1 border-solid" style={{ borderColor: 'var(--color-rule)' }} />
                      <button
                        className="w-full text-left px-4 py-2 text-sm hover:bg-[var(--color-paper-3)] transition-colors flex items-center gap-2"
                        onClick={handleLogout}
                        style={{ color: 'var(--color-error)' }}
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        Déconnexion
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Mobile menu button */}
              <button
                className="btn btn--ghost shrink-0 lg:hidden"
                style={{ paddingInline: '0.5rem' }}
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-menu"
                aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
              >
                {mobileMenuOpen ? <X className="w-6 h-6" aria-hidden="true" /> : <Menu className="w-6 h-6" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Mobile Navigation */}
          {mobileMenuOpen && (
            <div id="mobile-menu" className="lg:hidden py-4 border-t border-solid animate-slide-down" style={{ borderColor: 'var(--color-rule)' }}>
              <nav className="flex flex-col gap-1" aria-label="Navigation mobile">
                {filteredNav.map(item => (
                  <NavLink
                    key={item.name}
                    to={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `px-3 py-2.5 rounded-lg text-base font-medium transition-colors ${
                        isActive
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)]'
                          : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2">
                      <item.icon className="w-5 h-5" />
                      {item.name}
                    </span>
                  </NavLink>
                ))}
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full py-6">
        <div className="container">
          <Outlet />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-solid py-4" style={{ borderColor: 'var(--color-rule)', background: 'var(--color-paper-2)' }}>
        <div className="container text-center text-sm" style={{ color: 'var(--color-muted)' }}>
          OliveConnect : Coopérative oléicole de Sfax
        </div>
      </footer>
    </div>
  );
}
