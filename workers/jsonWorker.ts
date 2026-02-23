
// This file will be loaded via Blob to bypass external file issues in some environments
export const workerCode = `
self.onmessage = function(event) {
    const { text } = event.data;
    let questions = [];

    try {
        const parsedData = JSON.parse(text);
        let questionsArray = Array.isArray(parsedData) ? parsedData : (parsedData.preguntas || []);
        
        questions = questionsArray.map(item => {
            const pregunta = (item.pregunta || item.question || '').toString().trim();
            const rawOpciones = item.opciones || item.options;
            let opciones = [];
            let correcta = (item.correcta || item.respuesta_correcta || item.correct || '').toString().trim();
            // Capture image URL if present
            const imageUrl = item.imageUrl || item.image_url || item.imagen || undefined;

            if (Array.isArray(rawOpciones)) {
                opciones = rawOpciones.map(o => o.toString().trim());
            } else if (typeof rawOpciones === 'object') {
                opciones = Object.values(rawOpciones).map(v => v.toString().trim());
                if (rawOpciones[correcta]) correcta = rawOpciones[correcta];
            }

            return { pregunta, opciones: Array.from(new Set(opciones)), correcta, respuesta_correcta: correcta, imageUrl };
        });
    } catch (e) {
        const lines = text.split('\\n').map(l => l.trim()).filter(l => l.length > 0);
        for (const line of lines) {
            const parts = line.split('|').map(p => p.trim()).filter(Boolean);
            if (parts.length >= 2) {
                const pregunta = parts[0];
                const correcta = parts[parts.length - 1];
                const opciones = Array.from(new Set(parts.slice(1)));
                questions.push({ pregunta, opciones, correcta, respuesta_correcta: correcta });
            }
        }
    }
    self.postMessage({ questions });
};
`;
