
import React from 'react';

interface LayoutProps {
  children: React.ReactNode;
  theme: 'light' | 'dark';
}

const Layout: React.FC<LayoutProps> = ({ children, theme }) => {
  return (
    <div className={`min-h-screen transition-colors duration-300 ${theme === 'dark' ? 'bg-[#0b0f12] text-[#e6eef6]' : 'bg-[#f4f6f9] text-[#1f2937]'}`}>
      <div className="max-w-6xl mx-auto px-4 py-8">
        {children}
      </div>
    </div>
  );
};

export default Layout;
