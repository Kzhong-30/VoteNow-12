import type { Metadata } from 'next';
import './globals.css';
import Toast from '@/components/Toast';
import { ConfirmDialogProvider } from '@/components/ConfirmDialog';

export const metadata: Metadata = {
  title: '社区投票',
  description: '简单的社区投票工具',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='zh-CN' className='h-full'>
      <body className='min-h-full flex flex-col font-sans antialiased'>
        {children}
        <Toast />
        <ConfirmDialogProvider />
      </body>
    </html>
  );
}
