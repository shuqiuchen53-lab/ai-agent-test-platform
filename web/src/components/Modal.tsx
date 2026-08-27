import type { ReactNode } from 'react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export default function Modal({ title, onClose, children, footer, size = 'md' }: ModalProps) {
  const cls =
    size === 'lg'
      ? 'modal modal-lg'
      : size === 'xl'
        ? 'modal modal-xl'
        : size === 'sm'
          ? 'modal modal-sm'
          : 'modal';
  return (
    <div className="mask" onClick={onClose}>
      <div className={cls} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <span className="close-x" onClick={onClose}>
            ✕
          </span>
        </div>
        {children}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
