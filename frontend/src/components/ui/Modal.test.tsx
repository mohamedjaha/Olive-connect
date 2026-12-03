import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Modal } from './Modal';

/**
 * Régression : la modale doit pouvoir défiler quand son contenu dépasse la
 * hauteur de l'écran (formulaires sur mobile). Le défilement interne est porté
 * par la classe `modal-panel` (index.css), qui doit l'emporter sur le
 * `overflow: hidden` de `.entry`.
 */
describe('Modal', () => {
  it('ne rend rien quand elle est fermée', () => {
    render(
      <Modal isOpen={false} onClose={vi.fn()} title="Nouveau verger">
        <p>contenu</p>
      </Modal>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('contenu')).not.toBeInTheDocument();
  });

  it('affiche le titre, la description et le bouton de fermeture', () => {
    render(
      <Modal isOpen onClose={vi.fn()} title="Nouveau verger" description="Renseignez la parcelle">
        <p>contenu</p>
      </Modal>,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('heading', { name: 'Nouveau verger' })).toBeInTheDocument();
    expect(screen.getByText('Renseignez la parcelle')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Fermer' })).toBeInTheDocument();
  });

  it('fait défiler son contenu au lieu de le couper', () => {
    render(
      <Modal isOpen onClose={vi.fn()} title="Nouveau verger">
        <p>contenu</p>
      </Modal>,
    );

    const panneau = screen.getByRole('dialog').firstElementChild as HTMLElement;
    expect(panneau).toHaveClass('modal-panel');
  });

  it('verrouille le défilement de la page, puis le rend au démontage', () => {
    const { unmount } = render(
      <Modal isOpen onClose={vi.fn()} title="Nouveau verger">
        <p>contenu</p>
      </Modal>,
    );

    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    unmount();

    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('garde le verrou tant qu’une autre modale est encore ouverte', () => {
    const premiere = render(
      <Modal isOpen onClose={vi.fn()} title="Nouveau verger">
        <p>première</p>
      </Modal>,
    );
    const seconde = render(
      <Modal isOpen onClose={vi.fn()} title="Confirmer la suppression">
        <p>seconde</p>
      </Modal>,
    );

    expect(document.documentElement.style.overflow).toBe('hidden');

    premiere.unmount();
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');

    seconde.unmount();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
  });

  it('se ferme sur la touche Échap', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen onClose={onClose} title="Nouveau verger">
        <p>contenu</p>
      </Modal>,
    );

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
