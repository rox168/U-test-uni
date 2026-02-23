
import React, { useState, useEffect, useRef } from 'react';
import Peer from 'peerjs';

interface PlayerViewProps {
  hostId: string;
  theme: 'light' | 'dark';
}

const COLORS = ['bg-red-500', 'bg-blue-500', 'bg-yellow-500', 'bg-green-500'];
const ICONS = ['🔺', '🔷', '🟡', '🟩'];

const PlayerView: React.FC<PlayerViewProps> = ({ hostId, theme }) => {
  const [status, setStatus] = useState<'connecting' | 'waiting' | 'playing' | 'answered' | 'feedback'>('connecting');
  const [score, setScore] = useState(0);
  const [lastCorrect, setLastCorrect] = useState<boolean | null>(null);
  const [optionsCount, setOptionsCount] = useState(4);
  
  const connRef = useRef<any>(null);

  useEffect(() => {
    const peer = new Peer();
    
    peer.on('open', () => {
      const conn = peer.connect(hostId);
      connRef.current = conn;

      conn.on('open', () => {
        setStatus('waiting');
      });

      conn.on('data', (data: any) => {
        if (data.type === 'QUESTION_START') {
          setOptionsCount(data.payload.optionsCount);
          setStatus('playing');
        }
        if (data.type === 'FEEDBACK') {
          setLastCorrect(data.payload.isCorrect);
          setScore(data.payload.score);
          setStatus('feedback');
        }
        if (data.type === 'END') {
          alert(`Juego terminado. Puntuación final: ${score}`);
          window.location.href = window.location.origin;
        }
      });

      conn.on('close', () => {
        alert('El anfitrión se desconectó.');
        window.location.href = window.location.origin;
      });
    });

    return () => peer.destroy();
  }, [hostId]);

  const sendAnswer = (index: number) => {
    if (status !== 'playing') return;
    connRef.current.send({ type: 'ANSWER', payload: index });
    setStatus('answered');
  };

  if (status === 'connecting') return <div className="h-screen flex items-center justify-center bg-black text-white font-black animate-pulse">CONECTANDO...</div>;

  if (status === 'waiting') return (
    <div className="h-screen flex flex-col items-center justify-center bg-[#0b0f12] text-white p-6 text-center space-y-6">
       <div className="text-6xl animate-bounce">📱</div>
       <h1 className="text-2xl font-black uppercase">¡Estás dentro!</h1>
       <p className="opacity-60">Mira la pantalla principal</p>
       <div className="px-6 py-2 bg-white/10 rounded-full font-bold text-sm">Tu Puntuación: {score}</div>
    </div>
  );

  if (status === 'feedback') {
    return (
      <div className={`h-screen flex flex-col items-center justify-center p-6 text-white text-center ${lastCorrect ? 'bg-green-600' : 'bg-red-600'}`}>
        <div className="text-8xl mb-4">{lastCorrect ? '😎' : '😢'}</div>
        <h1 className="text-4xl font-black uppercase mb-2">{lastCorrect ? '¡CORRECTO!' : 'FALLASTE'}</h1>
        <p className="text-xl font-bold opacity-80">{lastCorrect ? '+ Puntos' : '0 Puntos'}</p>
        <div className="mt-12 bg-black/20 px-8 py-3 rounded-2xl font-black text-xl">Total: {score}</div>
        <p className="mt-8 text-xs font-bold uppercase tracking-widest opacity-60">Espera la siguiente...</p>
      </div>
    );
  }

  if (status === 'answered') {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-[#1a1a1a] text-white text-center">
         <div className="text-6xl animate-pulse mb-6">⏳</div>
         <h2 className="text-2xl font-black uppercase">Respuesta Enviada</h2>
         <p className="opacity-50">Espera el resultado...</p>
      </div>
    );
  }

  return (
    <div className="h-screen grid grid-cols-2 gap-4 p-4 bg-[#0b0f12]">
      {Array.from({ length: optionsCount }).map((_, idx) => (
        <button
          key={idx}
          onClick={() => sendAnswer(idx)}
          className={`${COLORS[idx]} rounded-3xl flex flex-col items-center justify-center active:scale-95 transition-transform shadow-lg border-b-8 border-black/10`}
        >
          <span className="text-6xl md:text-8xl filter drop-shadow-md">{ICONS[idx]}</span>
        </button>
      ))}
    </div>
  );
};

export default PlayerView;
