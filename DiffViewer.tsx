
import React, { useMemo } from 'react';

type DiffResult = {
    value: string;
    added?: boolean;
    removed?: boolean;
};

// Simple word-based diff using Longest Common Subsequence algorithm
const diffWords = (oldStr: string, newStr: string): DiffResult[] => {
    const oldWords = oldStr.trim().split(/(\s+)/);
    const newWords = newStr.trim().split(/(\s+)/);
    
    const dp = Array(oldWords.length + 1).fill(null).map(() => Array(newWords.length + 1).fill(0));

    for (let i = 1; i <= oldWords.length; i++) {
        for (let j = 1; j <= newWords.length; j++) {
            if (oldWords[i - 1] === newWords[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1] + 1;
            } else {
                dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
            }
        }
    }

    const result: DiffResult[] = [];
    let i = oldWords.length;
    let j = newWords.length;

    while (i > 0 || j > 0) {
        if (i > 0 && j > 0 && oldWords[i - 1] === newWords[j - 1]) {
            result.unshift({ value: oldWords[i - 1] });
            i--;
            j--;
        } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
            result.unshift({ value: newWords[j - 1], added: true });
            j--;
        } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
            result.unshift({ value: oldWords[i - 1], removed: true });
            i--;
        } else {
            break;
        }
    }
    return result;
};


interface DiffViewerProps {
    originalText: string;
    newText: string;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({ originalText, newText }) => {
    const diffResult = useMemo(() => diffWords(originalText, newText), [originalText, newText]);
    
    const hasChanges = diffResult.some(part => part.added || part.removed);

    return (
        <div className="p-4 sm:p-6 h-full overflow-y-auto bg-white dark:bg-gray-900 text-black dark:text-gray-200">
            <div className="flex items-center gap-4 mb-4 pb-2 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-900 z-10">
                <h3 className="text-lg font-semibold">ملخص التغييرات</h3>
                <div className="flex items-center gap-x-4 text-sm">
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded bg-green-100 dark:bg-green-900/50 border border-green-300 dark:border-green-700"></span>
                        <span className="text-gray-600 dark:text-gray-400">إضافة</span>
                    </span>
                    <span className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded bg-red-100 dark:bg-red-900/50 border border-red-300 dark:border-red-700"></span>
                        <span className="text-gray-600 dark:text-gray-400">إزالة</span>
                    </span>
                </div>
            </div>

            {!hasChanges ? (
                <div className="flex flex-col items-center justify-center h-full text-center">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-16 w-16 text-green-500 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-xl font-semibold text-gray-800 dark:text-gray-200">لا توجد تغييرات في المحتوى!</p>
                    <p className="text-gray-500 dark:text-gray-400 mt-2">لقد التزم الذكاء الاصطناعي بالقواعد وقام بتنسيق النص الخاص بك دون تعديل أي كلمات.</p>
                </div>
            ) : (
                <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed" style={{ direction: 'rtl' }}>
                    {diffResult.map((part, index) => {
                        if (part.added) {
                            return <span key={index} className="bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300 rounded px-1">{part.value}</span>;
                        }
                        if (part.removed) {
                            return <span key={index} className="bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-300 rounded px-1 line-through">{part.value}</span>;
                        }
                        return <span key={index}>{part.value}</span>;
                    })}
                </pre>
            )}
        </div>
    );
};
