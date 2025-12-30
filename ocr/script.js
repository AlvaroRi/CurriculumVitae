document.addEventListener('DOMContentLoaded', () => {
    // Habilitar el botón de procesamiento solo si se selecciona una imagen
    document.getElementById('imageInput').addEventListener('change', (event) => {
        document.getElementById('processButton').disabled = event.target.files.length === 0;
    });
});

// 1. Función para Leer la Imagen y realizar OCR
async function processImage() {
    const imageInput = document.getElementById('imageInput');
    const imageFile = imageInput.files[0];
    const ocrOutput = document.getElementById('ocrOutput');
    const progressStatus = document.getElementById('progressStatus');
    const processButton = document.getElementById('processButton');

    if (!imageFile) {
        alert("Por favor, seleccione una imagen primero.");
        return;
    }

    // Deshabilitar botón durante el proceso
    processButton.disabled = true;
    progressStatus.textContent = 'Iniciando OCR...';

    try {
        const { data: { text } } = await Tesseract.recognize(
            imageFile,
            'spa+eng', // Soporte para español e inglés
            { 
                logger: m => {
                    // Muestra el progreso en la interfaz
                    if (m.status === 'recognizing text' || m.status === 'loading language traineddata') {
                        progressStatus.textContent = `Estado: ${m.status.toUpperCase()} - ${(m.progress * 100).toFixed(0)}%`;
                    } else {
                        progressStatus.textContent = `Estado: ${m.status.toUpperCase()}`;
                    }
                }
            }
        );

        // Muestra el texto extraído
        ocrOutput.textContent = text.trim();
        progressStatus.textContent = 'OCR Completado.';

        // Llenar automáticamente las áreas de Titulo y Descripción (esto es un *ejemplo* de cómo el desarrollador podría dividir el texto. La división real depende del layout de la imagen.)
        // **NOTA:** La división real de la imagen en 'título' y 'descripción' requiere análisis de coordenadas o un modelo más avanzado. Aquí se usa el texto completo como base.
        const firstLine = text.trim().split('\n')[0] || '';
        const restOfText = text.trim().substring(firstLine.length).trim();

        document.getElementById('titulo').value = firstLine;
        document.getElementById('descripcion').value = restOfText;

    } catch (error) {
        ocrOutput.textContent = `Error en OCR: ${error.message}`;
        progressStatus.textContent = 'Error durante el OCR.';
    } finally {
        processButton.disabled = false;
    }
}

/**
 * Normaliza una cadena de texto para la comparación.
 * - Convierte a minúsculas
 * - Elimina puntuación
 * - Divide en palabras (tokens)
 * @param {string} text - El texto a normalizar.
 * @returns {string[]} Un array de palabras normalizadas.
 */
function normalizeText(text) {
    if (!text) return [];
    return text.toLowerCase()
               .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g,"") // Eliminar puntuación
               .replace(/\s{2,}/g," ") // Reemplazar múltiples espacios con uno solo
               .trim()
               .split(/\s+/) // Dividir por espacios
               .filter(word => word.length > 2); // Excluir palabras muy cortas
}

// 2, 3 y 4. Función para Comparar las Secciones y Analizar Sinónimos (Palabras Comunes)
function compareText() {
    const tituloText = document.getElementById('titulo').value;
    const descripcionText = document.getElementById('descripcion').value;
    const percentageSpan = document.getElementById('percentage');
    const resultDiv = document.getElementById('similarityResult');

    if (!tituloText.trim() || !descripcionText.trim()) {
        alert("Ambas secciones (Título y Descripción) deben contener texto para comparar.");
        return;
    }

    const titleWords = normalizeText(tituloText);
    const descriptionWords = normalizeText(descripcionText);

    // Conjunto de palabras únicas en el título para una búsqueda eficiente
    const uniqueTitleWords = new Set(titleWords);
    
    // Total de palabras únicas combinadas (para el denominador de la métrica Jaccard)
    const allWords = new Set([...titleWords, ...descriptionWords]);
    const totalWords = allWords.size;
    
    // Contar la intersección (palabras que "empatan" o son "match")
    // Esta es nuestra implementación simple de 'sinónimos/palabras clave' compartidas.
    let sharedWordCount = 0;
    for (const word of uniqueTitleWords) {
        if (descriptionWords.includes(word)) {
            sharedWordCount++;
        }
    }

    // Métrica de Similitud Jaccard simple: Intersección / Unión
    let similarity = (sharedWordCount / totalWords) || 0;
    
    // Factor de penalización por longitud de texto (si el título es muy corto, la similitud es más crítica)
    // Esto es un ajuste heurístico como desarrollador experto.
    if (titleWords.length < 5 && similarity < 1) {
        // Reducir la similitud si el título es muy corto y no hay un match perfecto.
        similarity *= 0.9; 
    }

    const percentage = Math.round(similarity * 100);

    // Lógica para asignar color y porcentaje
    let colorClass = 'red';
    if (percentage === 100) {
        colorClass = 'green';
    } else if (percentage >= 85) {
        colorClass = 'yellow';
    }

    // Mostrar el resultado
    percentageSpan.textContent = `${percentage}%`;
    resultDiv.className = 'comparison-result'; // Limpiar clases anteriores
    percentageSpan.className = colorClass;
}