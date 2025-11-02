import { GoogleGenAI, HarmCategory, HarmBlockThreshold, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });

const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_NONE,
  },
];

interface StyleOptions {
    fontFamily: string;
    lineHeight: number;
    headingColor: string;
}

interface ImagePart {
    name: string;
    mimeType: string;
    data: string;
}

const fonts: { [key: string]: { name: string; googleFont: string } } = {
    'Traditional Arabic': { name: 'Amiri', googleFont: 'Amiri:wght@400;700' },
    'Tajawal': { name: 'Tajawal', googleFont: 'Tajawal:wght@400;500;700' },
    'Cairo': { name: 'Cairo', googleFont: 'Cairo:wght@400;500;700' },
    'Noto Sans Arabic': { name: 'Noto Sans Arabic', googleFont: 'Noto+Sans+Arabic:wght@400;500;700' },
    'Noto Naskh Arabic': { name: 'Noto Naskh Arabic', googleFont: 'Noto+Naskh+Arabic:wght@400;500;700' },
    'IBM Plex Sans Arabic': { name: 'IBM Plex Sans Arabic', googleFont: 'IBM+Plex+Sans+Arabic:wght@400;500;700' },
    'Almarai': { name: 'Almarai', googleFont: 'Almarai:wght@400;700' },
    'Markazi Text': { name: 'Markazi Text', googleFont: 'Markazi+Text:wght@400;500;700' },
};


const createFormatPrompt = (backgroundColor: string, textColor: string, outputLanguage: 'ar' | 'en', styleOptions: StyleOptions, hasImages: boolean) => {
    const selectedFont = fonts[styleOptions.fontFamily] || fonts['Traditional Arabic'];
    const fontLink = selectedFont.googleFont.replace(/\s/g, '+');
    
    const imageInstruction = hasImages ? `
**Image Integration:** The user has provided images. Their input text will contain placeholders like \`[image: filename.jpg]\`. You **MUST** find these placeholders and replace them with a complete HTML structure for the corresponding image.
    *   The structure **must** be: \`<figure class="image-container"><img src="..." alt="..."><figcaption>...</figcaption></figure>\`.
    *   For the \`src\`, you will receive image data directly. You just need to reference it. The final HTML should have the image embedded.
    *   **CRITICAL FOR ACCESSIBILITY:** You **MUST** generate a descriptive \`alt\` text for each image based on its content. The alt text should describe what is in the image.
    *   For the \`<figcaption>\`, use the image's filename as a simple caption, or create a more descriptive one if the context allows.
` : '';

    return `
Your task is to convert unstructured text into a complete, well-structured, and standards-compliant HTML document. You must follow these rules precisely.

**CRITICAL RULES - YOU MUST FOLLOW THESE:**
**ABSOLUTE CONTENT INTEGRITY:** This is your most important rule. You are strictly forbidden from altering the user's text content. You **MUST NOT** summarize, rephrase, add any new words, or delete any original words. The final visible text in the HTML body must be an exact, word-for-word copy of the input text, only with HTML tags added for structure and emphasis. The final word count must be identical to the input. Any change to the user's original wording is a failure and will be penalized.

**Language & Translation:** The final HTML's visible text **must** be in **${outputLanguage}**.
    *   If the input text's language is different from **${outputLanguage}**, you **must** translate it accurately.
    *   If the input text is already in **${outputLanguage}**, you **must** use the text as-is, without any modification or rephrasing.

**HTML Structure & Emphasis:** You must analyze the text to identify its semantic structure and add appropriate emphasis.
    *   **Emphasis:** To improve readability and highlight key information, you **must** identify important terms, concepts, or key phrases within the text and wrap them in \`<strong>\` tags. This is a critical step.
    *   **Markdown Conversion:** Recognize and convert common Markdown syntax into semantic HTML tags:
        *   Headings: \`# Heading 1\` -> \`<h1>Heading 1</h1>\`, \`## Heading 2\` -> \`<h2>Heading 2</h2>\`, etc.
        *   Bold: \`**bold text**\` -> \`<strong>bold text</strong>\` (This should also be used for emphasis).
        *   Italics: \`*italic text*\` -> \`<em>italic text</em>\`
        *   Unordered Lists: Lines starting with \`*\`, \`-\`, or \`+\` should be converted into \`<ul>\` and \`<li>\` tags.
        *   Ordered Lists: Lines starting with \`1.\`, \`2.\`, etc., should be converted into \`<ol>\` and \`<li>\` tags.
        *   Paragraphs: Separate blocks of text with \`<p>\` tags.
    *   Do **NOT** use any inline style attributes for formatting. Use semantic tags only.

**Mathematical Formulas (LaTeX):** You must correctly handle mathematical formulas.
    *   Recognize LaTeX formulas. Display (block) formulas are enclosed in \`$$...$$\`. Inline formulas are enclosed in \`\\(...\\)\`.
    *   You **MUST** preserve the original formula code exactly as it is. Do **NOT** try to convert it to plain text or any other format.
    *   **CRITICAL:** Do **NOT** attempt to translate *any* part of the LaTeX code, even if the target language is different. Mathematical notation is universal.
    *   Display formulas (\`$$...$$\`) must be placed on their own line, outside of any \`<p>\` tags, to ensure they render correctly as block elements.
    *   Inline formulas (\`\\(...\\)\`) must remain inside their containing paragraphs.
${imageInstruction}
**Page Template:** You **must** use the exact \`<head>\` section provided below. This \`<head>\` **includes the required KaTeX library** and an auto-render script to render formulas. Insert the user's content within the \`<body>\` tags.
---
**REQUIRED \`<head>\` TEMPLATE:**
\`\`\`html
<head>
    <meta charset="UTF-8">
    <title>Formatted Document</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=${fontLink}&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css" crossorigin="anonymous">
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.js" crossorigin="anonymous"></script>
    <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/contrib/auto-render.min.js" onload="renderMathInElement(document.body);" crossorigin="anonymous"></script>
    <style>
        body {
            font-family: '${selectedFont.name}', sans-serif;
            line-height: ${styleOptions.lineHeight};
            padding: 2rem 4rem;
            color: ${textColor};
            background-color: ${backgroundColor};
            direction: ${outputLanguage === 'ar' ? 'rtl' : 'ltr'};
        }
        h1, h2, h3, h4, h5, h6 {
            font-family: '${selectedFont.name}', sans-serif;
            color: ${styleOptions.headingColor};
            font-weight: 700;
            margin-top: 2.5rem;
            margin-bottom: 1.25rem;
            line-height: 1.3;
        }
        h1 {
            font-size: 2.8em;
            border-bottom: 3px solid ${styleOptions.headingColor};
            padding-bottom: 0.5rem;
            margin-bottom: 2rem;
        }
        h2 { font-size: 2.2em; }
        h3 { font-size: 1.7em; }
        p { margin-bottom: 1.2rem; font-size: 1.1em; }
        ul, ol { padding-inline-start: 2rem; margin-bottom: 1.2rem; }
        li { margin-bottom: 0.6rem; }
        strong { color: ${styleOptions.headingColor}; font-weight: 700; }
        table { width: 100%; border-collapse: collapse; margin-bottom: 1.5rem; }
        th, td { border: 1px solid #ddd; padding: 10px; text-align: start; }
        th { background-color: #f7f7f7; }
        /* Comprehensive fix for bidirectional (Bidi) formula rendering */
        .katex, .katex-display {
            direction: ltr; /* Forces the container to be LTR, fixing symbols and English formulas */
            unicode-bidi: isolate; /* Isolates the content, allowing internal RTL text (like Arabic) to render correctly */
            text-align: initial; /* Prevents page direction from affecting formula alignment */
        }
        ${hasImages ? `figure.image-container { margin: 2rem auto; text-align: center; max-width: 80%; } img { max-width: 100%; height: auto; border-radius: 8px; box-shadow: 0 4px 8px rgba(0,0,0,0.1); } figcaption { margin-top: 0.75rem; font-size: 0.9em; color: ${textColor === '#000000' ? '#555' : '#aaa'}; font-style: italic; }` : ''}
    </style>
</head>
\`\`\`
---
**Final Output Rule:** Your response **must** be only the raw HTML code, starting with \`<!DOCTYPE html>\`. Do **NOT** include any explanations or markdown fences.

Now, process the following text:
`;
}
export async function* formatTextWithGemini(
    text: string, 
    images: ImagePart[],
    backgroundColor: string, 
    textColor: string, 
    outputLanguage: 'ar' | 'en', 
    mode: 'speed' | 'quality', 
    styleOptions: StyleOptions
): AsyncGenerator<string, void, undefined> {
  if (!text.trim()) {
    return;
  }
  try {
    const hasImages = images.length > 0;
    const fullPrompt = `${createFormatPrompt(backgroundColor, textColor, outputLanguage, styleOptions, hasImages)}\n\n---\n\n${text}`;
    
    const config: {
      safetySettings: typeof safetySettings;
      thinkingConfig?: { thinkingBudget: number };
    } = {
      safetySettings,
    };

    if (mode === 'speed') {
      config.thinkingConfig = { thinkingBudget: 0 };
    }

    const contents: any = { parts: [{ text: fullPrompt }] };
    if (hasImages) {
        for (const image of images) {
            contents.parts.push({
                inlineData: {
                    mimeType: image.mimeType,
                    data: image.data,
                }
            });
        }
    }

    const responseStream = await ai.models.generateContentStream({
        model: 'gemini-2.5-flash',
        contents: contents,
        config: config
    });

    let buffer = '';
    for await (const chunk of responseStream) {
        // The first chunk might be empty if safety checks are running.
        if (chunk && chunk.text) {
            buffer += chunk.text;
            // Clean the buffer on the fly to remove markdown
            const cleanedBuffer = buffer.replace(/^```html\n|```$/g, '');
            yield cleanedBuffer;
            // Once we have yielded the cleaned version, we can clear the original buffer
            // to avoid sending the same content twice.
            buffer = ''; 
        }
    }
     // Final cleanup in case the closing ``` is in the last chunk
    const finalCleaned = buffer.replace(/^```html\n|```$/g, '').trim();
    if(finalCleaned) {
        yield finalCleaned;
    }


  } catch (error) {
    console.error("Error formatting text with Gemini:", error);
    let errorMessage = "فشل في تنسيق النص. يرجى المحاولة مرة أخرى.";
    if (error instanceof Error) {
        if (error.message.includes("SAFETY") || error.message.includes("السلامة")) {
            errorMessage = "فشل إنشاء المحتوى بسبب قيود السلامة. يرجى مراجعة النص المدخل.";
        } else {
             errorMessage = `فشل في تنسيق النص. التفاصيل: ${error.message}`;
        }
    }
    throw new Error(errorMessage);
  }
};

const createTranslatePrompt = (targetLanguage: 'ar' | 'en') => `
Goal: Translate **only the user-visible text content** within the provided HTML document to **${targetLanguage}**.

**Critical Rules:**
1.  **Preserve Structure:** Do **NOT** alter any HTML tags or attributes. The HTML skeleton must remain identical. This includes \`<img>\` tags and their \`src\` attributes, which must not be changed.
2.  **Translate Text Only:** Only translate text inside tags like \`<h1>\`, \`<p>\`, \`<li>\`, \`<figcaption>\`, etc. Also translate the content of the \`alt\` attribute inside \`<img>\` tags. Do not translate code inside the \`<style>\` block.
3.  **Update Directionality:**
    *   Update the main tag to \`<html lang="${targetLanguage}" dir="${targetLanguage === 'ar' ? 'rtl' : 'ltr'}">\`.
    *   **Inside the \`<style>\` block**, update the \`body\` rule to be \`direction: ${targetLanguage === 'ar' ? 'rtl' : 'ltr'};\`.
4.  **Output Format:** Respond with **only the complete, translated HTML code**. No explanations or markdown fences.

Now, translate the following HTML:
`;

export async function* translateHtmlWithGemini(htmlContent: string, targetLanguage: 'ar' | 'en'): AsyncGenerator<string, void, undefined> {
    if (!htmlContent.trim()) {
        return;
    }
    try {
        const fullPrompt = `${createTranslatePrompt(targetLanguage)}\n\n---\n\n${htmlContent}`;
        const responseStream = await ai.models.generateContentStream({
            model: 'gemini-2.5-flash',
            contents: fullPrompt,
            config: {
                safetySettings,
            }
        });

        let buffer = '';
        for await (const chunk of responseStream) {
            if (chunk && chunk.text) {
                buffer += chunk.text;
                const cleanedBuffer = buffer.replace(/^```html\n|```$/g, '');
                yield cleanedBuffer;
                buffer = ''; 
            }
        }
        
        const finalCleaned = buffer.replace(/^```html\n|```$/g, '').trim();
        if(finalCleaned) {
            yield finalCleaned;
        }

    } catch (error) {
        console.error("Error translating HTML with Gemini:", error);
        let errorMessage = "فشل في ترجمة النص. يرجى المحاولة مرة أخرى.";
        if (error instanceof Error) {
            if (error.message.includes("SAFETY")) {
                errorMessage = "فشلت الترجمة بسبب قيود السلامة.";
            } else {
                errorMessage = `فشل في ترجمة النص. التفاصيل: ${error.message}`;
            }
        }
        throw new Error(errorMessage);
    }
};

export const generateFlashcardsFromText = async (text: string): Promise<{ question: string; answer: string; difficulty: 'easy' | 'medium' | 'hard'; }[]> => {
    if (!text.trim()) {
        return [];
    }

    const flashcardSchema = {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            question: {
              type: Type.STRING,
              description: "A clear, concise question based on a key piece of information from the text.",
            },
            answer: {
              type: Type.STRING,
              description: "A direct and brief answer to the corresponding question, taken from the text.",
            },
            difficulty: {
              type: Type.STRING,
              description: "The estimated difficulty of the question. Must be one of: 'easy', 'medium', or 'hard'.",
              enum: ['easy', 'medium', 'hard'],
            },
          },
          required: ["question", "answer", "difficulty"],
        },
    };

    const prompt = `
        Your task is to act as an expert study assistant. Your primary goal is to generate a **comprehensive** set of flashcards from the provided text, ensuring **all** key information is covered.

        **CRITICAL INSTRUCTIONS - YOU MUST FOLLOW THESE:**
        1.  **BE EXHAUSTIVE:** Process the **entire text** from beginning to end. Do not skip any sections. Your goal is to create as many high-quality flashcards as needed to cover every important concept, definition, fact, and piece of information.
        2.  **FORMAT:** For each piece of key information, create one clear and concise question and a direct, brief answer based *only* on the provided text.
        3.  **DIFFICULTY RATING:** For each flashcard, you **must** assign a difficulty level. The difficulty should be one of three values:
            *   'easy': For foundational concepts or straightforward facts.
            *   'medium': For information that requires some comprehension or connecting ideas.
            *   'hard': For complex topics, nuanced details, or information that requires deeper analysis.
        4.  **OUTPUT:** Your final output **must** be a valid JSON array of objects. Each object must have three keys: "question", "answer", and "difficulty".
        5.  **LANGUAGE:** Ensure the language of the flashcards matches the language of the input text.

        Now, process the following text thoroughly:
        ---
        ${text}
        ---
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                safetySettings,
                responseMimeType: "application/json",
                responseSchema: flashcardSchema,
            }
        });
        
        const jsonText = response.text.trim();
        if (!jsonText) {
            console.warn("Received empty response from Gemini for flashcard generation.");
            return [];
        }
        // Sometimes the model might wrap the JSON in markdown, let's strip it.
        const cleanedJson = jsonText.replace(/^```json\s*|```$/g, '');
        return JSON.parse(cleanedJson);

    } catch (error) {
        console.error("Error generating flashcards with Gemini:", error);
        let errorMessage = "فشل في إنشاء البطاقات التعليمية. يرجى المحاولة مرة أخرى.";
         if (error instanceof Error) {
            if (error.message.includes("SAFETY")) {
                errorMessage = "فشل إنشاء المحتوى بسبب قيود السلامة. يرجى مراجعة النص المدخل.";
            } else {
                 errorMessage = `فشل في إنشاء البطاقات التعليمية. التفاصيل: ${error.message}`;
            }
        }
        throw new Error(errorMessage);
    }
};