'use client';

import { useState, useEffect } from 'react';

type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmText = '确认',
  cancelText = '取消',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={onCancel} />
      <div className="relative bg-white rounded-xl shadow-2xl p-6 max-w-md mx-4 w-full transform transition-all">
        <h3 className="text-xl font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-gray-600 mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors"
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

type ConfirmOptions = {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
};

let globalConfirm: ((options: ConfirmOptions) => Promise<boolean>) | null = null;

export function setGlobalConfirm(fn: (options: ConfirmOptions) => Promise<boolean>) {
  globalConfirm = fn;
}

export async function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  if (globalConfirm) {
    return globalConfirm(options);
  }
  return Promise.resolve(window.confirm(options.message));
}

export function ConfirmDialogProvider() {
  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    options: ConfirmOptions | null;
    resolve: ((value: boolean) => void) | null;
  }>({ isOpen: false, options: null, resolve: null });

  useEffect(() => {
    setGlobalConfirm((options: ConfirmOptions) => {
      return new Promise((resolve) => {
        setDialogState({
          isOpen: true,
          options,
          resolve,
        });
      });
    });
  }, []);

  const handleConfirm = () => {
    if (dialogState.resolve) {
      dialogState.resolve(true);
    }
    setDialogState({ isOpen: false, options: null, resolve: null });
  };

  const handleCancel = () => {
    if (dialogState.resolve) {
      dialogState.resolve(false);
    }
    setDialogState({ isOpen: false, options: null, resolve: null });
  };

  return (
    <ConfirmDialog
      isOpen={dialogState.isOpen}
      title={dialogState.options?.title || '确认'}
      message={dialogState.options?.message || ''}
      confirmText={dialogState.options?.confirmText}
      cancelText={dialogState.options?.cancelText}
      onConfirm={handleConfirm}
      onCancel={handleCancel}
    />
  );
}
