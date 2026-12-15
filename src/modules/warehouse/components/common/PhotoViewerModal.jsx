import Modal from './Modal';

export default function PhotoViewerModal({ photoUrl, caption, onClose }) {
  return (
    <Modal
      open={Boolean(photoUrl)}
      onClose={onClose}
      title="Evidencia Fotográfica del Taller"
      subtitle={caption}
      maxWidth="max-w-3xl"
    >
      <div className="flex flex-col items-center">
        <img
          src={photoUrl}
          alt={caption || 'Fotografía de repuesto'}
          className="max-h-[70vh] w-auto rounded-xl border border-slate-200 object-contain bg-slate-950"
        />
      </div>
    </Modal>
  );
}
