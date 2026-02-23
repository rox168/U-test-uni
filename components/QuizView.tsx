
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Test, Question, GamificationState } from '../types';
import { GoogleGenAI } from "@google/genai";
import Mascot, { MascotMood } from './Mascot';

interface QuizViewProps {
  test: Test;
  onBack: () => void;
  theme: 'light' | 'dark';
  onAddCoins: (amount: number) => void;
  equippedItems: GamificationState['equipped'];
}

type TimerMode = 'none' | 'stopwatch' | 'limit';

const QuizView: React.FC<QuizViewProps> = ({ test, onBack, theme, onAddCoins, equippedItems }) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [startTime, setStartTime] = useState(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [showProgress, setShowProgress] = useState(false);
  const [showContextImages, setShowContextImages] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  
  // New States for Setup
  const [mode, setMode] = useState<'setup' | 'playing' | 'results'>('setup');
  const [config, setConfig] = useState({
    shuffle: true,
    examMode: false,
    timerMode: 'stopwatch' as TimerMode, // 'none', 'stopwatch', 'limit'
    timeLimitMinutes: 30
  });
  
  const [timeLeft, setTimeLeft] = useState(0); // En segundos para modo límite

  // AI Explanation States
  const [explanation, setExplanation] = useState<{ text: string; isLoading: boolean; show: boolean }>({ text: '', isLoading: false, show: false });

  // Mascot State
  const [mascotState, setMascotState] = useState<{ mood: MascotMood; message: string }>({ mood: 'idle', message: '' });

  // Helper para mensajes aleatorios
  const getRandomEncouragement = (type: 'correct' | 'incorrect' | 'idle') => {
    const correct = ['¡Eso es!', '¡Brillante!', '¡Seguimos!', '¡Correcto!', '¡Eres una máquina!'];
    const incorrect = ['¡Casi!', 'Aprende de esta.', '¡La próxima sale!', 'No te rindas.', '¡Sigue intentando!'];
    const idle = ['¿Listo?', '¡Tú puedes!', 'Analizando...', '¡A por el 100%!'];
    
    const list = type === 'correct' ? correct : type === 'incorrect' ? incorrect : idle;
    return list[Math.floor(Math.random() * list.length)];
  };

  const updateMascot = (mood: MascotMood, message?: string, duration = 2500) => {
    setMascotState({ mood, message: message || '' });
    if (mood !== 'idle') {
      setTimeout(() => {
        setMascotState(prev => prev.mood === mood ? { mood: 'idle', message: '' } : prev);
      }, duration);
    }
  };

  // Función para barajar un array (Fisher-Yates)
  const shuffleArray = <T,>(array: T[]): T[] => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const startQuiz = () => {
    // 1. Clonar preguntas
    let rawQuestions = JSON.parse(JSON.stringify(test.questions)) as Question[];
    
    // 2. Barajar si está activado
    if (config.shuffle) {
      rawQuestions = shuffleArray(rawQuestions);
    }

    // 3. Preparar preguntas
    const processedQuestions = rawQuestions.map(q => {
      const originalOptions = q.opciones || q.options || [];
      return { 
        ...q, 
        opciones: config.shuffle ? shuffleArray(originalOptions) : originalOptions,
        status: 'unanswered', 
        selected_answer: null, 
        is_flagged: false 
      } as Question;
    });

    setQuestions(processedQuestions);
    setStartTime(Date.now());
    
    // Configurar tiempo límite si aplica
    if (config.timerMode === 'limit') {
      setTimeLeft(config.timeLimitMinutes * 60);
    }
    
    setMode('playing');
    updateMascot('happy', '¡Buena suerte!');
  };

  const retryIncorrect = () => {
    const incorrectQs = questions.filter(q => q.status === 'incorrect').map(q => ({
      ...q,
      status: 'unanswered',
      selected_answer: null,
      is_flagged: false
    } as Question));
    
    if (config.shuffle) {
      setQuestions(shuffleArray(incorrectQs));
    } else {
      setQuestions(incorrectQs);
    }
    
    setCurrentIndex(0);
    setStartTime(Date.now());
    
    if (config.timerMode === 'limit') {
      setTimeLeft(config.timeLimitMinutes * 60);
    }
    
    setMode('playing');
    updateMascot('thinking', 'Vamos a repasar...');
  };

  const reviewFlagged = () => {
    const flaggedQs = questions.filter(q => q.is_flagged).map(q => ({
      ...q,
      status: 'unanswered',
      selected_answer: null,
      // Mantener is_flagged true o false según preferencia, aquí lo mantenemos para saber que era un flagged
      is_flagged: true 
    } as Question));

    if (flaggedQs.length === 0) return;

    if (config.shuffle) {
      setQuestions(shuffleArray(flaggedQs));
    } else {
      setQuestions(flaggedQs);
    }

    setCurrentIndex(0);
    setStartTime(Date.now());

    if (config.timerMode === 'limit') {
      setTimeLeft(config.timeLimitMinutes * 60);
    }

    setMode('playing');
  };

  // Logic del Timer
  useEffect(() => {
    if (mode !== 'playing') return;

    // Intervalo principal
    const timerInterval: any = setInterval(() => {
      // 1. Siempre calculamos elapsed por si acaso
      setElapsed(Math.floor((Date.now() - startTime) / 1000));

      // 2. Si estamos en modo límite, restamos tiempo
      if (config.timerMode === 'limit') {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timerInterval);
            finishQuiz(); // Se acabó el tiempo
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(timerInterval);
  }, [startTime, mode, config.timerMode]);

  const currentQuestion = questions[currentIndex];

  const handleAnswer = (option: string) => {
    if (mode !== 'playing' || !currentQuestion || currentQuestion.status !== 'unanswered') return;

    setQuestions(prev => {
      const next = [...prev];
      const q = next[currentIndex];
      q.selected_answer = option;
      
      const isCorrect = option === q.correcta || option === q.respuesta_correcta || option === q.answer;
      
      if (config.examMode) {
        q.status = 'answered'; 
        // En modo examen no damos feedback inmediato
      } else {
        q.status = isCorrect ? 'correct' : 'incorrect';
        // Feedback Mascota
        if (isCorrect) {
          updateMascot('happy', getRandomEncouragement('correct'));
          onAddCoins(5); // 5 Monedas por acierto
        } else {
          updateMascot('sad', getRandomEncouragement('incorrect'));
        }
      }
      return next;
    });

    if (currentIndex < questions.length - 1) {
      // Small delay only if correct or exam mode to allow reading
      setTimeout(() => setCurrentIndex(prev => prev + 1), 1500);
    } else {
      // Fin del test
      if (!config.examMode) {
        updateMascot('surprised', '¡Test completado! +50 🪙');
        onAddCoins(50); // Bonus por terminar
      }
    }
  };

  const handleExplain = async () => {
    if (!currentQuestion) return;
    
    setExplanation({ show: true, isLoading: true, text: '' });
    updateMascot('thinking', 'Déjame analizarlo...', 5000);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const prompt = `
        Actúa como un profesor experto amigable y conciso.
        ${test.sourceContent ? `Contexto del Documento Base (Usa esto para justificar la respuesta): "${test.sourceContent.substring(0, 8000)}"` : ''}
        Pregunta: "${currentQuestion.pregunta}"
        Opción Correcta: "${currentQuestion.correcta || currentQuestion.respuesta_correcta}"
        Opción Seleccionada (Errónea): "${currentQuestion.selected_answer}"
        
        Explica brevemente por qué la opción correcta es la adecuada según el contexto y por qué la seleccionada es incorrecta. Usa negritas para conceptos clave.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
      });

      setExplanation({ show: true, isLoading: false, text: response.text || 'No se pudo generar una explicación.' });
      updateMascot('idle', 'Aquí tienes la explicación.');

    } catch (e) {
      console.error(e);
      setExplanation({ show: true, isLoading: false, text: 'Error al conectar con el tutor IA. Verifica tu conexión.' });
      updateMascot('sad', 'Ocurrió un error...');
    }
  };

  const finishQuiz = () => {
    setMode('results');
    // En modo examen o límite, al finalizar calculamos los resultados pendientes
    if (config.examMode || config.timerMode === 'limit') {
      let correctCount = 0;
      setQuestions(prev => prev.map(q => {
        if (q.status === 'correct' || q.status === 'incorrect') {
          if (q.status === 'correct') correctCount++;
          return q;
        }
        const isCorrect = q.selected_answer === (q.correcta || q.respuesta_correcta || q.answer);
        if (isCorrect) correctCount++;
        
        return {
          ...q,
          status: q.selected_answer ? (isCorrect ? 'correct' : 'incorrect') : 'unanswered'
        };
      }));
      // Bonus por examen completado
      const bonus = correctCount * 5 + 50;
      onAddCoins(bonus);
      updateMascot('happy', `¡Examen finalizado! +${bonus} 🪙`);
    } else {
       updateMascot('happy', '¡Bien hecho!');
    }
  };

  const toggleFlag = useCallback(() => {
    setQuestions(prev => {
      const next = [...prev];
      if (next[currentIndex]) {
        const newVal = !next[currentIndex].is_flagged;
        next[currentIndex].is_flagged = newVal;
        if (newVal) updateMascot('surprised', '¡Marcada para revisión!', 1500);
      }
      return next;
    });
  }, [currentIndex]);

  // Keyboard shortcut for flagging
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode === 'playing' && e.code === 'Space') {
        e.preventDefault(); // Prevent scrolling
        toggleFlag();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, toggleFlag]);

  const jumpTo = (index: number) => {
    if (index >= 0 && index < questions.length) {
      setCurrentIndex(index);
      setShowProgress(false);
    }
  };

  // Helper simple para renderizar negritas de markdown (**texto**)
  const renderFormattedText = (text: string) => {
    if (!text) return null;
    return text.split('\n').map((line, i) => (
      <p key={i} className={`mb-3 last:mb-0 leading-relaxed text-sm sm:text-base ${theme === 'dark' ? 'text-gray-300' : 'text-gray-700'}`}>
        {line.split(/(\*\*.*?\*\*)/).map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={j} className={`${theme === 'dark' ? 'text-blue-400' : 'text-blue-600'} font-bold`}>{part.slice(2, -2)}</strong>;
          }
          return part;
        })}
      </p>
    ));
  };

  const stats = useMemo(() => {
    const correct = questions.filter(q => q.status === 'correct').length;
    const incorrect = questions.filter(q => q.status === 'incorrect').length;
    const unanswered = questions.length - correct - incorrect;
    return { correct, incorrect, unanswered };
  }, [questions]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const cardBg = theme === 'dark' ? 'bg-[#111417] border-white/5' : 'bg-white border-gray-200 shadow-xl';
  
  // Check if current test has context images
  const hasContextImages = test.contextImages && test.contextImages.length > 0;

  // --- VIEW: SETUP ---
  if (mode === 'setup') {
    return (
      <div className={`max-w-xl mx-auto p-8 rounded-[40px] border shadow-2xl animate-in fade-in zoom-in duration-300 ${cardBg} text-center space-y-8 mt-10 relative`}>
        {/* Mascot Setup Presence */}
        <Mascot mood="idle" message="¿Listo para el reto?" theme={theme} equipped={equippedItems} />
        
        <div className="space-y-2">
          <h2 className="text-3xl font-black text-blue-500 uppercase tracking-widest">{test.title}</h2>
          <p className="opacity-60 font-medium">{test.questions.length} Preguntas disponibles</p>
          {hasContextImages && (
            <div className="flex justify-center mt-2">
               <span className="bg-green-500/10 text-green-500 px-3 py-1 rounded-full text-[10px] font-black uppercase flex items-center gap-2 border border-green-500/20">
                 📷 Incluye {test.contextImages!.length} imágenes de apoyo
               </span>
            </div>
          )}
        </div>

        <div className="space-y-6 text-left bg-current/5 p-6 rounded-3xl">
          {/* Exam Mode Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-bold">Modo Examen</p>
              <p className="text-xs opacity-60">Resultados al final</p>
            </div>
            <button 
              onClick={() => setConfig(prev => ({ ...prev, examMode: !prev.examMode }))}
              className={`w-14 h-8 rounded-full p-1 transition-colors ${config.examMode ? 'bg-blue-600' : 'bg-gray-400/30'}`}
            >
              <div className={`w-6 h-6 bg-white rounded-full shadow-md transition-transform ${config.examMode ? 'translate-x-6' : ''}`} />
            </button>
          </div>

          <div className="h-px bg-current/10" />

          {/* Shuffle Toggle */}
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <p className="font-bold">Barajar</p>
              <p className="text-xs opacity-60">Orden aleatorio</p>
            </div>
            <button 
              onClick={() => setConfig(prev => ({ ...prev, shuffle: !prev.shuffle }))}
              className={`w-14 h-8 rounded-full p-1 transition-colors ${config.shuffle ? 'bg-blue-600' : 'bg-gray-400/30'}`}
            >
              <div className={`w-6 h-6 bg-white rounded-full shadow-md transition-transform ${config.shuffle ? 'translate-x-6' : ''}`} />
            </button>
          </div>

          <div className="h-px bg-current/10" />

          {/* Timer Mode Selector */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
               <p className="font-bold">Gestión del Tiempo</p>
            </div>
            
            <div className="grid grid-cols-3 gap-2">
               <button 
                 onClick={() => setConfig(prev => ({ ...prev, timerMode: 'none' }))}
                 className={`py-3 rounded-xl text-[10px] font-black uppercase transition-all border ${config.timerMode === 'none' ? 'bg-blue-600 text-white border-blue-600' : 'bg-current/5 border-transparent opacity-60 hover:opacity-100'}`}
               >
                 ☕ Relax
               </button>
               <button 
                 onClick={() => setConfig(prev => ({ ...prev, timerMode: 'stopwatch' }))}
                 className={`py-3 rounded-xl text-[10px] font-black uppercase transition-all border ${config.timerMode === 'stopwatch' ? 'bg-blue-600 text-white border-blue-600' : 'bg-current/5 border-transparent opacity-60 hover:opacity-100'}`}
               >
                 ⏱️ Crono
               </button>
               <button 
                 onClick={() => setConfig(prev => ({ ...prev, timerMode: 'limit' }))}
                 className={`py-3 rounded-xl text-[10px] font-black uppercase transition-all border ${config.timerMode === 'limit' ? 'bg-blue-600 text-white border-blue-600' : 'bg-current/5 border-transparent opacity-60 hover:opacity-100'}`}
               >
                 ⏳ Límite
               </button>
            </div>

            {config.timerMode === 'limit' && (
               <div className="flex items-center justify-between bg-white/5 p-3 rounded-xl animate-in slide-in-from-top-2">
                  <span className="text-xs font-bold opacity-80">Minutos Totales:</span>
                  <div className="flex items-center gap-2">
                    <input 
                      type="number" 
                      min="1" 
                      max="180"
                      value={config.timeLimitMinutes}
                      onChange={(e) => setConfig(prev => ({ ...prev, timeLimitMinutes: Math.max(1, parseInt(e.target.value) || 30) }))}
                      className="w-16 bg-white/10 rounded-lg text-center font-black p-1 outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-xs font-black">min</span>
                  </div>
               </div>
            )}
          </div>
        </div>

        <div className="flex gap-4 pt-4">
           <button onClick={onBack} className="flex-1 py-4 font-black uppercase text-xs tracking-widest border rounded-2xl opacity-60 hover:opacity-100">Volver</button>
           <button onClick={startQuiz} className="flex-[2] py-4 bg-blue-600 text-white font-black uppercase text-xs tracking-widest rounded-2xl shadow-xl shadow-blue-600/20 hover:scale-105 transition-transform">Comenzar</button>
        </div>
      </div>
    );
  }

  // --- VIEW: RESULTS ---
  if (mode === 'results') {
    const score = ((stats.correct / questions.length) * 100).toFixed(1);
    const flaggedCount = questions.filter(q => q.is_flagged).length;

    return (
      <div className={`p-6 sm:p-12 rounded-[40px] ${cardBg} max-w-2xl mx-auto space-y-10 animate-in zoom-in duration-500 text-center border shadow-2xl relative`}>
        {/* Mascot Result Presence */}
        <Mascot mood="happy" message="¡Gran trabajo!" theme={theme} equipped={equippedItems} />

        <div className="space-y-4">
          <h2 className="text-3xl sm:text-4xl font-black text-blue-500 uppercase tracking-widest">Resultado Final</h2>
          <div className="text-7xl sm:text-8xl font-black text-blue-600 drop-shadow-xl">{score}%</div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-3xl bg-green-500/10 border border-green-500/20">
            <p className="text-green-500 font-black text-2xl sm:text-3xl">{stats.correct}</p>
            <p className="text-[9px] sm:text-[10px] uppercase font-black opacity-50">Aciertos</p>
          </div>
          <div className="p-4 rounded-3xl bg-red-500/10 border border-red-500/20">
            <p className="text-red-500 font-black text-2xl sm:text-3xl">{stats.incorrect}</p>
            <p className="text-[9px] sm:text-[10px] uppercase font-black opacity-50">Fallos</p>
          </div>
          <div className="p-4 rounded-3xl bg-gray-500/10 border border-gray-500/20">
            <p className="text-gray-500 font-black text-2xl sm:text-3xl">{stats.unanswered}</p>
            <p className="text-[9px] sm:text-[10px] uppercase font-black opacity-50">Sin Responder</p>
          </div>
        </div>
        
        <div className="flex flex-col gap-3 pt-6">
          <div className="flex flex-col sm:flex-row gap-3">
             <button onClick={() => setMode('setup')} className="flex-1 bg-blue-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-blue-600/20 active:scale-95 uppercase text-xs tracking-widest hover:bg-blue-500 transition-colors">
               Reintentar Todo
             </button>
             
             {stats.incorrect > 0 && (
               <button onClick={retryIncorrect} className="flex-1 bg-orange-500 text-white font-black py-5 rounded-2xl shadow-xl shadow-orange-500/20 active:scale-95 uppercase text-xs tracking-widest hover:bg-orange-600 transition-colors">
                 Repasar Fallos ({stats.incorrect})
               </button>
             )}
          </div>
          
          <div className="flex flex-col sm:flex-row gap-3">
             {flaggedCount > 0 && (
                <button onClick={reviewFlagged} className="flex-1 bg-purple-600 text-white font-black py-5 rounded-2xl shadow-xl shadow-purple-600/20 active:scale-95 uppercase text-xs tracking-widest hover:bg-purple-500 transition-colors">
                  Repasar Marcadas ({flaggedCount})
                </button>
             )}

             <button onClick={onBack} className={`flex-1 font-black py-5 rounded-2xl border active:scale-95 uppercase text-xs tracking-widest ${theme === 'dark' ? 'border-white/10 hover:bg-white/5' : 'border-gray-200 hover:bg-gray-50'}`}>
               Salir
             </button>
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW: PLAYING ---
  return (
    <div className="flex flex-col lg:grid lg:grid-cols-[340px_1fr] gap-6 px-2 sm:px-0 pb-20 lg:pb-0 relative">
      
      {/* MASCOT INTEGRATION */}
      {mode === 'playing' && (
        <Mascot 
          mood={mascotState.mood} 
          message={mascotState.message} 
          onClick={() => updateMascot('happy', getRandomEncouragement('idle'))}
          theme={theme}
          equipped={equippedItems}
        />
      )}

      {/* Visual Context Modal - Full Gallery */}
      {showContextImages && (
        <div className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-xl flex flex-col p-4 animate-in fade-in zoom-in-95 duration-300">
           <div className="flex justify-between items-center mb-4 px-2">
             <h2 className="text-white font-black uppercase tracking-widest flex items-center gap-2">
               <span className="text-2xl">📷</span> Material Visual de Apoyo
             </h2>
             <button onClick={() => setShowContextImages(false)} className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center text-white text-xl hover:bg-white/20">✕</button>
           </div>
           <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4 p-2 pb-20">
              {test.contextImages?.map((img, idx) => (
                <div key={idx} className="relative group rounded-2xl overflow-hidden border border-white/20">
                  <img src={img} className="w-full h-auto object-contain" />
                  <div className="absolute top-2 right-2 bg-black/60 text-white text-[10px] font-black px-2 py-1 rounded-md opacity-0 group-hover:opacity-100 transition-opacity">IMG {idx+1}</div>
                </div>
              ))}
           </div>
        </div>
      )}

      {/* Image Zoom Modal - Single Image */}
      {zoomedImage && !showContextImages && (
        <div className="fixed inset-0 z-[200] bg-black/95 backdrop-blur-xl flex items-center justify-center p-4 animate-in fade-in duration-300" onClick={() => setZoomedImage(null)}>
           <img src={zoomedImage} className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl" />
           <button className="absolute top-4 right-4 text-white text-3xl font-black bg-white/10 w-12 h-12 rounded-full flex items-center justify-center hover:bg-white/20">✕</button>
        </div>
      )}

      {/* Explanation Modal (Enhanced Design) */}
      {explanation.show && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
           <div className={`w-full max-w-2xl rounded-[32px] shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-300 relative ${theme === 'dark' ? 'bg-[#1a1d21] border border-white/10' : 'bg-white border-gray-200'}`}>
              
              {/* Header con gradiente */}
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 flex justify-between items-start shrink-0">
                <div className="flex items-center gap-4 text-white">
                  <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-2xl shadow-inner border border-white/10">
                    ✨
                  </div>
                  <div>
                    <h3 className="font-black text-xl leading-none">Tutor Inteligente</h3>
                    <p className="text-xs opacity-80 mt-1 font-medium">Análisis contextual generado por IA</p>
                  </div>
                </div>
                <button 
                  onClick={() => setExplanation(prev => ({...prev, show: false}))}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Contenido */}
              <div className={`flex-1 overflow-y-auto p-6 md:p-8 ${theme === 'dark' ? 'bg-[#111417]' : 'bg-gray-50'}`}>
                 {explanation.isLoading ? (
                   <div className="flex flex-col items-center justify-center py-12 gap-6 opacity-60">
                      <div className="relative">
                        <div className="w-16 h-16 rounded-full border-4 border-blue-500/30 animate-ping absolute inset-0"></div>
                        <div className="w-16 h-16 rounded-full border-4 border-t-blue-500 border-r-purple-500 border-b-transparent border-l-transparent animate-spin"></div>
                      </div>
                      <p className="text-xs font-black uppercase tracking-[0.2em] animate-pulse bg-gradient-to-r from-blue-500 to-purple-500 bg-clip-text text-transparent">
                        Analizando respuesta...
                      </p>
                   </div>
                 ) : (
                   <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-500">
                      <div className={`p-6 rounded-3xl border text-left ${theme === 'dark' ? 'bg-white/5 border-white/5' : 'bg-white border-gray-200 shadow-sm'}`}>
                         {renderFormattedText(explanation.text)}
                      </div>
                      <div className="flex justify-end">
                        <span className="text-[10px] font-black uppercase opacity-30">Powered by Gemini Pro</span>
                      </div>
                   </div>
                 )}
              </div>
              
              {/* Footer acciones */}
              <div className={`p-4 border-t flex justify-end gap-2 shrink-0 ${theme === 'dark' ? 'bg-[#1a1d21] border-white/5' : 'bg-white border-gray-100'}`}>
                <button 
                  onClick={() => setExplanation(prev => ({...prev, show: false}))}
                  className={`px-6 py-3 rounded-xl font-black text-xs uppercase tracking-widest transition-all hover:scale-105 active:scale-95 ${theme === 'dark' ? 'bg-white text-black hover:bg-gray-200' : 'bg-black text-white hover:bg-gray-800'}`}
                >
                  Entendido
                </button>
              </div>
           </div>
        </div>
      )}

      {/* Botón flotante móvil para ver progreso */}
      <button 
        onClick={() => setShowProgress(true)}
        className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-blue-600 text-white px-8 py-4 rounded-full font-black text-xs shadow-2xl active:scale-90 border-2 border-white/20"
      >
        📊 VER PROGRESO
      </button>

      {/* Sidebar - Navegación */}
      <aside className={`
        fixed inset-0 z-[110] lg:relative lg:inset-auto lg:z-0 lg:flex
        ${showProgress ? 'flex' : 'hidden lg:flex'}
        flex-col p-8 lg:p-6 space-y-8 h-full bg-black/95 lg:bg-transparent backdrop-blur-xl lg:backdrop-blur-none
      `}>
        <div className="flex justify-between items-center lg:hidden">
           <h3 className="font-black text-xl uppercase text-white">Navegación</h3>
           <button onClick={() => setShowProgress(false)} className="text-3xl font-black text-white p-2">✕</button>
        </div>

        <div className={`p-6 rounded-[32px] ${cardBg} border space-y-6 w-full`}>
          <div className="space-y-2">
            <h3 className="font-black text-lg text-blue-500 line-clamp-2">{test.title}</h3>
            <div className="flex justify-between text-[10px] font-black uppercase opacity-40">
               <span>Pregunta {currentIndex + 1} de {questions.length}</span>
               {/* Etiqueta dinámica según modo */}
               <span>
                  {config.timerMode === 'limit' ? 'Restante' : (config.timerMode === 'stopwatch' ? 'Tiempo' : 'Modo Relax')}
               </span>
            </div>
            
            {/* Visualización del Tiempo */}
            {config.timerMode !== 'none' && (
              <div className={`flex items-center justify-center p-3 rounded-xl font-mono font-bold text-xl tracking-widest ${config.timerMode === 'limit' && timeLeft < 60 ? 'bg-red-500/10 text-red-500 animate-pulse' : 'bg-current/5'}`}>
                  {config.timerMode === 'limit' ? formatTime(timeLeft) : formatTime(elapsed)}
              </div>
            )}

            {!config.examMode && (
              <div className="h-2.5 bg-current/5 rounded-full overflow-hidden flex border border-current/5">
                <div className="bg-green-500 h-full transition-all duration-500" style={{ width: `${(stats.correct / questions.length) * 100}%` }} />
                <div className="bg-red-500 h-full transition-all duration-500" style={{ width: `${(stats.incorrect / questions.length) * 100}%` }} />
              </div>
            )}
            {config.examMode && (
               <div className="h-2.5 bg-current/5 rounded-full overflow-hidden">
                 <div className="bg-blue-500 h-full transition-all duration-500" style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }} />
               </div>
            )}
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-2 max-h-[40vh] overflow-y-auto no-scrollbar pr-1">
            {questions.map((q, idx) => {
               let statusClass = 'bg-current/5 opacity-40';
               if (q.status === 'correct') statusClass = 'bg-green-500/20 text-green-500 border-green-500/20';
               else if (q.status === 'incorrect') statusClass = 'bg-red-500/20 text-red-500 border-red-500/20';
               else if (q.status === 'answered') statusClass = 'bg-blue-500/20 text-blue-500 border-blue-500/20';

               return (
                  <button
                    key={idx}
                    onClick={() => jumpTo(idx)}
                    className={`w-full aspect-square rounded-xl flex items-center justify-center text-[10px] font-black transition-all relative
                      ${currentIndex === idx ? 'ring-4 ring-blue-500/30 border-blue-500 z-10' : 'border-current/5'}
                      ${statusClass}
                      border
                    `}
                  >
                    {idx + 1}
                    {q.is_flagged && <span className="absolute -top-1.5 -right-1.5 text-xs">🚩</span>}
                  </button>
               );
            })}
          </div>
          
          <button onClick={onBack} className="w-full py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest bg-red-500/10 text-red-500 border border-red-500/20 lg:block hidden">SALIR DEL TEST</button>
        </div>
      </aside>

      {/* Área Principal de Preguntas */}
      <main className={`flex flex-col min-h-[500px] rounded-[40px] p-6 sm:p-10 border shadow-2xl animate-in slide-in-from-right-4 duration-500 ${cardBg}`}>
        <div className="flex-1 space-y-10">
          <div className="space-y-4">
            <div className="flex justify-between items-center mb-6">
               <button onClick={onBack} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest opacity-40 hover:opacity-100 transition-opacity">
                 <span>←</span> Menú Principal
               </button>
               
               <div className="flex gap-3">
                 {/* Visual Context Button */}
                 {hasContextImages && (
                    <button 
                      onClick={() => setShowContextImages(true)}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-500/10 text-blue-500 rounded-xl font-black text-[10px] uppercase border border-blue-500/20 hover:bg-blue-500 hover:text-white transition-all animate-pulse"
                    >
                      <span>📷</span> Material Visual
                    </button>
                 )}

                 {/* Header Timer Display */}
                 {config.timerMode !== 'none' && (
                   <div className={`flex items-center gap-2 font-black text-lg ${config.timerMode === 'limit' && timeLeft < 60 ? 'text-red-500' : 'text-blue-500'}`}>
                     <span>{config.timerMode === 'limit' ? '⏳' : '⏱️'}</span> 
                     {config.timerMode === 'limit' ? formatTime(timeLeft) : formatTime(elapsed)}
                   </div>
                 )}
               </div>
               
               {currentQuestion.is_flagged && <span className="text-2xl animate-bounce">🚩</span>}
            </div>
            
            <div className="flex justify-between items-center">
               <span className="text-[10px] font-black uppercase tracking-[0.2em] bg-blue-500/10 text-blue-500 px-4 py-1.5 rounded-full border border-blue-500/20">Cuestión {currentIndex + 1}</span>
            </div>
            
            <div className="relative">
              {/* IMAGE RENDER IN QUIZ: Render BOTH imageUrl and contextImages if present */}
              
              {/* Question Image (from Web/AI) */}
              {currentQuestion.imageUrl && (
                 <div className="mb-6 flex justify-center">
                    <img 
                      src={currentQuestion.imageUrl} 
                      alt="Imagen de la pregunta" 
                      onClick={() => setZoomedImage(currentQuestion.imageUrl!)}
                      className="rounded-2xl shadow-xl max-h-[300px] w-auto object-contain bg-white/5 border border-white/10 cursor-zoom-in hover:scale-[1.02] transition-transform"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                 </div>
              )}

              {/* Context Images (Uploaded by User) */}
              {hasContextImages && (
                 <div className="mb-6">
                   <div className="flex flex-wrap gap-2 justify-center">
                      {test.contextImages!.map((img, idx) => (
                          <img 
                            key={idx} 
                            src={img} 
                            onClick={() => setZoomedImage(img)}
                            className="h-24 sm:h-32 rounded-lg border border-white/10 object-cover bg-black/20 cursor-zoom-in hover:scale-105 transition-transform" 
                          />
                      ))}
                   </div>
                   <p className="text-center text-[9px] opacity-40 uppercase font-black mt-2">Material Adjunto ({test.contextImages!.length})</p>
                 </div>
              )}

              <h2 className="text-2xl sm:text-3xl font-black leading-[1.2] tracking-tight">{currentQuestion.pregunta}</h2>
              {/* Botón Lupa Explicación IA - Solo visible si es incorrecto */}
              {currentQuestion.status === 'incorrect' && (
                 <button 
                   onClick={(e) => { e.stopPropagation(); handleExplain(); }}
                   className="mt-4 inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-orange-500 text-white shadow-lg shadow-orange-500/30 hover:bg-orange-600 transition-all text-xs font-black uppercase tracking-widest animate-in fade-in slide-in-from-left-2 active:scale-95"
                 >
                   <span>🔍</span> EXPLICAR RESPUESTA
                 </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {currentQuestion.opciones.map((opt, idx) => {
              const isSelected = currentQuestion.selected_answer === opt;
              const isCorrect = opt === currentQuestion.correcta || opt === currentQuestion.respuesta_correcta || opt === currentQuestion.answer;
              let style = theme === 'dark' ? 'bg-white/5 border-white/5 hover:bg-white/10' : 'bg-gray-50 border-gray-100 hover:bg-gray-100';
              
              if (currentQuestion.status !== 'unanswered') {
                if (config.examMode) {
                   if (isSelected) style = 'bg-blue-500/20 border-blue-500/40 text-blue-500 shadow-lg';
                   else style = 'opacity-50 grayscale cursor-default';
                } else {
                   if (isCorrect) style = 'bg-green-500/20 border-green-500/40 text-green-500 shadow-lg shadow-green-500/10 scale-[1.02]';
                   else if (isSelected) style = 'bg-red-500/20 border-red-500/40 text-red-500 opacity-80';
                   else style = 'opacity-30 grayscale cursor-default';
                }
              }

              return (
                <button
                  key={idx}
                  disabled={currentQuestion.status !== 'unanswered'}
                  onClick={() => handleAnswer(opt)}
                  className={`w-full p-5 sm:p-6 rounded-3xl border text-left font-bold transition-all flex items-center gap-5 text-sm sm:text-base active:scale-95 ${style}`}
                >
                  <span className="w-10 h-10 rounded-2xl bg-blue-500/10 flex items-center justify-center text-xs font-black shrink-0 border border-blue-500/20">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  {opt}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-t border-current/5 pt-10">
          <div className="flex gap-2">
            <button onClick={() => jumpTo(currentIndex - 1)} disabled={currentIndex === 0} className={`flex-1 sm:flex-none p-5 rounded-2xl border active:scale-90 transition-all ${theme === 'dark' ? 'border-white/10 bg-white/5 text-white' : 'border-gray-200 bg-white shadow-sm'} disabled:opacity-10`}>◀</button>
            <button onClick={() => jumpTo(currentIndex + 1)} disabled={currentIndex === questions.length - 1} className={`flex-1 sm:flex-none p-5 rounded-2xl border active:scale-90 transition-all ${theme === 'dark' ? 'border-white/10 bg-white/5 text-white' : 'border-gray-200 bg-white shadow-sm'} disabled:opacity-10`}>▶</button>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <button onClick={toggleFlag} className={`flex-1 sm:flex-none px-8 py-5 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 ${currentQuestion.is_flagged ? 'bg-red-600 text-white shadow-xl shadow-red-600/30' : (theme === 'dark' ? 'bg-white/5 border border-white/10' : 'bg-gray-100 border border-gray-200')}`} title="Presiona ESPACIO para marcar">
              {currentQuestion.is_flagged ? '🚩 Marcada' : '🚩 Marcar'}
            </button>
            <button onClick={finishQuiz} className="flex-1 sm:flex-none px-8 py-5 bg-blue-600 text-white font-black text-[10px] uppercase tracking-widest rounded-2xl shadow-xl shadow-blue-600/30 active:scale-95">
              Finalizar
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};

export default QuizView;
