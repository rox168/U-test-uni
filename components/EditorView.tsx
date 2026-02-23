import React, { useState, useEffect, useRef } from 'react';
import { Test, Question } from '../types';
import { workerCode } from '../workers/jsonWorker';
import { GoogleGenAI, Type } from "@google/genai";

interface EditorViewProps {
  test: Test | null;
  onSave: (test: Test) => void;
  onCancel: () => void;
  theme: 'light' | 'dark';
}

type AiStatus = {
  type: 'idle' | 'loading' | 'success' | 'error';
  message: string;
};

type AttachedImage = {
  base64: string;
  mimeType: string;
  preview: string;
};

const EditorView: React.FC<EditorViewProps> = ({ test, onSave, onCancel, theme }) => {
  const [title, setTitle] = useState(test?.title || '');
  const [folder, setFolder] = useState(test?.folder || '');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  
  // AI States
  const [notesText, setNotesText] = useState(test?.sourceContent || '');
  
  // Initialize images from test data if available
  const [attachedImages, setAttachedImages] = useState<AttachedImage[]>(() => {
    if (test?.contextImages && test.contextImages.length > 0) {
      return test.contextImages.map(dataUrl => {
        try {
          // Robustly extract base64 and mime from data URI
          const arr = dataUrl.split(',');
          const mimeMatch = arr[0].match(/:(.*?);/);
          return {
            base64: arr[1],
            mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
            preview: dataUrl
          };
        } catch (e) {
          console.warn("Failed to restore image", e);
          return null;
        }
      }).filter(Boolean) as AttachedImage[];
    }
    return [];
  });

  const [aiPrompt, setAiPrompt] = useState('Genera 10 preguntas de opción múltiple con 4 alternativas cada una.');
  const [useSearch, setUseSearch] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatus>({ type: 'idle', message: '' });
  
  const workerRef = useRef<Worker | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const notesFileInputRef = useRef<HTMLInputElement>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const pdfjsLib = (window as any).pdfjsLib;
    if (pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const worker = new Worker(URL.createObjectURL(blob));
    worker.onmessage = (e) => {
      setQuestions(prev => [...prev, ...e.data.questions]);
      setIsProcessing(false);
    };
    workerRef.current = worker;
    return () => worker.terminate();
  }, []);

  useEffect(() => {
    if (promptRef.current) {
      promptRef.current.style.height = 'auto';
      promptRef.current.style.height = `${promptRef.current.scrollHeight}px`;
    }
  }, [aiPrompt]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files; 
    if(!files) return;
    
    let newText = notesText;
    const newImages: AttachedImage[] = [];

    setAiStatus({ type: 'loading', message: 'Procesando archivos...' });

    for(const f of Array.from(files) as File[]) {
      if (f.type.startsWith('image/')) {
        try {
           const reader = new FileReader();
           const result = await new Promise<string>((resolve) => {
             reader.onload = (e) => resolve(e.target?.result as string);
             reader.readAsDataURL(f);
           });
           const base64Data = result.split(',')[1];
           newImages.push({
             base64: base64Data,
             mimeType: f.type,
             preview: result 
           });
        } catch (err) {
          console.error("Error reading image", err);
        }
      } else {
        try {
          const content = f.type === 'application/pdf' ? `[PDF: ${f.name} - Contenido extraído simulado]` : await f.text();
          newText += `\n\n--- [${f.name}] ---\n${content}`;
        } catch (err) {
          console.error("Error reading text", err);
        }
      }
    }

    setNotesText(newText);
    setAttachedImages(prev => [...prev, ...newImages]);
    setAiStatus({ type: 'idle', message: '' });
    if (notesFileInputRef.current) notesFileInputRef.current.value = '';
  };

  const removeImage = (index: number) => {
    setAttachedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleAiGenerate = async () => {
    const hasContent = notesText.trim().length > 50 || attachedImages.length > 0;
    
    if (useSearch) {
       if (!aiPrompt.trim() && !hasContent) {
         setAiStatus({ type: 'error', message: 'Para buscar, escribe un tema o sube una imagen/texto de referencia.' });
         return;
       }
    } else {
       if (!hasContent) {
         setAiStatus({ type: 'error', message: 'Sube apuntes o imágenes para generar preguntas.' });
         return;
       }
    }

    setAiStatus({ type: 'loading', message: 'Iniciando conexión con Gemini...' });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      
      let parts: any[] = [];
      let tools = [];
      let systemInstruction = "";

      attachedImages.forEach(img => {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64
          }
        });
      });

      if (useSearch) {
        setAiStatus({ type: 'loading', message: '🌍 Buscando información e imágenes...' });
        
        systemInstruction = "Eres un experto educativo creando exámenes. Usa Google Search para obtener información actualizada.";
        
        let promptText = `Objetivo: Crear un test educativo de opción múltiple.\n`;
        promptText += `Instrucción del usuario: "${aiPrompt || 'Genera preguntas relevantes sobre el tema.'}"\n`;
        promptText += `\nIMÁGENES: Tu prioridad es asignar una URL de imagen a cada pregunta en el campo 'imageUrl'. Busca en Wikimedia Commons o fuentes educativas abiertas para encontrar imágenes estables (jpg/png) que ilustren el concepto. Si no encuentras una imagen fiable, deja el campo vacío.\n`;

        if (notesText) promptText += `Contexto de texto proporcionado: "${notesText.substring(0, 5000)}"\n`;
        if (attachedImages.length > 0) promptText += `[Se han adjuntado ${attachedImages.length} imágenes para análisis visual].\n`;
        
        parts.push({ text: promptText });
        tools = [{ googleSearch: {} }];
      } else {
        setAiStatus({ type: 'loading', message: '👁️ Analizando texto e imágenes...' });
        systemInstruction = "Eres un profesor experto. Analiza el contenido y genera un examen riguroso.";
        let promptText = `Analiza todo el contenido proporcionado. Genera preguntas de test.\n`;
        promptText += `Instrucción específica: ${aiPrompt}\n`;
        promptText += `\n--- CONTENIDO DE TEXTO ---\n${notesText.substring(0, 30000)}`;
        parts.push({ text: promptText });
      }
      
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: { parts: parts },
        config: {
          systemInstruction: systemInstruction,
          tools: tools,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                pregunta: { type: Type.STRING },
                opciones: { type: Type.ARRAY, items: { type: Type.STRING }, minItems: 4, maxItems: 4 },
                correcta: { type: Type.STRING },
                imageUrl: { type: Type.STRING, description: "URL pública de una imagen ilustrativa encontrada en la búsqueda (de Wikimedia Commons o similar). Opcional." }
              },
              required: ["pregunta", "opciones", "correcta"]
            }
          }
        }
      });

      setAiStatus({ type: 'loading', message: 'Estructurando preguntas...' });

      let generated: Question[] = [];
      try {
        generated = JSON.parse(response.text || "[]");
      } catch (parseError) {
        throw new Error("La IA devolvió un formato inválido.");
      }

      if (generated.length === 0) {
        throw new Error("No se pudieron generar preguntas con la información disponible.");
      }

      setQuestions(prev => [...prev, ...generated]);
      setAiStatus({ type: 'success', message: `¡Éxito! Se han generado ${generated.length} preguntas nuevas.` });
      
      setTimeout(() => {
        setAiStatus(prev => prev.type === 'success' ? { type: 'idle', message: '' } : prev);
      }, 4000);

    } catch (e: any) {
      console.error(e);
      let errorMsg = 'Ocurrió un error inesperado.';
      if (e.message.includes('API key')) errorMsg = 'Error de configuración: API Key inválida.';
      else if (e.message.includes('Candidate was blocked')) errorMsg = 'El contenido fue bloqueado por seguridad.';
      else if (e.message) errorMsg = e.message;
      setAiStatus({ type: 'error', message: errorMsg });
    }
  };

  const handleDownloadJSON = () => {
    const testData = { id: test?.id, title, folder, questions, createdAt: test?.createdAt || Date.now(), sourceContent: notesText, contextImages: attachedImages.map(i => i.preview) };
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify([testData], null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${title.replace(/\s+/g, '_') || 'test'}_local.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };
  
  const handleSave = () => {
     onSave({ 
       id: test?.id || '', 
       title, 
       folder, 
       questions, 
       createdAt: test?.createdAt || Date.now(), 
       sourceContent: notesText,
       contextImages: attachedImages.map(i => i.preview) // Save image data URLs
     });
  };

  const inputClasses = `w-full p-4 rounded-2xl border transition-all text-sm font-medium ${theme === 'dark' ? 'bg-white/5 border-white/10 text-white focus:border-blue-500' : 'bg-white border-gray-200 text-gray-900 focus:border-blue-400'}`;
  const cardBg = theme === 'dark' ? 'bg-[#111417] border-white/5' : 'bg-white border-gray-200 shadow-sm';
  const isGenerateDisabled = aiStatus.type === 'loading' || (!useSearch && !notesText && attachedImages.length === 0) || (useSearch && !aiPrompt && attachedImages.length === 0);

  return (
    <div className="space-y-8 px-2 sm:px-0 animate-in slide-in-from-bottom-6 duration-500 max-w-5xl mx-auto">
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <button onClick={onCancel} className="text-blue-500 font-black text-[10px] uppercase tracking-widest mb-2 flex items-center gap-2">
            <span>←</span> SALIR SIN GUARDAR
          </button>
          <h1 className="text-3xl font-black tracking-tight">{test ? 'Edición Experta' : 'Creación Modular'}</h1>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <button onClick={handleDownloadJSON} className={`flex-1 sm:flex-none px-6 py-4 border font-black rounded-2xl text-[10px] uppercase tracking-widest hover:bg-current/5 ${theme === 'dark' ? 'border-white/20' : 'border-gray-200'}`}>
            ⬇️ JSON
          </button>
          <button 
            onClick={handleAiGenerate} 
            disabled={isGenerateDisabled} 
            className={`flex-1 sm:flex-none px-6 py-4 bg-blue-600 text-white font-black rounded-2xl shadow-xl shadow-blue-600/20 text-[10px] uppercase tracking-widest ${isGenerateDisabled ? 'opacity-50 grayscale cursor-not-allowed' : 'hover:scale-[1.02] active:scale-95'}`}
          >
            {aiStatus.type === 'loading' ? 'PROCESANDO...' : (useSearch ? '🌍 INVESTIGAR Y GENERAR' : '✨ GENERAR CON IA')}
          </button>
          <button onClick={handleSave} className="flex-1 sm:flex-none px-8 py-4 bg-green-600 text-white font-black rounded-2xl shadow-xl shadow-green-600/20 text-[10px] uppercase tracking-widest hover:scale-[1.02] active:scale-95">
            💾 GUARDAR TODO
          </button>
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Panel Configuración */}
        <div className={`p-6 rounded-[32px] border ${cardBg} space-y-6`}>
           <h3 className="text-xs font-black uppercase tracking-widest opacity-40">Ajustes del Test</h3>
           <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-tighter opacity-60">Nombre del Cuestionario</label>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej: Histología II" className={inputClasses} />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-tighter opacity-60">Carpeta de Destino</label>
                <input value={folder} onChange={e => setFolder(e.target.value)} placeholder="Ej: Medicina / 2024" className={inputClasses} />
              </div>
           </div>
           
           <div className="pt-4 border-t border-current/5 space-y-4">
              <h3 className="text-xs font-black uppercase tracking-widest opacity-40">Importación Rápida</h3>
              <div className="flex flex-wrap gap-2">
                <button onClick={() => fileInputRef.current?.click()} className="flex-1 py-3 bg-current/5 rounded-xl text-[10px] font-black uppercase border border-current/10">Cargar JSON</button>
                <input type="file" ref={fileInputRef} onChange={async (e) => { const f = e.target.files?.[0]; if(f) { const t = await f.text(); const j = JSON.parse(t); setQuestions(prev => [...prev, ...(j.questions || j.preguntas || [])]); } }} className="hidden" />
              </div>
           </div>
        </div>

        {/* Panel IA Intelligence */}
        <div className={`p-6 rounded-[32px] border border-blue-500/20 bg-blue-600/5 space-y-4 flex flex-col relative overflow-hidden`}>
           {/* Background Deco */}
           <div className="absolute -top-10 -right-10 w-40 h-40 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

           <div className="flex justify-between items-center relative z-10">
             <div className="flex items-center gap-2">
                <h3 className="text-xs font-black uppercase tracking-widest text-blue-500">IA Inteligente</h3>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500 font-bold border border-blue-500/20">Gemini</span>
             </div>
             <div className="flex gap-3 items-center">
                {/* Search Toggle */}
                <button 
                  onClick={() => setUseSearch(!useSearch)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all ${useSearch ? 'bg-green-500 text-white border-green-600 shadow-lg shadow-green-500/20' : 'bg-current/5 border-current/10 opacity-60 hover:opacity-100'}`}
                  title="Activar para que la IA busque información en internet"
                >
                   <span className={`text-sm ${useSearch ? 'animate-pulse' : ''}`}>🌍</span>
                   <span className="text-[9px] font-black uppercase tracking-wide">Internet: {useSearch ? 'ON' : 'OFF'}</span>
                </button>
                {(notesText || attachedImages.length > 0) && (
                   <button onClick={() => { setNotesText(''); setAttachedImages([]); setAiStatus({ type: 'idle', message: '' }); }} className="text-[10px] text-red-500 font-bold uppercase underline">
                     Limpiar
                   </button>
                )}
             </div>
           </div>
           
           <div className="relative flex-1 flex flex-col">
             {/* Attached Images Preview */}
             {attachedImages.length > 0 && (
               <div className="flex gap-2 overflow-x-auto pb-3 mb-2 no-scrollbar">
                 {attachedImages.map((img, idx) => (
                   <div key={idx} className="relative shrink-0 w-16 h-16 rounded-xl border border-white/20 overflow-hidden group bg-black/20">
                     <img src={img.preview} className="w-full h-full object-cover" />
                     <button 
                       onClick={() => removeImage(idx)} 
                       className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-0 group-hover:opacity-100 transition-opacity font-bold"
                     >✕</button>
                   </div>
                 ))}
               </div>
             )}

             <textarea 
               value={notesText} 
               onChange={e => setNotesText(e.target.value)} 
               className={`${inputClasses} flex-1 min-h-[140px] bg-transparent border-blue-500/10 focus:border-blue-500 resize-none pb-8 transition-opacity duration-300 ${useSearch ? 'opacity-70' : 'opacity-100'}`}
               placeholder={useSearch ? "(Opcional) Sube imágenes o texto. La IA usará esto + Internet para generar preguntas." : "Pega aquí apuntes o sube imágenes (esquemas, capturas) para generar preguntas..."}
             />
             <div className="absolute bottom-3 right-3 text-[9px] font-black opacity-40 bg-black/10 px-2 py-0.5 rounded-md flex gap-2">
               {attachedImages.length > 0 && <span>📷 {attachedImages.length}</span>}
               <span>📝 {notesText.length} car.</span>
             </div>
           </div>

           {/* Feedback Status Bar */}
           {aiStatus.type !== 'idle' && (
             <div className={`p-3 rounded-xl border text-xs font-bold animate-in fade-in slide-in-from-top-1 flex items-center gap-2
               ${aiStatus.type === 'loading' ? 'bg-blue-500/10 border-blue-500/20 text-blue-500' : ''}
               ${aiStatus.type === 'success' ? 'bg-green-500/10 border-green-500/20 text-green-500' : ''}
               ${aiStatus.type === 'error' ? 'bg-red-500/10 border-red-500/20 text-red-500' : ''}
             `}>
               {aiStatus.type === 'loading' && <span className="animate-spin text-lg">⚙️</span>}
               {aiStatus.type === 'success' && <span className="text-lg">✅</span>}
               {aiStatus.type === 'error' && <span className="text-lg">⚠️</span>}
               <span>{aiStatus.message}</span>
             </div>
           )}

           <div className="flex gap-2 items-end">
              <div className="relative flex-1 group">
                <textarea 
                  ref={promptRef}
                  value={aiPrompt} 
                  onChange={e => setAiPrompt(e.target.value)} 
                  rows={1}
                  className={`w-full p-3 pr-8 rounded-xl text-[10px] font-medium resize-none overflow-hidden min-h-[42px] focus:ring-2 focus:ring-blue-500/50 outline-none transition-all 
                    ${theme === 'dark' ? 'bg-white/5 border border-white/10 text-white' : 'text-gray-900 bg-white border border-gray-200'}
                    ${useSearch && !aiPrompt && attachedImages.length === 0 ? 'ring-2 ring-red-500/50' : ''}
                  `}
                  placeholder={useSearch ? "TEMA a buscar (ej: 'Sistema Solar')..." : "Instrucción extra (ej: 'Nivel difícil')..."}
                />
                {aiPrompt && (
                  <button 
                    onClick={() => setAiPrompt('')}
                    className="absolute right-2 top-2.5 text-gray-400 hover:text-red-500 transition-colors bg-transparent w-5 h-5 flex items-center justify-center rounded-full text-xs"
                    title="Borrar instrucción"
                  >
                    ✕
                  </button>
                )}
                 {/* Character count for prompt */}
                 <div className="absolute right-3 bottom-1 text-[8px] opacity-20 font-black pointer-events-none group-hover:opacity-40 transition-opacity">
                   {aiPrompt.length}
                 </div>
              </div>

              <button 
                onClick={() => notesFileInputRef.current?.click()} 
                className="p-3 h-[42px] bg-blue-500/10 text-blue-500 border border-blue-500/20 rounded-xl hover:bg-blue-500 hover:text-white transition-all shrink-0 flex items-center gap-2 px-4"
                title="Cargar imágenes (PNG/JPG), texto o PDF"
              >
                <span>📎</span>
                <span className="hidden sm:inline text-[10px] font-black uppercase">Adjuntar</span>
              </button>
              <input type="file" multiple accept="image/*,.txt,.pdf,.md" ref={notesFileInputRef} onChange={handleFileUpload} className="hidden" />
           </div>
        </div>
      </section>

      {/* Lista de Preguntas */}
      <section className="space-y-6 pt-10 border-t border-current/5">
        <div className="flex justify-between items-end px-2">
          <div className="space-y-1">
            <h2 className="text-2xl font-black">Banco Modular</h2>
            <p className="text-[10px] font-black uppercase opacity-40">{questions.length} unidades registradas</p>
          </div>
          {questions.length > 0 && <button onClick={() => setQuestions([])} className="text-red-500 text-[10px] font-black uppercase tracking-widest hover:bg-red-500/10 px-4 py-2 rounded-xl border border-red-500/20">ELIMINAR TODO</button>}
        </div>

        <div className="grid grid-cols-1 gap-4">
          {questions.map((q, idx) => (
            <div key={idx} className={`${cardBg} border p-5 rounded-[32px] relative group hover:border-blue-500/30 transition-all animate-in slide-in-from-left-2 duration-300`}>
               <div className="flex gap-4">
                 <span className="w-10 h-10 rounded-2xl bg-blue-500/10 text-blue-500 flex items-center justify-center font-black text-xs shrink-0">{idx + 1}</span>
                 <div className="flex-1 space-y-4">
                    {/* Image Preview in Editor */}
                    {q.imageUrl && (
                       <div className="w-full max-w-[200px] h-32 rounded-xl overflow-hidden border border-current/10 bg-black/5 relative">
                          <img src={q.imageUrl} alt="Pregunta" className="w-full h-full object-cover" 
                               onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                          <div className="absolute bottom-1 right-1 bg-black/60 text-white text-[9px] px-1.5 rounded">WEB</div>
                       </div>
                    )}
                    <p className="font-bold text-base leading-tight pr-8">{q.pregunta}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                       {q.opciones.map((opt, oIdx) => (
                         <div key={oIdx} className={`p-3 rounded-xl border text-[11px] font-bold ${opt === q.correcta || opt === q.respuesta_correcta ? 'bg-green-500/10 border-green-500/30 text-green-500' : 'bg-current/5 border-transparent opacity-60'}`}>
                           <span className="opacity-30 mr-2">{String.fromCharCode(65 + oIdx)}.</span> {opt}
                         </div>
                       ))}
                    </div>
                 </div>
                 <button onClick={() => setQuestions(prev => prev.filter((_, i) => i !== idx))} className="absolute top-4 right-4 text-red-500 opacity-20 group-hover:opacity-100 p-2 hover:bg-red-500/10 rounded-xl transition-all">🗑</button>
               </div>
            </div>
          ))}
          {questions.length === 0 && (
            <div className="text-center py-20 opacity-20 border-2 border-dashed border-current/10 rounded-[40px] space-y-4">
              <p className="text-6xl">📝</p>
              <p className="font-black uppercase tracking-[0.2em] text-xs">Sin preguntas registradas</p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default EditorView;