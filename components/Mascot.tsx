
import React, { useState, useEffect } from 'react';
import { GamificationState } from '../types';

export type MascotMood = 'idle' | 'happy' | 'sad' | 'thinking' | 'surprised' | 'love';

interface MascotProps {
  mood: MascotMood;
  message?: string;
  onClick?: () => void;
  theme: 'light' | 'dark';
  equipped?: GamificationState['equipped'];
}

const Mascot: React.FC<MascotProps> = ({ mood, message, onClick, theme, equipped }) => {
  const [localMessage, setLocalMessage] = useState(message);
  const [isBouncing, setIsBouncing] = useState(false);
  const [internalMood, setInternalMood] = useState<MascotMood>(mood);

  useEffect(() => {
    if (mood !== 'idle') setInternalMood(mood);
    else {
      // Small chance to stay in love mode if previously loved
      const t = setTimeout(() => setInternalMood('idle'), 3000);
      return () => clearTimeout(t);
    }
  }, [mood]);

  useEffect(() => {
    setLocalMessage(message);
    if (message) {
      setIsBouncing(true);
      const t = setTimeout(() => setIsBouncing(false), 1000);
      return () => clearTimeout(t);
    }
  }, [message]);

  const handleInteraction = () => {
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 500);
    
    // 30% chance to show LOVE mood on click
    if (Math.random() > 0.7) {
      setInternalMood('love');
      setTimeout(() => setInternalMood(mood), 2000);
    }
    
    if (onClick) onClick();
  };

  // Colores de energía/luz según estado de ánimo
  const getLightColor = () => {
    switch (internalMood) {
      case 'happy': return '#22c55e'; // Green 500
      case 'sad': return '#ef4444';   // Red 500
      case 'thinking': return '#a855f7'; // Purple 500
      case 'surprised': return '#f59e0b'; // Amber 500
      case 'love': return '#ec4899'; // Pink 500
      default: return '#0ea5e9';      // Sky 500
    }
  };

  const lightColor = getLightColor();
  const strokeColor = theme === 'dark' ? '#94a3b8' : '#475569'; 

  return (
    <div className="fixed bottom-6 right-6 z-[90] flex flex-col items-end pointer-events-none">
      {/* CSS Animations Injection */}
      <style>{`
        @keyframes subtle-float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes bubble-float {
          0%, 100% { transform: translateY(0px) rotate(-1deg); }
          50% { transform: translateY(-4px) rotate(1deg); }
        }
        @keyframes steam {
          0% { stroke-dashoffset: 10; opacity: 0.8; }
          100% { stroke-dashoffset: 0; opacity: 0; }
        }
        @keyframes glow-pulse {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; filter: drop-shadow(0 0 5px ${lightColor}); }
        }
        @keyframes rock-shake {
           0% { transform: rotate(0deg) translate(0,0); }
           25% { transform: rotate(5deg) translate(0, 2px); }
           75% { transform: rotate(-5deg) translate(0, -2px); }
           100% { transform: rotate(0deg) translate(0,0); }
        }
        .animate-subtle-float { animation: subtle-float 5s ease-in-out infinite; }
        .animate-bubble-float { animation: bubble-float 4s ease-in-out infinite; }
        .animate-steam { stroke-dasharray: 5; animation: steam 2s linear infinite; }
        .animate-glow-pulse { animation: glow-pulse 1.5s ease-in-out infinite; }
        .animate-rock { animation: rock-shake 0.5s ease-in-out infinite; }
      `}</style>

      {/* Speech Bubble */}
      {localMessage && (
        <div className="animate-bubble-float origin-bottom-right mb-4 mr-8 relative z-50">
          <div className={`
            max-w-[220px] px-5 py-4 rounded-2xl rounded-br-none 
            text-xs font-black uppercase tracking-wide shadow-2xl border-2
            animate-in zoom-in-95 fade-in slide-in-from-bottom-2 duration-300
            ${theme === 'dark' 
              ? 'bg-white text-gray-900 border-blue-400' 
              : 'bg-white text-gray-800 border-gray-200'}
          `}>
            {localMessage}
            <div className={`absolute -bottom-2.5 right-0 w-4 h-4 bg-white border-r-2 border-b-2 transform rotate-45 
              ${theme === 'dark' ? 'border-blue-400' : 'border-gray-200'}`}>
            </div>
          </div>
        </div>
      )}

      {/* Robot Character Container */}
      <button 
        onClick={handleInteraction}
        className={`pointer-events-auto w-40 h-40 sm:w-52 sm:h-52 relative transition-all duration-300 ${isBouncing || internalMood === 'happy' ? 'animate-bounce' : ''} hover:scale-105 active:scale-95 group`}
      >
        {/* Ambient Glow */}
        <div 
          className="absolute inset-10 rounded-full blur-3xl opacity-40 transition-colors duration-500"
          style={{ backgroundColor: lightColor }}
        ></div>

        {/* SVG Robot Body */}
        <svg viewBox="0 0 200 200" className="w-full h-full drop-shadow-2xl overflow-visible">
          <defs>
            <linearGradient id="bodyGradLight" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="bodyGradDark" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" /> 
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            
            <linearGradient id="screenGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#000000" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>

            <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#facc15" />
              <stop offset="50%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#ca8a04" />
            </linearGradient>

             <radialGradient id="gemGrad" cx="30%" cy="30%" r="70%">
               <stop offset="0%" stopColor="#fff" stopOpacity="0.8"/>
               <stop offset="100%" stopColor={lightColor} />
             </radialGradient>

            <filter id="glowBlur" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.5" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            
            <filter id="dropShadowHard">
                <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="black" floodOpacity="0.3"/>
            </filter>
          </defs>

          {/* --- LAYER 1: BACK ACCESSORIES --- */}
           {equipped?.item === 'shield' && (
             <g className="animate-subtle-float" style={{ animationDelay: '0.8s' }} transform="translate(155, 120) rotate(-15)">
                <path d="M0 -40 Q30 -40 30 0 V30 Q30 60 0 80 Q-30 60 -30 30 V0 Q-30 -40 0 -40 Z" fill={theme === 'dark' ? '#475569' : '#cbd5e1'} stroke={strokeColor} strokeWidth="2" filter="url(#dropShadowHard)" />
                <path d="M0 -25 Q20 -25 20 0 V20 Q20 40 0 55 Q-20 40 -20 20 V0 Q-20 -25 0 -25 Z" fill="#3b82f6" stroke="white" strokeWidth="1" opacity="0.8" />
                <path d="M-10 0 L10 0 M0 -10 L0 10" stroke="white" strokeWidth="3" opacity="0.9" />
             </g>
           )}

           {equipped?.item === 'wand' && (
               <g className="animate-subtle-float" style={{ animationDelay: '1s' }} transform="translate(165, 90) rotate(15)">
                 <rect x="-3" y="0" width="6" height="60" rx="2" fill="#78350f" stroke="#451a03" strokeWidth="1" />
                 <circle cx="0" cy="0" r="8" fill="url(#gemGrad)" filter="url(#glowBlur)" />
                 <path d="M0 -14 L3 -8 L9 -8 L5 -3 L6 3 L0 0 L-6 3 L-5 -3 L-9 -8 L-3 -8 Z" fill="#fef08a" className="animate-spin" style={{ animationDuration: '4s' }} />
               </g>
            )}

            {equipped?.item === 'lightsaber' && (
               <g className="animate-subtle-float" style={{ animationDelay: '1s' }} transform="translate(165, 90) rotate(15)">
                 {/* Hilt */}
                 <rect x="-4" y="40" width="8" height="25" rx="2" fill="#374151" stroke="#111" strokeWidth="1" />
                 <rect x="-5" y="45" width="10" height="2" fill="#111" />
                 <rect x="-5" y="55" width="10" height="2" fill="#111" />
                 {/* Blade */}
                 <rect x="-3" y="-20" width="6" height="60" rx="3" fill={lightColor} filter="url(#glowBlur)" className="animate-glow-pulse" />
                 <rect x="-1" y="-20" width="2" height="60" rx="1" fill="white" opacity="0.9" />
               </g>
            )}
            
            {equipped?.item === 'guitar' && (
              <g className="animate-rock" transform="translate(60, 110) rotate(-45)">
                 {/* Body */}
                 <path d="M0 0 Q20 -10 30 10 Q40 40 10 50 Q-20 40 -10 10 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1" />
                 {/* Neck */}
                 <rect x="10" y="-40" width="6" height="50" fill="#78350f" />
                 {/* Head */}
                 <rect x="8" y="-50" width="10" height="10" fill="#dc2626" />
                 {/* Strings */}
                 <line x1="12" y1="-48" x2="12" y2="20" stroke="#fbbf24" strokeWidth="0.5" />
                 <line x1="14" y1="-48" x2="14" y2="20" stroke="#fbbf24" strokeWidth="0.5" />
              </g>
            )}

          {/* --- LAYER 2: MAIN BODY (Floating) --- */}
          <g className={isBouncing ? '' : 'animate-subtle-float'}>
            
            {/* 1. Antenna */}
            <g transform="translate(100, 35)">
               <path d="M0 15 V0" stroke={strokeColor} strokeWidth="4" strokeLinecap="round" />
               <circle cx="0" cy="-4" r="7" fill={theme === 'dark' ? '#1e293b' : '#f1f5f9'} stroke={strokeColor} strokeWidth="2" />
               <circle cx="0" cy="-4" r="3" fill={lightColor} className={internalMood === 'thinking' ? 'animate-ping' : ''} />
            </g>

            {/* 2. Head/Chassis - Squircle Shape */}
            <rect 
                x="45" y="50" width="110" height="90" 
                rx="22" 
                fill={theme === 'dark' ? 'url(#bodyGradDark)' : 'url(#bodyGradLight)'} 
                stroke={strokeColor} 
                strokeWidth="3" 
                filter="url(#dropShadowHard)"
            />
            {/* Chassis Shine/Highlight */}
            <path d="M60 56 H140" stroke="white" strokeWidth="2" strokeLinecap="round" opacity={theme === 'dark' ? 0.1 : 0.4} />

            {/* 3. Screen Area (Inset) */}
            <rect 
                x="55" y="65" width="90" height="55" 
                rx="14" 
                fill="url(#screenGrad)" 
                stroke={theme === 'dark' ? '#000' : '#cbd5e1'} 
                strokeWidth="2"
            />
            
            {/* Screen Reflection (Glossy) */}
            <path d="M60 70 Q90 65 130 70 L125 90 Q90 85 65 90 Z" fill="white" opacity="0.07" />

            {/* --- FACE EXPRESSIONS --- */}
            <g transform="translate(0, 5)" filter="url(#glowBlur)">
              
              {/* LOVE EYES (Hearts) */}
              {internalMood === 'love' && (
                <g fill="#ec4899">
                   <path d="M78 88 C72 80 65 90 78 95 C91 90 84 80 78 88" transform="scale(0.8) translate(20, 20)" />
                   <path d="M122 88 C116 80 109 90 122 95 C135 90 128 80 122 88" transform="scale(0.8) translate(25, 20)" />
                </g>
              )}

              {/* Eyes Container (For non-love moods) */}
              {internalMood !== 'love' && (
              <g fill={lightColor}>
                 {internalMood === 'happy' && (
                    <>
                      <path d="M72 85 Q82 75 92 85 L90 88 Q82 80 74 88 Z" />
                      <path d="M108 85 Q118 75 128 85 L126 88 Q118 80 110 88 Z" />
                    </>
                 )}
                 
                 {internalMood === 'sad' && (
                    <>
                       <rect x="72" y="85" width="20" height="6" rx="3" transform="rotate(15 82 88)" />
                       <rect x="108" y="85" width="20" height="6" rx="3" transform="rotate(-15 118 88)" />
                       <circle cx="75" cy="95" r="2" fill="#60a5fa" opacity="0.8" /> 
                    </>
                 )}

                 {(internalMood === 'idle' || internalMood === 'surprised' || internalMood === 'thinking') && (
                    <>
                       <ellipse cx="82" cy="84" rx={internalMood === 'surprised' ? 10 : 8} ry={internalMood === 'surprised' ? 12 : 9} className={internalMood === 'thinking' ? 'animate-pulse' : ''} />
                       <ellipse cx="118" cy="84" rx={internalMood === 'surprised' ? 10 : 8} ry={internalMood === 'surprised' ? 12 : 9} className={internalMood === 'thinking' ? 'animate-pulse delay-75' : ''} />
                       
                       {/* Pupilas (Brillos) */}
                       {internalMood !== 'surprised' && (
                          <g fill="white" opacity="0.9">
                            <circle cx="85" cy="81" r="2.5" />
                            <circle cx="121" cy="81" r="2.5" />
                          </g>
                       )}
                    </>
                 )}
              </g>
              )}

              {/* Mouth */}
              <g stroke={lightColor} strokeWidth="2.5" strokeLinecap="round" fill="none">
                 {internalMood === 'happy' && <path d="M90 100 Q100 106 110 100" />}
                 {internalMood === 'love' && <path d="M92 102 Q100 106 108 102" />} 
                 {internalMood === 'sad' && <path d="M90 104 Q100 98 110 104" />}
                 {internalMood === 'idle' && <line x1="95" y1="102" x2="105" y2="102" strokeWidth="2" opacity="0.5" />}
                 {internalMood === 'thinking' && <circle cx="100" cy="104" r="1.5" stroke="none" fill={lightColor} />}
                 {internalMood === 'surprised' && <ellipse cx="100" cy="105" rx="4" ry="5" />}
              </g>
            </g>

            {/* 4. Hands (Floating) */}
            <g>
                <circle cx="35" cy="115" r="12" fill={theme === 'dark' ? 'url(#bodyGradDark)' : 'url(#bodyGradLight)'} stroke={strokeColor} strokeWidth="2" filter="url(#dropShadowHard)" />
                <circle cx="165" cy="115" r="12" fill={theme === 'dark' ? 'url(#bodyGradDark)' : 'url(#bodyGradLight)'} stroke={strokeColor} strokeWidth="2" filter="url(#dropShadowHard)" />
            </g>

            {/* --- LAYER 3: DETAILED ACCESSORIES --- */}

            {/* GLASSES */}
            {equipped?.glasses === 'sunglasses' && (
              <g transform="translate(0, 3)">
                 <defs>
                   <linearGradient id="lensGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                     <stop offset="0%" stopColor="#334155" />
                     <stop offset="100%" stopColor="#000000" />
                   </linearGradient>
                 </defs>
                 <path d="M62 75 H94 L92 90 Q78 95 64 90 Z" fill="url(#lensGrad)" stroke="#1e293b" strokeWidth="1" />
                 <path d="M106 75 H138 L136 90 Q122 95 108 90 Z" fill="url(#lensGrad)" stroke="#1e293b" strokeWidth="1" />
                 <rect x="94" y="78" width="12" height="2" fill="#1e293b" />
                 {/* Lens Reflection */}
                 <path d="M65 77 L90 77 L80 90 Z" fill="white" opacity="0.1" />
                 <path d="M109 77 L134 77 L124 90 Z" fill="white" opacity="0.1" />
              </g>
            )}
            
            {equipped?.glasses === 'nerd_glasses' && (
              <g transform="translate(0, 4)">
                 <circle cx="80" cy="85" r="15" fill="black" fillOpacity="0.1" stroke="#fcd34d" strokeWidth="4" />
                 <circle cx="120" cy="85" r="15" fill="black" fillOpacity="0.1" stroke="#fcd34d" strokeWidth="4" />
                 <path d="M95 85 Q100 80 105 85" stroke="#fcd34d" strokeWidth="3" fill="none" />
                 <rect x="98" y="83" width="4" height="2" fill="#fcd34d" />
              </g>
            )}

            {equipped?.glasses === 'pixel_glasses' && (
              <g transform="translate(0, 6)">
                 {/* Left Lens */}
                 <rect x="62" y="75" width="6" height="6" fill="black" />
                 <rect x="68" y="75" width="6" height="6" fill="black" />
                 <rect x="74" y="75" width="6" height="6" fill="black" />
                 <rect x="80" y="75" width="6" height="6" fill="black" />
                 <rect x="86" y="75" width="6" height="6" fill="black" />
                 <rect x="62" y="81" width="6" height="6" fill="black" />
                 <rect x="86" y="81" width="6" height="6" fill="black" />
                 <rect x="74" y="81" width="6" height="6" fill="black" />
                 {/* Right Lens */}
                 <rect x="108" y="75" width="6" height="6" fill="black" />
                 <rect x="114" y="75" width="6" height="6" fill="black" />
                 <rect x="120" y="75" width="6" height="6" fill="black" />
                 <rect x="126" y="75" width="6" height="6" fill="black" />
                 <rect x="132" y="75" width="6" height="6" fill="black" />
                 <rect x="108" y="81" width="6" height="6" fill="black" />
                 <rect x="132" y="81" width="6" height="6" fill="black" />
                 <rect x="120" y="81" width="6" height="6" fill="black" />
                 {/* Bridge */}
                 <rect x="92" y="78" width="16" height="3" fill="black" />
                 {/* Shine */}
                 <rect x="65" y="77" width="3" height="3" fill="white" opacity="0.8"/>
                 <rect x="68" y="77" width="3" height="3" fill="white" opacity="0.8"/>
                 <rect x="111" y="77" width="3" height="3" fill="white" opacity="0.8"/>
              </g>
            )}

            {equipped?.glasses === 'vr' && (
               <g transform="translate(54, 70)">
                 <rect width="92" height="36" rx="6" fill="#171717" stroke="#333" strokeWidth="1" />
                 <rect x="8" y="8" width="76" height="20" rx="2" fill="#000" />
                 {/* Power Light */}
                 <circle cx="82" cy="18" r="2" fill="#06b6d4" filter="url(#glowBlur)" />
                 {/* Lines */}
                 <rect x="15" y="14" width="50" height="2" fill="#333" />
                 <rect x="15" y="20" width="30" height="2" fill="#333" />
               </g>
            )}

            {/* HATS */}
            {equipped?.hat === 'cap_red' && (
               <g transform="translate(45, 30)">
                 <path d="M0 25 Q55 -15 110 25" fill="#dc2626" stroke="#991b1b" strokeWidth="2" />
                 <path d="M-5 25 Q55 10 115 25 L110 28 Q55 15 0 28 Z" fill="#ef4444" stroke="#b91c1c" strokeWidth="1" />
                 <circle cx="55" cy="4" r="3" fill="#991b1b" />
               </g>
            )}
            {equipped?.hat === 'cap_blue' && (
               <g transform="translate(45, 30)">
                 <path d="M0 25 Q55 -15 110 25" fill="#2563eb" stroke="#1e40af" strokeWidth="2" />
                 <path d="M-5 25 Q55 10 115 25 L110 28 Q55 15 0 28 Z" fill="#3b82f6" stroke="#1d4ed8" strokeWidth="1" />
                 <circle cx="55" cy="4" r="3" fill="#1e40af" />
               </g>
            )}
            
            {equipped?.hat === 'party_hat' && (
               <g transform="translate(75, 10)">
                  <path d="M0 40 L25 0 L50 40 Z" fill="#f472b6" stroke="#db2777" strokeWidth="2" />
                  <circle cx="25" cy="0" r="4" fill="#fbbf24" />
                  <path d="M10 35 L20 20 M30 35 L40 20" stroke="#fde047" strokeWidth="2" />
               </g>
            )}
            
            {equipped?.hat === 'astro_helmet' && (
               <g transform="translate(40, 20)">
                  <path d="M10 60 C10 10 110 10 110 60 C110 90 90 110 60 110 C30 110 10 90 10 60" fill="#a5f3fc" fillOpacity="0.25" stroke="#22d3ee" strokeWidth="2" />
                  {/* Glare */}
                  <path d="M30 40 Q45 25 70 35" stroke="white" strokeWidth="3" opacity="0.6" strokeLinecap="round" />
                  <rect x="20" y="110" width="80" height="10" rx="2" fill="#94a3b8" stroke="#475569" strokeWidth="2" />
               </g>
            )}

            {equipped?.hat === 'crown' && (
               <g transform="translate(50, 15)">
                 <path d="M0 35 L0 10 L25 30 L50 0 L75 30 L100 10 L100 35 Q50 45 0 35 Z" fill="url(#goldGrad)" stroke="#b45309" strokeWidth="2" />
                 {/* Jewels */}
                 <circle cx="50" cy="25" r="5" fill="#ef4444" stroke="#991b1b" strokeWidth="1" />
                 <circle cx="25" cy="25" r="3" fill="#3b82f6" />
                 <circle cx="75" cy="25" r="3" fill="#3b82f6" />
               </g>
            )}

            {equipped?.hat === 'tophat' && (
               <g transform="translate(40, -5)">
                 <rect x="25" y="0" width="70" height="50" fill="#171717" stroke="#000" strokeWidth="1" />
                 <rect x="0" y="45" width="120" height="10" rx="2" fill="#000" />
                 <rect x="25" y="35" width="70" height="10" fill="#dc2626" />
                 {/* Shine */}
                 <rect x="30" y="5" width="5" height="40" fill="white" opacity="0.1" />
               </g>
            )}

             {equipped?.hat === 'viking' && (
               <g transform="translate(45, 10)">
                 {/* Helmet */}
                 <path d="M10 40 Q55 -10 100 40" fill="#9ca3af" stroke="#4b5563" strokeWidth="3" />
                 <rect x="53" y="10" width="4" height="30" fill="#6b7280" />
                 <rect x="10" y="36" width="90" height="6" fill="#4b5563" />
                 {/* Horns */}
                 <path d="M10 30 Q-10 10 0 -10 L10 5" fill="#f3f4f6" stroke="#d1d5db" strokeWidth="2" />
                 <path d="M100 30 Q120 10 110 -10 L100 5" fill="#f3f4f6" stroke="#d1d5db" strokeWidth="2" />
               </g>
            )}

            {equipped?.hat === 'grad_cap' && (
               <g transform="translate(40, 10)">
                 <path d="M10 30 L60 10 L110 30 L60 50 Z" fill="#171717" stroke="#333" strokeWidth="1" />
                 <path d="M25 35 V70 C25 80 95 80 95 35" fill="#171717" stroke="#333" strokeWidth="1" />
                 <path d="M110 30 L110 55" stroke="#facc15" strokeWidth="2" />
                 <circle cx="110" cy="55" r="2" fill="#facc15" />
               </g>
            )}

            {equipped?.hat === 'headphones' && (
               <g transform="translate(30, 15)">
                 <path d="M10 70 V30 Q10 -10 70 -10 Q130 -10 130 30 V70" fill="none" stroke="#dc2626" strokeWidth="8" />
                 <rect x="0" y="50" width="20" height="35" rx="5" fill="#171717" stroke="#333" strokeWidth="2" />
                 <rect x="120" y="50" width="20" height="35" rx="5" fill="#171717" stroke="#333" strokeWidth="2" />
                 {/* Pads */}
                 <rect x="18" y="52" width="6" height="31" fill="#404040" />
                 <rect x="116" y="52" width="6" height="31" fill="#404040" />
               </g>
            )}

             {/* ITEMS (Right Hand - Positioned at cx=165, cy=115) */}
             
            {equipped?.item === 'coffee' && (
               <g transform="translate(150, 100)">
                 <path d="M5 10 H25 V35 Q25 45 15 45 Q5 45 5 35 Z" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
                 <path d="M25 15 Q32 15 32 20 Q32 25 25 25" fill="none" stroke="#fff" strokeWidth="3" />
                 <rect x="5" y="20" width="20" height="25" fill="#78350f" opacity="0.1" /> {/* Coffee fill */}
                 {/* Logo */}
                 <circle cx="15" cy="28" r="4" fill="#166534" />
                 {/* Steam */}
                 <path d="M10 0 Q15 -5 10 -10" stroke="white" strokeWidth="2" fill="none" className="animate-steam" />
                 <path d="M20 -2 Q25 -7 20 -12" stroke="white" strokeWidth="2" fill="none" className="animate-steam" style={{ animationDelay: '0.5s' }} />
               </g>
            )}

            {equipped?.item === 'book' && (
               <g transform="translate(150, 105)">
                 <rect x="0" y="0" width="35" height="25" fill="#3b82f6" rx="2" stroke="#1d4ed8" strokeWidth="1" />
                 <path d="M2 2 H33 V23 H2 Z" fill="white" />
                 <path d="M17 2 V23" stroke="#cbd5e1" strokeWidth="1" />
                 <path d="M4 6 H14 M20 6 H30 M4 10 H14 M20 10 H30" stroke="#94a3b8" strokeWidth="1" />
               </g>
            )}

            {equipped?.item === 'pizza' && (
               <g transform="translate(155, 110) rotate(20)">
                 <path d="M0 0 L30 0 Q15 45 15 45 Z" fill="#facc15" stroke="#eab308" strokeWidth="1" />
                 <path d="M0 0 L30 0 L30 -5 Q15 -8 0 -5 Z" fill="#b45309" /> {/* Crust */}
                 <circle cx="15" cy="15" r="3" fill="#ef4444" />
                 <circle cx="10" cy="25" r="2" fill="#ef4444" />
                 <circle cx="20" cy="10" r="2" fill="#ef4444" />
               </g>
            )}

            {equipped?.item === 'gamepad' && (
               <g transform="translate(145, 105)">
                 <rect width="40" height="25" rx="6" fill="#374151" stroke="#1f293b" strokeWidth="2" />
                 <circle cx="32" cy="10" r="2" fill="#ef4444" />
                 <circle cx="26" cy="16" r="2" fill="#3b82f6" />
                 <circle cx="32" cy="16" r="2" fill="#eab308" />
                 <circle cx="26" cy="10" r="2" fill="#22c55e" />
                 <path d="M8 12 H16 M12 8 V16" stroke="#9ca3af" strokeWidth="3" />
               </g>
            )}
          </g>
        </svg>
      </button>
    </div>
  );
};

export default Mascot;
