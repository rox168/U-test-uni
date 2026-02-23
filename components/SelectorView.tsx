
import React, { useState, useRef } from 'react';
import { Test, GamificationState } from '../types';
import Mascot from './Mascot';

interface SelectorViewProps {
  tests: Test[];
  onSelectTest: (test: Test) => void;
  onEditTest: (test: Test) => void;
  onDeleteTest: (id: string) => void;
  onCreateNew: () => void;
  onRenameFolder: (oldName: string, newName: string) => void;
  onDeleteFolder: (name: string) => void;
  onImport: (tests: Test[]) => void;
  onOpenStore: () => void;
  theme: 'light' | 'dark';
  gamification: GamificationState;
}

const SelectorView: React.FC<SelectorViewProps> = ({ 
  tests, 
  onSelectTest, 
  onEditTest, 
  onDeleteTest, 
  onCreateNew, 
  onRenameFolder, 
  onDeleteFolder,
  onImport,
  onOpenStore,
  theme,
  gamification
}) => {
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState('');
  const importInputRef = useRef<HTMLInputElement>(null);

  const filteredTests = tests.filter(t => 
    t.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const grouped = filteredTests.reduce((acc, test) => {
    const folder = test.folder || 'Sin Carpeta';
    if (!acc[folder]) acc[folder] = [];
    acc[folder].push(test);
    return acc;
  }, {} as Record<string, Test[]>);

  const toggleFolder = (folder: string) => {
    setCollapsedFolders(prev => ({ ...prev, [folder]: !prev[folder] }));
  };

  const handleExport = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(tests, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `multitest_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target?.result as string);
        if (Array.isArray(json)) onImport(json);
        else alert('El archivo no tiene un formato válido (Array de tests).');
      } catch (err) {
        alert('Error al leer el archivo JSON.');
      }
      if (importInputRef.current) importInputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  const cardBg = theme === 'dark' ? 'bg-[#111417] border-white/5' : 'bg-white border-gray-200 shadow-sm';
  const textMuted = theme === 'dark' ? 'text-gray-400' : 'text-gray-500';

  return (
    <div className="space-y-8 px-2 sm:px-0 animate-in fade-in slide-in-from-bottom-4 duration-500 relative pb-20">
      
      {/* Mascot Presence in Menu */}
      <Mascot mood="idle" message="¿Qué aprendemos hoy?" theme={theme} equipped={gamification.equipped} />

      <header className="text-center space-y-4 max-w-2xl mx-auto py-8">
        <h1 className="text-4xl sm:text-5xl font-black text-blue-500 tracking-tight leading-none">U Test</h1>
        <p className={`text-sm sm:text-base font-medium px-4 ${textMuted}`}>Crea, organiza y sincroniza tus cuestionarios en cualquier dispositivo.</p>
        
        {/* Store Button */}
        <div className="flex justify-center mt-4">
           <button 
             onClick={onOpenStore}
             className="flex items-center gap-2 px-6 py-2 bg-yellow-500/10 border border-yellow-500/30 text-yellow-500 rounded-full font-black text-xs uppercase tracking-widest hover:bg-yellow-500 hover:text-white transition-all active:scale-95"
           >
              <span>🪙 {gamification.coins}</span>
              <span className="opacity-50">|</span>
              <span>🛍️ Tienda</span>
           </button>
        </div>
        
        <div className="pt-6 px-4 flex flex-col items-center gap-4">
          <button 
            onClick={onCreateNew} 
            className="w-full sm:w-auto bg-blue-600 hover:bg-blue-500 text-white font-black py-4 px-10 rounded-2xl transition-all transform active:scale-95 shadow-2xl shadow-blue-600/20 text-xs tracking-widest uppercase"
          >
            ➕ Nuevo Test
          </button>
          
          {/* Barra de búsqueda */}
          <div className="w-full max-w-md relative">
            <input 
              type="text" 
              placeholder="🔍 Buscar test..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full py-3 px-5 rounded-xl border text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500 transition-all ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
            />
          </div>

          <div className="flex gap-2 w-full sm:w-auto justify-center">
             <button 
                onClick={handleExport}
                className={`flex-1 sm:flex-none py-3 px-4 rounded-xl border font-black text-[10px] uppercase tracking-widest active:scale-95 transition-all ${theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-50'}`}
             >
               💾 Backup
             </button>
             <button 
                onClick={() => importInputRef.current?.click()}
                className={`flex-1 sm:flex-none py-3 px-4 rounded-xl border font-black text-[10px] uppercase tracking-widest active:scale-95 transition-all ${theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-50'}`}
             >
               📂 Cargar
             </button>
             <input type="file" ref={importInputRef} className="hidden" accept=".json" onChange={handleFileImport} />
          </div>
        </div>
      </header>

      <div className="space-y-6">
        {(Object.entries(grouped) as [string, Test[]][]).map(([folder, folderTests]) => (
          <div key={folder} className="space-y-2">
            <div 
              onClick={() => toggleFolder(folder)}
              className={`flex items-center justify-between p-4 rounded-2xl cursor-pointer select-none transition-all ${theme === 'dark' ? 'bg-white/5 hover:bg-white/10' : 'bg-gray-50 hover:bg-gray-100'}`}
            >
              <div className="flex items-center gap-3">
                <span className="text-blue-500 transition-transform duration-300" style={{ transform: collapsedFolders[folder] ? 'rotate(-90deg)' : 'none' }}>▼</span>
                <span className="text-base sm:text-lg font-black truncate max-w-[150px] sm:max-w-none">📁 {folder}</span>
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-500 uppercase`}>{folderTests.length}</span>
              </div>
              {folder !== 'Sin Carpeta' && (
                <div className="flex gap-4 px-2">
                  <button onClick={(e) => { e.stopPropagation(); const n = prompt('Nuevo nombre:', folder); if(n) onRenameFolder(folder, n); }} className="text-blue-500 font-bold text-xs uppercase hover:underline">✏️</button>
                  <button onClick={(e) => { e.stopPropagation(); if(confirm('Borrar carpeta?')) onDeleteFolder(folder); }} className="text-red-500 font-bold text-xs uppercase hover:underline">🗑</button>
                </div>
              )}
            </div>

            {!collapsedFolders[folder] && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-in slide-in-from-top-2 duration-300">
                {folderTests.map(test => (
                  <div key={test.id} className={`${cardBg} border p-5 rounded-3xl group transition-all hover:border-blue-500/30 flex flex-col`}>
                    <div className="flex-1 space-y-2 mb-6">
                      <h3 className="text-lg font-black line-clamp-2 leading-tight">{test.title}</h3>
                      <div className="flex items-center gap-2">
                         <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded bg-current/5 ${textMuted}`}>{test.questions.length} preguntas</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => onSelectTest(test)} 
                        className="flex-1 bg-blue-600 hover:bg-blue-500 text-white py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all active:scale-95 shadow-lg shadow-blue-600/20"
                      >
                        Jugar
                      </button>
                      <button 
                        onClick={() => onEditTest(test)} 
                        className={`w-12 h-12 flex items-center justify-center rounded-xl border transition-all active:scale-90 ${theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-50'}`}
                      >
                        ✏️
                      </button>
                      <button 
                        onClick={() => onDeleteTest(test.id)} 
                        className={`w-12 h-12 flex items-center justify-center rounded-xl border transition-all active:scale-90 ${theme === 'dark' ? 'border-red-500/20 text-red-500 hover:bg-red-500/10' : 'border-red-100 text-red-600 hover:bg-red-50'}`}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}

        {tests.length === 0 && (
          <div className="text-center py-24 opacity-30 border-2 border-dashed border-current/10 rounded-[40px] px-6">
            <p className="text-5xl mb-4">📭</p>
            <p className="text-xl font-black uppercase tracking-[0.2em] mb-2">{searchTerm ? 'No se encontraron resultados' : 'No hay contenidos'}</p>
            <p className="text-xs">Intenta crear un nuevo test o ajustar tu búsqueda.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default SelectorView;
