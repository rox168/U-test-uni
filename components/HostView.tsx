
import React, { useState, useEffect, useRef } from 'react';
import { Test, Question } from '../types';
import Peer from 'peerjs';
import QRCode from 'qrcode';

interface HostViewProps {
  test: Test;
  onExit: () => void;
  theme: 'light' | 'dark';
}

interface Player {
  id: string;
  conn: any;
  score: number;
  lastAnswerTime: number;
}

const COLORS = ['bg-red-500', 'bg-blue-500', 'bg-yellow-500', 'bg-green-500'];
const ICONS = ['🔺', '🔷', '🟡', '🟩'];

const HostView: React.FC<HostViewProps> = ({ test, onExit, theme }) => {
  const [peerId, setPeerId] = useState<string>('');
  const [players, setPlayers] = useState<Player[]>([]);
  const [qrSrc, setQrSrc] = useState<string>('');
  const [joinUrl, setJoinUrl] = useState<string>('');
  const [gameState, setGameState] = useState<'lobby' | 'question' | 'result' | 'final'>('lobby');
  
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentAnswers, setCurrentAnswers] = useState<number>(0);
  const [countdown, setCountdown] = useState<number>(30);
  
  const peerRef = useRef<Peer | null>(null);
  const timerRef = useRef<any>(null);

  // Mezclar preguntas al inicio
  const [questions, setQuestions] = useState<Question[]>([]);

  const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  useEffect(() => {
    // Inicializar PeerJS
    const peer = new Peer();
    peerRef.current = peer;

    peer.on('open', (id) => {
      setPeerId(id);
      
      // Construcción robusta de la URL
      const urlObj = new URL(window.location.href);
      urlObj.search = `?join=${id}`;
      urlObj.hash = ''; // Limpiar hash para evitar conflictos
      const finalUrl = urlObj.toString();
      setJoinUrl(finalUrl);

      QRCode.toDataURL(finalUrl, { margin: 2, scale: 10, color: { dark: '#000000', light: '#ffffff' } })
        .then(setQrSrc)
        .catch(console.error);
    });

    peer.on('connection', (conn) => {
      conn.on('open', () => {
        const newPlayer: Player = { id: conn.connectionId, conn, score: 0, lastAnswerTime: 0 };
        setPlayers(prev => [...prev, newPlayer]);
        
        // Escuchar datos del jugador
        conn.on('data', (data: any) => {
          if (data.type === 'ANSWER') {
             handlePlayerAnswer(conn.connectionId, data.payload);
          }
        });
      });

      conn.on('close', () => {
        setPlayers(prev => prev.filter(p => p.id !== conn.connectionId));
      });
    });

    // Preparar preguntas (barajar opciones)
    const processed = test.questions.map(q => {
       const opts = [...(q.opciones || [])];
       // Nota: En modo live simple no barajamos las opciones para simplificar la sincronización de colores
       // Para este MVP, las opciones se quedan fijas, pero limitamos a 4.
       return { ...q, opciones: opts.slice(0, 4) };
    });
    setQuestions(processed);

    return () => {
      peer.destroy();
      clearInterval(timerRef.current);
    };
  }, [test]);

  const handlePlayerAnswer = (playerId: string, answerIndex: number) => {
    setCurrentAnswers(prev => prev + 1);
    setPlayers(prev => prev.map(p => {
      if (p.id === playerId) {
        // Verificar respuesta actual
        const q = questions[currentQuestionIndex];
        const isCorrect = q.opciones[answerIndex] === (q.correcta || q.respuesta_correcta);
        
        // Calcular puntos (base 1000 + bonus tiempo)
        let points = 0;
        if (isCorrect) {
             points = 1000 + (countdown * 10);
        }

        // Enviar feedback al jugador
        p.conn.send({ type: 'FEEDBACK', payload: { isCorrect, score: p.score + points } });

        return { ...p, score: p.score + points };
      }
      return p;
    }));
  };

  const broadcast = (data: any) => {
    players.forEach(p => p.conn.send(data));
  };

  const startGame = () => {
    setGameState('question');
    playQuestion(0);
  };

  const playQuestion = (index: number) => {
    if (index >= questions.length) {
      setGameState('final');
      broadcast({ type: 'END', payload: {} });
      return;
    }

    setCurrentQuestionIndex(index);
    setCurrentAnswers(0);
    setCountdown(30);
    
    const q = questions[index];
    broadcast({ 
      type: 'QUESTION_START', 
      payload: { 
        optionsCount: q.opciones.length,
        time: 30 
      } 
    });

    setGameState('question');

    // Timer
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          showResults();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const showResults = () => {
    setGameState('result');
    broadcast({ type: 'SHOW_RESULT' }); // Bloquear inputs en clientes
  };

  const nextQuestion = () => {
    playQuestion(currentQuestionIndex + 1);
  };

  const currentQ = questions[currentQuestionIndex];
  const bg = theme === 'dark' ? 'bg-[#0b0f12] text-white' : 'bg-gray-100 text-gray-900';
  const cardBg = theme === 'dark' ? 'bg-[#111417] border-white/10' : 'bg-white border-gray-200';

  if (gameState === 'lobby') {
    return (
      <div className={`h-screen flex flex-col items-center justify-center p-6 ${bg} text-center space-y-8 animate-in fade-in duration-500`}>
        <div className="space-y-2">
           <h1 className="text-4xl font-black uppercase tracking-widest text-blue-500">Únete al Juego</h1>
           <p className="opacity-60 text-lg">Escanea para entrar</p>
        </div>
        
        <div className="p-4 bg-white rounded-3xl shadow-2xl space-y-4">
          {qrSrc ? <img src={qrSrc} className="w-64 h-64 object-contain" /> : <div className="w-64 h-64 flex items-center justify-center text-black">Generando...</div>}
        </div>

        {joinUrl && (
          <div className="max-w-md bg-white/5 p-4 rounded-xl border border-white/10 break-all">
            <p className="text-[10px] font-black uppercase opacity-50 mb-1">Enlace directo</p>
            <a href={joinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-400 text-xs hover:underline">{joinUrl}</a>
          </div>
        )}

        {isLocalhost && (
          <div className="max-w-md bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-xl text-left flex gap-3 items-start">
             <span className="text-2xl">⚠️</span>
             <div className="space-y-1">
               <p className="text-sm font-bold text-yellow-500">Problema de Conexión Detectado</p>
               <p className="text-xs opacity-80 leading-relaxed">
                 Estás ejecutando la app en <b>Localhost</b>. Los móviles no pueden conectar a "localhost" porque buscarían el servidor dentro del propio teléfono.
               </p>
               <p className="text-xs font-bold text-yellow-500 mt-2">
                 Solución: Abre esta web en tu ordenador usando tu IP de red local (ej: 192.168.1.X:puerto) y vuelve a entrar aquí.
               </p>
             </div>
          </div>
        )}

        <div className="bg-blue-600/10 px-8 py-4 rounded-2xl border border-blue-500/20">
           <p className="text-3xl font-black text-blue-500">{players.length}</p>
           <p className="text-xs font-black uppercase tracking-widest opacity-60">Jugadores Conectados</p>
        </div>

        <div className="flex gap-4">
           <button onClick={onExit} className="px-8 py-4 rounded-2xl font-black uppercase border border-current/10 opacity-60 hover:opacity-100">Salir</button>
           <button onClick={startGame} disabled={players.length === 0} className="px-12 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase shadow-xl hover:bg-blue-500 disabled:opacity-30 disabled:cursor-not-allowed">Comenzar</button>
        </div>
      </div>
    );
  }

  if (gameState === 'final') {
    const sorted = [...players].sort((a, b) => b.score - a.score);
    return (
      <div className={`h-screen flex flex-col items-center justify-center p-6 ${bg} text-center`}>
         <h1 className="text-5xl font-black mb-12 text-yellow-500">🏆 PODIO FINAL</h1>
         <div className="flex items-end gap-4 mb-12">
            {sorted[1] && <div className="w-24 h-32 bg-gray-400 rounded-t-xl flex items-center justify-center text-3xl font-black text-white shadow-xl">2º</div>}
            {sorted[0] && <div className="w-32 h-48 bg-yellow-500 rounded-t-xl flex items-center justify-center text-5xl font-black text-white shadow-2xl relative">
              1º
              <div className="absolute -top-12 text-sm text-center w-full text-current font-bold bg-white/10 p-2 rounded-xl backdrop-blur-md">Puntos: {sorted[0].score}</div>
            </div>}
            {sorted[2] && <div className="w-24 h-24 bg-orange-600 rounded-t-xl flex items-center justify-center text-2xl font-black text-white shadow-xl">3º</div>}
         </div>
         <button onClick={onExit} className="px-8 py-4 bg-white/10 rounded-2xl font-black uppercase border border-white/10 hover:bg-white/20">Salir</button>
      </div>
    );
  }

  return (
    <div className={`h-screen flex flex-col p-4 ${bg}`}>
      <div className="flex justify-between items-center mb-6">
         <div className="text-xs font-black uppercase bg-white/10 px-4 py-2 rounded-xl">{players.length} Jugadores</div>
         <div className="text-2xl font-black">{countdown}s</div>
         <button onClick={showResults} className="text-xs font-black uppercase bg-red-500/10 text-red-500 px-4 py-2 rounded-xl border border-red-500/20">Terminar</button>
      </div>

      <div className="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full space-y-8">
         <div className={`p-8 md:p-12 rounded-[3rem] shadow-2xl text-center border ${cardBg}`}>
            <h2 className="text-2xl md:text-4xl font-black leading-tight">{currentQ.pregunta}</h2>
         </div>

         {gameState === 'result' ? (
           <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentQ.opciones.map((opt, idx) => {
                  const isCorrect = opt === (currentQ.correcta || currentQ.respuesta_correcta);
                  return (
                    <div key={idx} className={`p-6 rounded-2xl border flex justify-between items-center ${isCorrect ? 'bg-green-500 text-white border-green-600 shadow-xl scale-105' : 'opacity-40 grayscale border-transparent bg-gray-800'}`}>
                       <span className="font-bold text-xl">{opt}</span>
                       {isCorrect && <span className="text-2xl">✅</span>}
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-center pt-8">
                 <button onClick={nextQuestion} className="px-12 py-4 bg-blue-600 text-white font-black uppercase rounded-2xl text-xl shadow-xl hover:scale-105 transition-transform">Siguiente Pregunta ➡</button>
              </div>
           </div>
         ) : (
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {currentQ.opciones.map((opt, idx) => (
                <div key={idx} className={`${COLORS[idx]} p-8 rounded-3xl flex items-center gap-4 text-white shadow-lg`}>
                   <span className="text-3xl">{ICONS[idx]}</span>
                   <span className="text-xl md:text-2xl font-black">{opt}</span>
                </div>
              ))}
           </div>
         )}
      </div>
      
      <div className="text-center mt-6 opacity-40 text-[10px] uppercase font-black tracking-[0.5em]">
        Join at {window.location.host}
      </div>
    </div>
  );
};

export default HostView;
