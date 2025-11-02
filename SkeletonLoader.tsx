
import React from 'react';

export const SkeletonLoader: React.FC = () => {
    return (
        <div className="p-4 sm:p-6 lg:p-8 h-full animate-pulse" role="status" aria-label="جاري تحميل المحتوى">
            <div className="space-y-6">
                {/* Main Heading */}
                <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-md w-3/4 mb-8"></div>

                {/* Paragraph 1 */}
                <div className="space-y-3">
                    <div className="grid grid-cols-3 gap-4">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-2"></div>
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-1"></div>
                    </div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md w-5/6"></div>
                </div>

                {/* Sub-heading */}
                <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded-md w-1/2 mt-10 mb-6"></div>

                {/* Paragraph 2 */}
                <div className="space-y-3">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md"></div>
                    <div className="grid grid-cols-4 gap-4">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-1"></div>
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-3"></div>
                    </div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md w-4/5"></div>
                </div>
                
                {/* Paragraph 3 */}
                 <div className="space-y-3 pt-6">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md w-11/12"></div>
                    <div className="grid grid-cols-2 gap-4">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-1"></div>
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md col-span-1"></div>
                    </div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-md w-3/4"></div>
                </div>

            </div>
            <span className="sr-only">جاري التحميل...</span>
        </div>
    );
};
