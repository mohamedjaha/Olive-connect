import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoleAccess } from '@/auth/SessionContext';
import { VergerList } from '@/features/vergers/VergerList';
import { VergerForm } from '@/features/vergers/VergerForm';
import { Modal } from '@/components/ui/Modal';
import { useCreateVerger, useUpdateVerger } from '@/features/vergers/hooks';
import type { Verger } from '@/types/verger';

export function VergersListPage() {
  const navigate = useNavigate();
  const peutCreer = useRoleAccess(['AGRICULTEUR']);
  const [modalOpen, setModalOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedVerger, setSelectedVerger] = useState<Verger | null>(null);

  const createMutation = useCreateVerger();
  const updateMutation = useUpdateVerger();

  const handleCreate = () => {
    setEditMode(false);
    setSelectedVerger(null);
    setModalOpen(true);
  };

  const handleEdit = (v: Verger) => {
    setEditMode(true);
    setSelectedVerger(v);
    setModalOpen(true);
  };

  const handleView = (v: Verger) => {
    navigate(`/vergers/${v.id}`);
  };

  const onSubmit = async (data: any) => {
    if (editMode && selectedVerger) {
      await updateMutation.mutateAsync({ id: selectedVerger.id, data });
    } else {
      await createMutation.mutateAsync(data);
    }
    setModalOpen(false);
  };

  const isLoading = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>
          Gestion des vergers
        </h1>
      </div>

      <VergerList onCreate={peutCreer ? handleCreate : undefined} onEdit={handleEdit} onView={handleView} />

      {/* Modal Création/Édition */}
      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setSelectedVerger(null); }}
        title={editMode ? 'Modifier le verger' : 'Nouveau verger'}
        size="lg"
      >
        <VergerForm
          defaultValues={selectedVerger ?? undefined}
          onSubmit={onSubmit}
          isLoading={isLoading}
          mode={editMode ? 'update' : 'create'}
        />
      </Modal>

      {createMutation.isError && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg entry" style={{ background: 'var(--color-error)', color: 'white' }}>
          <span>{createMutation.error?.message}</span>
        </div>
      )}
      {updateMutation.isError && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg entry" style={{ background: 'var(--color-error)', color: 'white' }}>
          <span>{updateMutation.error?.message}</span>
        </div>
      )}
    </div>
  );
}
