
import React from 'react';
import { Accessory, AccessoryType, GamificationState } from '../types';
import Mascot from './Mascot';

interface StoreViewProps {
  gamification: GamificationState;
  onPurchase: (item: Accessory) => void;
  onEquip: (type: AccessoryType, id: string | undefined) => void;
  onBack: () => void;
  theme: 'light' | 'dark';
}

export const STORE_ITEMS: Accessory[] = [
  // --- HATS ---
  { id: 'cap_red', name: 'Gorra Roja', type: 'hat', price: 50, icon: '🧢' },
  { id: 'cap_blue', name: 'Gorra Azul', type: 'hat', price: 50, icon: '🧢' },
  { id: 'party_hat', name: 'Fiestero', type: 'hat', price: 75, icon: '🥳' }, // NEW
  { id: 'headphones', name: 'Gamer', type: 'hat', price: 120, icon: '🎧' },
  { id: 'tophat', name: 'Elegante', type: 'hat', price: 150, icon: '🎩' },
  { id: 'viking', name: 'Vikingo', type: 'hat', price: 200, icon: '🪖' },
  { id: 'grad_cap', name: 'Graduado', type: 'hat', price: 300, icon: '🎓' },
  { id: 'astro_helmet', name: 'Cosmonauta', type: 'hat', price: 600, icon: '👨‍🚀' }, // NEW
  { id: 'crown', name: 'Rey/Reina', type: 'hat', price: 999, icon: '👑' },
  
  // --- GLASSES ---
  { id: 'nerd_glasses', name: 'Intelectual', type: 'glasses', price: 75, icon: '🤓' },
  { id: 'sunglasses', name: 'Gafas Sol', type: 'glasses', price: 100, icon: '😎' },
  { id: 'pixel_glasses', name: '8-Bit Deal', type: 'glasses', price: 150, icon: '🕶️' }, // NEW
  { id: 'vr', name: 'Visor VR', type: 'glasses', price: 250, icon: '🥽' },

  // --- ITEMS ---
  { id: 'coffee', name: 'Café Dev', type: 'item', price: 25, icon: '☕' },
  { id: 'book', name: 'Libro', type: 'item', price: 30, icon: '📖' }, // NEW
  { id: 'pizza', name: 'Slice', type: 'item', price: 40, icon: '🍕' },
  { id: 'gamepad', name: 'Mando', type: 'item', price: 150, icon: '🎮' },
  { id: 'guitar', name: 'Rockstar', type: 'item', price: 350, icon: '🎸' }, // NEW
  { id: 'wand', name: 'Varita', type: 'item', price: 300, icon: '🪄' },
  { id: 'lightsaber', name: 'Sable Luz', type: 'item', price: 450, icon: '⚔️' }, // NEW
  { id: 'shield', name: 'Escudo', type: 'item', price: 500, icon: '🛡️' },
];

const StoreView: React.FC<StoreViewProps> = ({ gamification, onPurchase, onEquip, onBack, theme }) => {
  const bg = theme === 'dark' ? 'bg-[#111417]' : 'bg-gray-50';
  const cardBg = theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-white border-gray-200 shadow-sm';
  const textTitle = theme === 'dark' ? 'text-white' : 'text-gray-900';

  return (
    <div className={`min-h-[80vh] ${bg} rounded-[40px] p-6 sm:p-10 animate-in slide-in-from-bottom-4 duration-500 relative overflow-hidden`}>
      
      {/* Header */}
      <div className="flex justify-between items-center mb-10 z-10 relative">
        <button onClick={onBack} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity">
           <span>←</span> Volver
        </button>
        <div className="flex items-center gap-2 px-6 py-2 bg-yellow-500/20 rounded-full border border-yellow-500/30 text-yellow-500">
           <span className="text-xl">🪙</span>
           <span className="text-xl font-black">{gamification.coins}</span>
        </div>
      </div>

      <div className="text-center mb-12 space-y-2 z-10 relative">
         <h1 className={`text-4xl font-black uppercase tracking-tight ${textTitle}`}>Tienda U-Bot</h1>
         <p className="opacity-60 text-sm font-medium">Personaliza tu compañero de estudio</p>
      </div>

      {/* Categories */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 z-10 relative pb-24">
        {STORE_ITEMS.map((item) => {
          const isOwned = gamification.inventory.includes(item.id);
          const isEquipped = 
            gamification.equipped.hat === item.id || 
            gamification.equipped.glasses === item.id || 
            gamification.equipped.item === item.id;
          
          const canAfford = gamification.coins >= item.price;

          return (
            <div key={item.id} className={`${cardBg} border p-6 rounded-3xl flex flex-col items-center gap-4 transition-all hover:scale-[1.02]`}>
               <div className="text-6xl p-4 bg-current/5 rounded-full mb-2">{item.icon}</div>
               <div className="text-center">
                 <h3 className="font-black text-lg">{item.name}</h3>
                 {!isOwned && <p className="text-yellow-500 font-bold text-sm">🪙 {item.price}</p>}
               </div>
               
               <div className="mt-auto w-full pt-4">
                 {isOwned ? (
                   <button 
                     onClick={() => onEquip(item.type, isEquipped ? undefined : item.id)}
                     className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-widest border transition-all
                       ${isEquipped 
                         ? 'bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500 hover:text-white' 
                         : 'bg-green-500/10 text-green-500 border-green-500/20 hover:bg-green-500 hover:text-white'}
                     `}
                   >
                     {isEquipped ? 'Quitar' : 'Equipar'}
                   </button>
                 ) : (
                   <button 
                     onClick={() => onPurchase(item)}
                     disabled={!canAfford}
                     className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-widest shadow-lg transition-all active:scale-95
                       ${canAfford 
                         ? 'bg-blue-600 text-white hover:bg-blue-500 shadow-blue-600/20' 
                         : 'bg-gray-500/20 text-gray-500 cursor-not-allowed'}
                     `}
                   >
                     Comprar
                   </button>
                 )}
               </div>
            </div>
          );
        })}
      </div>

      {/* Mascot Preview (Interactive) */}
      <div className="hidden lg:block">
        <Mascot mood="happy" message="¡Me encanta!" theme={theme} equipped={gamification.equipped} />
      </div>
      
      {/* Mobile Mascot Preview */}
       <div className="lg:hidden fixed bottom-4 right-4 z-50 pointer-events-none">
          <Mascot mood="idle" theme={theme} equipped={gamification.equipped} />
       </div>

    </div>
  );
};

export default StoreView;
