
import React, { useState, useEffect, useRef } from 'react';
import { ClipboardIcon } from './icons/ClipboardIcon';
import { CheckIcon } from './icons/CheckIcon';
import { DownloadIcon } from './icons/DownloadIcon';
import { TranslateIcon } from './icons/TranslateIcon';
import { FlashcardIcon } from './icons/FlashcardIcon';
import { EyeIcon } from './icons/EyeIcon';
import { CodeIcon } from './icons/CodeIcon';
import { DocumentTextIcon } from './icons/DocumentTextIcon';
import { PrinterIcon } from './icons/PrinterIcon';
import { ChangesIcon } from './icons/ChangesIcon';
import { DiffViewer } from './DiffViewer';
import { WordIcon } from './icons/WordIcon';
import { SkeletonLoader } from './SkeletonLoader';

// Declare the function from the global script
declare const htmlToDocx: any;


interface OutputPanelProps {
    formattedText: string;
    onFormattedTextChange: (html: string) => void;
    isLoading: boolean;
    isTranslating: boolean;
    processingStatus: {current: number; total: number} | null;
    error: string | null;
    outputLanguage: 'ar' | 'en';
    onTranslate: () => void;
    onCreateFlashcards: () => void;
    outputViewMode: 'preview' | 'editor' | 'diff';
    onOutputViewModeChange: (mode: 'preview' | 'editor' | 'diff') => void;
    originalInputText: string;
}

const extractTextFromHtml = (html: string): string => {
    if (typeof document === 'undefined') return '';
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    tempDiv.querySelectorAll('style, script').forEach(el => el.remove());
    // Try to get text from body first to be more accurate
    const body = tempDiv.querySelector('body');
    const sourceElement = body || tempDiv;
    return sourceElement.textContent || sourceElement.innerText || '';
};

export const OutputPanel: React.FC<OutputPanelProps> = ({ 
    formattedText,
    onFormattedTextChange,
    isLoading,
    isTranslating,
    processingStatus, 
    error, 
    outputLanguage,
    onTranslate,
    onCreateFlashcards,
    outputViewMode,
    onOutputViewModeChange,
    originalInputText
}) => {
    const [isCopied, setIsCopied] = useState(false);
    const iframeRef = useRef<HTMLIFrameElement>(null);

    useEffect(() => {
        if (isCopied) {
            const timer = setTimeout(() => {
                setIsCopied(false);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [isCopied]);

    // This effect handles making the iframe editable and listening for user input
    useEffect(() => {
        const iframe = iframeRef.current;
        if (!iframe) return;

        let doc: Document | null = null;
        let debounceTimeout: number;

        const handleInput = () => {
            clearTimeout(debounceTimeout);
            debounceTimeout = window.setTimeout(() => {
                if (doc?.documentElement) {
                    onFormattedTextChange(doc.documentElement.outerHTML);
                }
            }, 300);
        };
        
        // Use a custom property on the iframe to store the listener, making it easy to remove
        const getStoredListener = () => (iframe as any).__handleInput;
        const setStoredListener = (listener: (() => void) | null) => { (iframe as any).__handleInput = listener; };


        const cleanup = () => {
            const listener = getStoredListener();
            if (doc?.body && listener) {
                doc.body.removeEventListener('input', listener);
            }
            if (doc?.body) {
                doc.body.contentEditable = 'false';
            }
            clearTimeout(debounceTimeout);
        };

        const handleLoad = () => {
            cleanup(); // Clean up previous listeners if it reloads
            doc = iframe.contentDocument;
            if (!doc) return;

            if (outputViewMode === 'preview') {
                doc.body.contentEditable = 'true';

                const style = doc.createElement('style');
                style.textContent = `
                    body[contenteditable="true"]:focus-within {
                        outline: 2px solid #2563eb !important;
                        outline-offset: -2px;
                    }
                `;
                doc.head.appendChild(style);
                
                doc.body.addEventListener('input', handleInput);
                setStoredListener(handleInput);
            } else {
                 doc.body.contentEditable = 'false';
            }
        };

        iframe.addEventListener('load', handleLoad);
        return () => {
            iframe.removeEventListener('load', handleLoad);
            cleanup();
        };
    }, [onFormattedTextChange, outputViewMode]);

    // This effect syncs external changes (e.g., from Gemini) to the iframe's srcdoc,
    // only updating when necessary to avoid breaking the user's editing session.
    useEffect(() => {
        const iframe = iframeRef.current;
        if (!iframe) return;

        const currentIframeHtml = iframe.contentDocument?.documentElement?.outerHTML;
        
        // Update srcdoc only when the prop is different from the iframe's current content.
        // This is the key to preventing the update loop from user input.
        if (formattedText && currentIframeHtml !== formattedText) {
            iframe.srcdoc = formattedText;
        } else if (!formattedText && (currentIframeHtml || iframe.contentDocument?.body?.innerHTML)) {
             iframe.srcdoc = 'about:blank';
        }
    }, [formattedText]);


    const handleCopy = () => {
        if (formattedText) {
            navigator.clipboard.writeText(formattedText);
            setIsCopied(true);
        }
    };

    const handleDownload = () => {
        if (formattedText) {
            const blob = new Blob([formattedText], { type: 'text/html' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `page_${outputLanguage}.html`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    const handleDownloadDocx = async () => {
        if (formattedText && typeof htmlToDocx !== 'undefined') {
            const fileBuffer = await htmlToDocx(formattedText, null, {
                table: { row: { cantSplit: true } },
                footer: true,
                pageNumber: true,
            });

            const blob = new Blob([fileBuffer], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `page_${outputLanguage}.docx`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    const handleDownloadTxt = () => {
        if (formattedText) {
            const plainText = extractTextFromHtml(formattedText);
            const blob = new Blob([plainText], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `page_${outputLanguage}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }
    };

    const handlePrint = () => {
        const iframe = iframeRef.current;
        if (iframe?.contentWindow) {
            iframe.contentWindow.focus(); // Focus is needed for some browsers to work properly.
            iframe.contentWindow.print();
        }
    };

    const renderContent = () => {
        if (error) {
            return <div className="p-4 text-red-800 bg-red-100 rounded-md dark:bg-red-900/50 dark:text-red-300">{error}</div>;
        }

        if (isLoading && !formattedText) {
            return <SkeletonLoader />;
        }
        
        if (outputViewMode === 'preview') {
            if (!formattedText && !isLoading) {
                 return (
                    <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
                        <p>ستظهر معاينة صفحة الـ HTML هنا</p>
                    </div>
                );
            }
            return (
                 <iframe
                    ref={iframeRef}
                    title="معاينة HTML"
                    className="w-full h-full border-0"
                    // srcDoc is now managed by useEffect to prevent re-renders on user input
                />
            );
        }

        if (outputViewMode === 'editor') {
            return (
                <textarea
                    value={formattedText}
                    onChange={(e) => onFormattedTextChange(e.target.value)}
                    placeholder="سيظهر كود HTML هنا..."
                    className="w-full h-full p-4 bg-white text-black font-mono resize-none focus:outline-none rounded-lg placeholder-gray-400 dark:bg-gray-900 dark:text-gray-200 dark:placeholder-gray-500"
                    spellCheck="false"
                    aria-label="HTML Code Editor"
                    dir="ltr"
                />
            );
        }
        
        if (outputViewMode === 'diff') {
            if (!originalInputText && !formattedText) {
                 return (
                    <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
                        <p>قم بإنشاء صفحة لعرض التغييرات.</p>
                    </div>
                );
            }
            return (
                <DiffViewer 
                    originalText={originalInputText} 
                    newText={extractTextFromHtml(formattedText)}
                />
            );
        }

        // Fallback for initial state
        return (
            <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
                <p>ستظهر معاينة صفحة الـ HTML هنا</p>
            </div>
        );
    };

    return (
        <div className="flex flex-col h-full">
            <div className="flex justify-between items-center mb-3">
                <div className="flex items-center gap-2" role="group" aria-label="Output View Mode">
                    <button
                        onClick={() => onOutputViewModeChange('preview')}
                        className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 ${
                            outputViewMode === 'preview'
                                ? 'bg-blue-600 text-white dark:bg-blue-500'
                                : 'text-blue-600 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:text-blue-400 dark:hover:bg-gray-600'
                        }`}
                        aria-pressed={outputViewMode === 'preview'}
                    >
                        <EyeIcon />
                        <span>معاينة</span>
                    </button>
                    <button
                        onClick={() => onOutputViewModeChange('editor')}
                        className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 ${
                            outputViewMode === 'editor'
                                ? 'bg-blue-600 text-white dark:bg-blue-500'
                                : 'text-blue-600 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:text-blue-400 dark:hover:bg-gray-600'
                        }`}
                         aria-pressed={outputViewMode === 'editor'}
                    >
                        <CodeIcon />
                        <span>المحرر</span>
                    </button>
                    <button
                        onClick={() => onOutputViewModeChange('diff')}
                        disabled={!formattedText && !error}
                        className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed ${
                            outputViewMode === 'diff'
                                ? 'bg-blue-600 text-white dark:bg-blue-500'
                                : 'text-blue-600 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:text-blue-400 dark:hover:bg-gray-600'
                        }`}
                         aria-pressed={outputViewMode === 'diff'}
                    >
                        <ChangesIcon />
                        <span>التغييرات</span>
                    </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-end">
                    {formattedText && !error && (
                        <>
                            <button
                                onClick={onCreateFlashcards}
                                disabled={isTranslating || isLoading}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-purple-600 bg-purple-100 rounded-md hover:bg-purple-200 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-purple-500 dark:bg-gray-700 dark:text-purple-400 dark:hover:bg-gray-600 dark:disabled:bg-gray-800 dark:disabled:text-gray-500"
                                title="إنشاء بطاقات تعليمية من هذا المحتوى"
                            >
                                <FlashcardIcon />
                                <span>إنشاء بطاقات</span>
                            </button>
                            <button
                                onClick={onTranslate}
                                disabled={isTranslating || isLoading}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 bg-indigo-100 rounded-md hover:bg-indigo-200 disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-indigo-500 dark:bg-gray-700 dark:text-indigo-400 dark:hover:bg-gray-600 dark:disabled:bg-gray-800 dark:disabled:text-gray-500"
                                title={`Translate to ${outputLanguage === 'ar' ? 'English' : 'Arabic'}`}
                            >
                                {isTranslating ? (
                                    <>
                                        <svg className="animate-spin -ml-1 h-5 w-5 text-indigo-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        <span>جاري الترجمة...</span>
                                    </>
                                ) : (
                                    <>
                                        <TranslateIcon />
                                        <span>{`ترجمة إلى ${outputLanguage === 'ar' ? 'English' : 'العربية'}`}</span>
                                    </>
                                )}
                            </button>
                             <button
                                onClick={handleDownloadDocx}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                                title="تحميل كملف Word"
                            >
                                <WordIcon />
                                تحميل Word
                            </button>
                            <button
                                onClick={handleDownload}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                                title="تحميل ملف HTML"
                            >
                                <DownloadIcon />
                                تحميل HTML
                            </button>
                            <button
                                onClick={handleDownloadTxt}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                                title="تحميل كملف نصي"
                            >
                                <DocumentTextIcon />
                                تحميل TXT
                            </button>
                             <button
                                onClick={handlePrint}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                                title="طباعة الصفحة"
                            >
                                <PrinterIcon />
                                طباعة
                            </button>
                            <button
                                onClick={handleCopy}
                                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-50 dark:focus:ring-offset-gray-900 focus:ring-blue-500 dark:bg-gray-700 dark:text-gray-300 dark:hover:bg-gray-600"
                                title="نسخ كود HTML"
                            >
                                {isCopied ? <CheckIcon /> : <ClipboardIcon />}
                                {isCopied ? 'تم النسخ!' : 'نسخ الكود'}
                            </button>
                        </>
                    )}
                </div>
            </div>
            <div className="flex-grow bg-white rounded-lg border border-gray-200 shadow-lg min-h-[448px] overflow-hidden dark:bg-gray-800 dark:border-gray-700">
                {renderContent()}
            </div>
        </div>
    );
};
