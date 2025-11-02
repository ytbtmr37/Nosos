

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Header } from './components/Header';
import { InputPanel } from './components/InputPanel';
import { OutputPanel } from './components/OutputPanel';
import { formatTextWithGemini, translateHtmlWithGemini } from './services/geminiService';
import { FlashcardCreator } from './components/FlashcardCreator';

const MIN_CHUNK_WORDS = 1000;
const MAX_CHUNK_WORDS = 2000;

const wordCount = (str: string): number => str.trim().split(/\s+/).filter(Boolean).length;

const splitTextIntoChunks = (text: string): string[] => {
    // 1. Edge case for short texts that don't need chunking.
    if (wordCount(text) <= MAX_CHUNK_WORDS) {
        return [text.trim()];
    }

    // 2. Tokenize the text into sentences and paragraph breaks.
    // This creates a flat array of atomic units to build chunks from.
    const units: string[] = [];
    // Split by paragraph breaks, keeping the breaks as delimiters in the array.
    const parts = text.split(/(\n{2,})/g);

    for (const part of parts) {
        if (!part) continue;
        // Check if the part is a paragraph break (e.g., "\n\n").
        if (/^\n{2,}$/.test(part)) {
            units.push(part);
        } else if (part.trim()) {
            // If it's a text block, split it into sentences.
            // The regex captures a sentence and its trailing whitespace.
            const sentences = part.match(/[^.!?؟]+[.!?؟]*\s*/g) || [part];
            units.push(...sentences);
        }
    }

    if (units.length === 0) {
        return [];
    }

    // 3. Group the units into chunks, respecting sentence boundaries.
    const chunks: string[] = [];
    let currentChunk = "";

    for (const unit of units) {
        const potentialChunk = currentChunk + unit;
        
        // If the current chunk is already a decent size (>= MIN_CHUNK_WORDS)
        // and adding the next unit would make it exceed the max size,
        // we finalize the current chunk and start a new one.
        // This is the core logic for splitting at a sentence boundary.
        if (wordCount(currentChunk) >= MIN_CHUNK_WORDS && wordCount(potentialChunk) > MAX_CHUNK_WORDS) {
            chunks.push(currentChunk.trim());
            currentChunk = unit;
        } else {
            // Otherwise, we continue adding units to the current chunk.
            // This allows chunks to grow beyond MAX_CHUNK_WORDS if necessary
            // to avoid starting a new chunk with a very small preceding chunk.
            currentChunk = potentialChunk;
        }
    }

    // 4. Handle the last remaining chunk.
    if (currentChunk.trim()) {
        const lastChunkInArray = chunks.length > 0 ? chunks[chunks.length - 1] : null;

        // If the final chunk is very small, it's better to merge it with the
        // previous one for better context, even if it makes the previous chunk a bit large.
        if (lastChunkInArray && wordCount(currentChunk) < MIN_CHUNK_WORDS / 2) {
             // We allow the merged chunk to be slightly larger than MAX_CHUNK_WORDS (e.g., 20% over)
             // to prioritize keeping the small trailing piece with its context.
            if (wordCount(lastChunkInArray) + wordCount(currentChunk) <= MAX_CHUNK_WORDS * 1.2) {
                chunks[chunks.length - 1] += currentChunk;
            } else {
                // If merging makes it too large, it becomes its own chunk.
                chunks.push(currentChunk.trim());
            }
        } else {
            // If the chunk is substantial enough, add it as-is.
            chunks.push(currentChunk.trim());
        }
    }

    return chunks.filter(c => c.trim().length > 0);
};

const mergeHtmlChunks = (htmlChunks: string[]): string => {
        if (htmlChunks.length < 1) {
            return "";
        }
        
        // Take head from the first chunk
        const firstChunkWithHead = htmlChunks[0];
        const headMatch = firstChunkWithHead.match(/<head>([\s\S]*?)<\/head>/);
        const headContent = headMatch ? headMatch[1] : '<meta charset="UTF-8"><title>Merged Document</title>';

        const bodyContents = htmlChunks.map(chunk => {
            const bodyMatch = chunk.match(/<body[^>]*>([\s\S]*?)<\/body>/);
            // Return the chunk itself if body tags are not found, as a fallback.
            return bodyMatch ? bodyMatch[1] : chunk;
        }).join('\n<hr style="border-top: 1px dashed #ccc; margin: 2rem 0;" />\n');

        const finalHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                ${headContent}
            </head>
            <body>
                ${bodyContents}
            </body>
            </html>
        `;

        return finalHtml.trim();
};

const fileToBase64 = (file: File): Promise<string> => 
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve((reader.result as string).split(',')[1]); // remove data:mime/type;base64,
        reader.onerror = error => reject(error);
    });

const App: React.FC = () => {
    const [inputText, setInputText] = useState<string>('');
    const [formattedText, setFormattedText] = useState<string>('');
    const [textForDiff, setTextForDiff] = useState<string>('');
    const [backgroundColor, setBackgroundColor] = useState<string>('#ffffff');
    const [textColor, setTextColor] = useState<string>('#000000');
    const [appStatus, setAppStatus] = useState<'idle' | 'formatting' | 'translating'>('idle');
    const [error, setError] = useState<string | null>(null);
    const [outputLanguage, setOutputLanguage] = useState<'ar' | 'en'>('ar');
    const [processingStatus, setProcessingStatus] = useState<{current: number; total: number} | null>(null);
    const [processingMode, setProcessingMode] = useState<'quality' | 'speed'>('speed');
    const [fontFamily, setFontFamily] = useState<string>('Tajawal');
    const [lineHeight, setLineHeight] = useState<number>(1.8);
    const [headingColor, setHeadingColor] = useState<string>('#2563eb'); // blue-600
    const [view, setView] = useState<'editor' | 'flashcards'>('editor');
    const [sourceContentForFlashcards, setSourceContentForFlashcards] = useState<string>('');
    const [outputViewMode, setOutputViewMode] = useState<'preview' | 'editor' | 'diff'>('preview');
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [uploadedImages, setUploadedImages] = useState<File[]>([]);


    useEffect(() => {
        const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
        setTheme(initialTheme);
    }, []);

    useEffect(() => {
        if (theme === 'dark') {
            document.documentElement.classList.add('dark');
            setBackgroundColor('#111827'); // gray-900
            setTextColor('#f9fafb'); // gray-50
        } else {
            document.documentElement.classList.remove('dark');
            setBackgroundColor('#ffffff');
            setTextColor('#000000'); 
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    const handleToggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    };


    const handleClearText = useCallback(() => {
        setInputText('');
        setFormattedText('');
        setTextForDiff('');
        setError(null);
        setUploadedImages([]);
    }, []);

    const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setInputText(e.target.value);
    }, []);
    
    const handleFormattedTextChange = useCallback((newHtml: string) => {
        setFormattedText(newHtml);
    }, []);

    const handleImageUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files);
            setUploadedImages(prevImages => {
                // Prevent duplicates
                const existingNames = new Set(prevImages.map(f => f.name));
                const filteredNewFiles = newFiles.filter(f => !existingNames.has(f.name));
                return [...prevImages, ...filteredNewFiles];
            });
            // Reset file input to allow re-uploading the same file if removed
            e.target.value = '';
        }
    }, []);

    const handleRemoveImage = useCallback((imageName: string) => {
        setUploadedImages(prevImages => prevImages.filter(f => f.name !== imageName));
    }, []);


    const handleFormat = useCallback(async () => {
        if (!inputText.trim()) {
            setFormattedText('');
            setTextForDiff('');
            return;
        }
        
        setAppStatus('formatting');
        setError(null);
        setFormattedText('');
        setProcessingStatus(null);
        setTextForDiff(inputText);
        setOutputViewMode('preview');
        
        try {
            const imageParts = await Promise.all(
                uploadedImages.map(async (file) => ({
                    name: file.name,
                    mimeType: file.type,
                    data: await fileToBase64(file),
                }))
            );

            const styleOptions = { fontFamily, lineHeight, headingColor };
            const textChunks = splitTextIntoChunks(inputText);
            const isMultiChunk = textChunks.length > 1;

            if (isMultiChunk) {
                const allFormattedChunks: string[] = [];
                setProcessingStatus({ current: 1, total: textChunks.length });
                
                for (let i = 0; i < textChunks.length; i++) {
                    const chunkToProcess = textChunks[i];
                    setProcessingStatus({ current: i + 1, total: textChunks.length });
                    
                    let chunkResult = '';
                    const stream = formatTextWithGemini(chunkToProcess, imageParts, backgroundColor, textColor, outputLanguage, processingMode, styleOptions);
                    for await (const chunk of stream) {
                        chunkResult += chunk;
                    }
                    allFormattedChunks.push(chunkResult);
                }
                
                const finalHtml = mergeHtmlChunks(allFormattedChunks);
                setFormattedText(finalHtml);

            } else {
                // Single chunk logic with streaming to UI
                let finalResult = '';
                const stream = formatTextWithGemini(inputText, imageParts, backgroundColor, textColor, outputLanguage, processingMode, styleOptions);
                for await (const chunk of stream) {
                    finalResult += chunk;
                    setFormattedText(finalResult);
                }
            }
// FIX: The original error 'Property 'name' does not exist on type 'unknown'' on line 196 was likely due to directly accessing a property on the `catch` parameter without a type guard. The `instanceof Error` check correctly handles this. I've standardized the variable name to `error` for better readability and removed the now-obsolete "FIX" comment.
        } catch (error) {
            if (error instanceof Error) {
                setError(error.message);
            } else {
                setError('حدث خطأ غير متوقع.');
            }
        } finally {
            setAppStatus('idle');
            setProcessingStatus(null);
        }
    }, [inputText, uploadedImages, backgroundColor, textColor, outputLanguage, processingMode, fontFamily, lineHeight, headingColor]);

    const handleTranslate = useCallback(async () => {
        if (!formattedText) return;
        const targetLanguage = outputLanguage === 'ar' ? 'en' : 'ar';
        const originalFormattedText = formattedText; // Store the text to be translated.
    
        setAppStatus('translating');
        setError(null);
        setFormattedText(''); // Clear the display for the new stream.
    
        try {
            let translatedResult = '';
            const stream = translateHtmlWithGemini(originalFormattedText, targetLanguage); // Use the stored text
            for await (const chunk of stream) {
                translatedResult += chunk;
                setFormattedText(translatedResult);
            }
            setOutputLanguage(targetLanguage);
        } catch (error) {
            // In case of error, restore the pre-translation content.
            setFormattedText(originalFormattedText);
            if (error instanceof Error) {
                setError(error.message);
            } else {
                setError('حدث خطأ غير متوقع أثناء الترجمة.');
            }
        } finally {
            setAppStatus('idle');
        }
    }, [formattedText, outputLanguage]);

    const handleCreateFlashcardsFromOutput = useCallback(() => {
        if (formattedText) {
            setSourceContentForFlashcards(formattedText);
            setView('flashcards');
        }
    }, [formattedText]);
    
    const handleCreateFlashcardsFromInput = useCallback(() => {
        if (inputText) {
            setSourceContentForFlashcards(inputText);
            setView('flashcards');
        }
    }, [inputText]);
    
    const isLoading = appStatus === 'formatting';
    const isTranslating = appStatus === 'translating';

    return (
        <div className="min-h-screen bg-white dark:bg-gray-900 text-black dark:text-gray-200 font-sans p-4 sm:p-6 lg:p-8 transition-colors duration-300">
            <div className="max-w-7xl mx-auto">
                <Header theme={theme} onToggleTheme={handleToggleTheme} />
                <main className="mt-8">
                    {view === 'editor' ? (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <InputPanel
                                inputText={inputText}
                                onInputChange={handleInputChange}
                                onFormat={handleFormat}
                                onClearText={handleClearText}
                                backgroundColor={backgroundColor}
                                onBackgroundColorChange={setBackgroundColor}
                                textColor={textColor}
                                onTextColorChange={setTextColor}
                                isLoading={isLoading}
                                onCreateFlashcards={handleCreateFlashcardsFromInput}
                                processingStatus={processingStatus}
                                outputLanguage={outputLanguage}
                                onOutputLanguageChange={setOutputLanguage}
                                processingMode={processingMode}
                                onProcessingModeChange={setProcessingMode}
                                fontFamily={fontFamily}
                                onFontFamilyChange={setFontFamily}
                                lineHeight={lineHeight}
                                onLineHeightChange={setLineHeight}
                                headingColor={headingColor}
                                onHeadingColorChange={setHeadingColor}
                                uploadedImages={uploadedImages}
                                onImageUpload={handleImageUpload}
                                onRemoveImage={handleRemoveImage}
                            />
                            <OutputPanel
                                formattedText={formattedText}
                                onFormattedTextChange={handleFormattedTextChange}
                                isLoading={isLoading}
                                isTranslating={isTranslating}
                                processingStatus={processingStatus}
                                error={error}
                                outputLanguage={outputLanguage}
                                onTranslate={handleTranslate}
                                onCreateFlashcards={handleCreateFlashcardsFromOutput}
                                outputViewMode={outputViewMode}
                                onOutputViewModeChange={setOutputViewMode}
                                originalInputText={textForDiff}
                            />
                        </div>
                    ) : (
                        <FlashcardCreator
                            sourceContent={sourceContentForFlashcards}
                            onBack={() => {
                                setView('editor');
                                setSourceContentForFlashcards('');
                            }}
                        />
                    )}
                </main>
                <footer className="text-center mt-12 py-4 border-t border-gray-200 dark:border-gray-700">
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                        أنشئ هذا الموقع بواسطة عمر ابراهيم
                    </p>
                </footer>
            </div>
        </div>
    );
};

export default App;