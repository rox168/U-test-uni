
import React, { useState, useEffect } from 'react';
import { Test, ViewType, User, GamificationState, Accessory, AccessoryType } from './types';
import { storageService } from './services/storageService';
import { googleDriveService } from './services/googleDriveService';
import { oneDriveService } from './services/oneDriveService';
import Layout from './components/Layout';
import SelectorView from './components/SelectorView';
import QuizView from './components/QuizView';
import EditorView from './components/EditorView';
import StoreView from './components/StoreView';
import LoginModal from './components/LoginModal';

const App: React.FC = () => {
  const [tests, setTests] = useState<Test[]>([]);
  const [currentView, setCurrentView] = useState<ViewType>('selector');
  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(storageService.getTheme());
  const [user, setUser] = useState<User | null>(storageService.getUserSession());
  
  // Gamification State
  const [gamification, setGamification] = useState<GamificationState>({ coins: 0, inventory: [], equipped: {} });

  const [loading, setLoading] = useState(true);
  const [showLogin, setShowLogin] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useEffect(() => {
    const initApp = async () => {
      setLoading(true);
      await storageService.init();
      
      let loadedTests = await storageService.loadTests(user?.email);
      let loadedGamification = storageService.getGamification(user?.email);
      
      if (user?.accessToken) {
        setIsSyncing(true);
        try {
          let driveTests: Test[] = [];
          
          if (user.provider === 'google') {
            const fileId = await googleDriveService.findBackupFile(user.accessToken);
            if (fileId) driveTests = await googleDriveService.downloadBackup(fileId, user.accessToken);
          } else if (user.provider === 'microsoft') {
            driveTests = await oneDriveService.downloadBackup(user.accessToken);
          }

          if (driveTests.length > 0) {
            const merged = [...loadedTests];
            driveTests.forEach(dt => {
              if (!merged.some(lt => lt.id === dt.id)) merged.push(dt);
            });
            loadedTests = merged;
            await storageService.saveTests(loadedTests, user.email);
          }
        } catch (e) {
          console.error("Cloud Sync Error:", e);
        } finally {
          setIsSyncing(false);
        }
      }
      
      setTests(loadedTests);
      setGamification(loadedGamification);
      setLoading(false);
    };
    initApp();
  }, [user?.email, user?.provider, user?.accessToken]);

  // Gamification Handlers
  const handleAddCoins = (amount: number) => {
    setGamification(prev => {
      const newState = { ...prev, coins: prev.coins + amount };
      storageService.saveGamification(newState, user?.email);
      return newState;
    });
  };

  const handlePurchase = (item: Accessory) => {
    setGamification(prev => {
      if (prev.coins < item.price) return prev;
      const newState = {
        ...prev,
        coins: prev.coins - item.price,
        inventory: [...prev.inventory, item.id]
      };
      storageService.saveGamification(newState, user?.email);
      return newState;
    });
  };

  const handleEquip = (type: AccessoryType, id: string | undefined) => {
    setGamification(prev => {
      const newState = {
        ...prev,
        equipped: {
          ...prev.equipped,
          [type]: id
        }
      };
      storageService.saveGamification(newState, user?.email);
      return newState;
    });
  };

  const handleLogin = async (email: string, provider: User['provider'], token?: string) => {
    const newUser: User = { 
      email, 
      lastLogin: Date.now(), 
      provider,
      accessToken: token
    };
    
    storageService.saveUserSession(newUser);
    setUser(newUser);
    setShowLogin(false);
  };

  const handleLogout = async () => {
    if (window.confirm('¿Cerrar sesión? Tus tests están seguros en la nube.')) {
      try {
        if (user?.provider === 'microsoft') {
          await oneDriveService.logout();
        }
      } catch (e) {
        console.error("Logout error:", e);
      } finally {
        storageService.saveUserSession(null);
        setUser(null);
        setTests([]);
        setCurrentView('selector');
        setSelectedTest(null);
      }
    }
  };

  const syncToCloud = async (updatedTests: Test[]) => {
    if (!user?.accessToken) return;
    setIsSyncing(true);
    try {
      if (user.provider === 'google') {
        await googleDriveService.uploadBackup(updatedTests, user.accessToken);
      } else if (user.provider === 'microsoft') {
        await oneDriveService.uploadBackup(updatedTests, user.accessToken);
      }
    } catch (e) {
      console.error("Error syncing to cloud:", e);
    } finally {
      setIsSyncing(false);
    }
  };

  const saveTest = async (testData: Test) => {
    setIsSaving(true);
    try {
      const isNew = !testData.id;
      const finalTest = {
        ...testData,
        id: isNew ? storageService.generateId() : testData.id
      };

      setTests(prevTests => {
        const updated = isNew 
          ? [...prevTests, finalTest]
          : prevTests.map(t => t.id === finalTest.id ? finalTest : t);
        
        storageService.saveTests(updated, user?.email);
        syncToCloud(updated);
        return updated;
      });

      setCurrentView('selector');
    } catch (err) {
      console.error("Error al guardar:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const importTests = async (importedTests: Test[]) => {
    setIsSaving(true);
    try {
      const currentIds = new Set(tests.map(t => t.id));
      const newTests = importedTests.filter(t => !currentIds.has(t.id));
      
      if (newTests.length === 0) {
        alert('No se encontraron tests nuevos para importar.');
        return;
      }

      const updated = [...tests, ...newTests];
      setTests(updated);
      await storageService.saveTests(updated, user?.email);
      await syncToCloud(updated);
      alert(`${newTests.length} tests importados correctamente a tu almacenamiento local.`);
    } catch (e) {
      console.error("Error import:", e);
      alert('Error al importar backup.');
    } finally {
      setIsSaving(false);
    }
  };

  const deleteTest = async (id: string) => {
    if (window.confirm('¿Eliminar este test para siempre?')) {
      setTests(prevTests => {
        const updated = prevTests.filter(t => t.id !== id);
        storageService.saveTests(updated, user?.email);
        syncToCloud(updated);
        return updated;
      });
    }
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    storageService.setTheme(next);
  };

  if (loading) return (
    <div className={`h-screen flex flex-col items-center justify-center font-black p-6 text-center ${theme === 'dark' ? 'bg-[#0b0f12] text-white' : 'bg-[#f4f6f9] text-gray-900'}`}>
      <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
      <div className="text-xl md:text-2xl">CARGANDO TU ESPACIO...</div>
    </div>
  );

  return (
    <Layout theme={theme}>
      {(isSaving || isSyncing) && (
        <div className="fixed bottom-4 right-4 z-[60] bg-blue-600 text-white px-5 py-2.5 rounded-2xl text-[10px] font-bold animate-bounce shadow-2xl flex items-center gap-2 border border-blue-400">
          {isSyncing ? <span className="animate-sync">☁️ SINCRONIZANDO...</span> : '💾 GUARDANDO...'}
        </div>
      )}

      {/* Toolbar Adaptativa */}
      <div className="fixed top-4 left-4 right-4 z-[50] flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button 
            onClick={toggleTheme}
            className={`p-3 rounded-2xl border transition-all active:scale-90 ${theme === 'dark' ? 'bg-white/5 border-white/10' : 'bg-white border-gray-200 shadow-sm'}`}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto">
          {user ? (
            <div className="flex items-center gap-2 bg-current/5 backdrop-blur-md p-1 pl-3 rounded-2xl border border-current/10">
               <div className="hidden sm:flex flex-col items-end leading-none mr-1">
                  <span className="text-[8px] font-black uppercase opacity-40">{user.provider}</span>
                  <span className="text-[10px] font-bold text-blue-500 truncate max-w-[120px]">{user.email}</span>
               </div>
               <button 
                  onClick={handleLogout}
                  className="w-10 h-10 flex items-center justify-center rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all active:scale-90 border border-red-500/20"
               >
                  🚪
               </button>
            </div>
          ) : (
            <button 
              onClick={() => setShowLogin(true)}
              className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 text-white font-black text-xs shadow-xl shadow-blue-600/30 hover:bg-blue-500 transition-all active:scale-95"
            >
              👤 ENTRAR
            </button>
          )}
        </div>
      </div>

      {showLogin && <LoginModal theme={theme} onLogin={handleLogin} onClose={() => setShowLogin(false)} />}

      <div className="pt-16">
        {currentView === 'selector' && (
          <SelectorView 
            tests={tests}
            onCreateNew={() => { setSelectedTest(null); setCurrentView('editor'); }}
            onSelectTest={(t) => { setSelectedTest(t); setCurrentView('quiz'); }}
            onEditTest={(t) => { setSelectedTest(t); setCurrentView('editor'); }}
            onDeleteTest={deleteTest}
            onImport={importTests}
            onOpenStore={() => setCurrentView('store')}
            onRenameFolder={(old, next) => {
              const updated = tests.map(t => (t.folder || 'Sin Carpeta') === old ? { ...t, folder: next } : t);
              setTests(updated);
              storageService.saveTests(updated, user?.email);
              syncToCloud(updated);
            }}
            onDeleteFolder={(name) => {
              const updated = tests.map(t => (t.folder || 'Sin Carpeta') === name ? { ...t, folder: '' } : t);
              setTests(updated);
              storageService.saveTests(updated, user?.email);
              syncToCloud(updated);
            }}
            theme={theme}
            gamification={gamification}
          />
        )}

        {currentView === 'quiz' && selectedTest && (
          <QuizView 
            test={selectedTest} 
            onBack={() => setCurrentView('selector')} 
            theme={theme} 
            onAddCoins={handleAddCoins}
            equippedItems={gamification.equipped}
          />
        )}

        {currentView === 'editor' && (
          <EditorView test={selectedTest} onSave={saveTest} onCancel={() => setCurrentView('selector')} theme={theme} />
        )}

        {currentView === 'store' && (
          <StoreView 
             gamification={gamification}
             onPurchase={handlePurchase}
             onEquip={handleEquip}
             onBack={() => setCurrentView('selector')}
             theme={theme}
          />
        )}
      </div>

      <footer className="mt-12 text-center pb-8 opacity-40">
        <p className="text-[9px] font-black uppercase tracking-[0.3em]">
          U Test • v2.8 • Gamified
        </p>
      </footer>
    </Layout>
  );
};

export default App;
