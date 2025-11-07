import { GoogleGenAI, Type } from "@google/genai";
import type { Vertex } from '../types';

if (!process.env.API_KEY) {
    throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function getVolumeExplanation(vertices: { [key: string]: Vertex }): Promise<string> {
    const { a, b, c, d } = vertices;

    const prompt = `
Задача: Очень подробно и понятно, как для школьника, объяснить и рассчитать объем тетраэдра с вершинами в следующих координатах:
Вершина A: (${a.x}, ${a.y}, ${a.z})
Вершина B: (${b.x}, ${b.y}, ${b.z})
Вершина C: (${c.x}, ${c.y}, ${c.z})
Вершина D: (${d.x}, ${d.y}, ${d.z})

Пожалуйста, предоставь максимально подробное пошаговое решение на русском языке. Разбей решение на четкие шаги с заголовками, используй Markdown для форматирования.

**Шаг 1: Основная идея и формула**
- Кратко объясни, что объем тетраэдра можно найти через объем параллелепипеда, построенного на тех же векторах.
- Приведи основную формулу для вычисления объема тетраэдра через смешанное произведение векторов, выходящих из одной вершины.
- Объясни, что означает каждая часть формулы (векторы, векторное произведение, скалярное произведение, модуль).

**Шаг 2: Нахождение векторов ребер**
- Выбери одну вершину как общую начальную точку (например, A).
- Вычисли координаты трех векторов, исходящих из этой вершины: AB, AC и AD.
- Покажи вычисления для каждого компонента вектора.

**Шаг 3: Векторное произведение**
- Объясни, что векторное произведение двух векторов дает новый вектор, перпендикулярный им обоим.
- Рассчитай векторное произведение векторов AB и AC.
- Запиши вычисление в виде определителя матрицы 3x3.
- Подробно распиши вычисление этого определителя.
- Назови результирующий вектор (например, N) и запиши его координаты.

**Шаг 4: Смешанное произведение**
- Объясни, что скалярное произведение вектора N (из шага 3) на вектор AD дает смешанное произведение.
- Рассчитай скалярное произведение.

**Шаг 5: Вычисление итогового объема**
- Возьми модуль (абсолютное значение) результата из шага 4.
- Раздели полученное значение на 6, чтобы найти объем тетраэдра.
- Запиши итоговый ответ четко и ясно.

**Сводка:**
В конце приведи краткую сводку с основными результатами:
- Векторы: AB, AC, AD
- Векторное произведение: (AB x AC)
- Смешанное произведение: |(AB x AC) · AD|
- Итоговый объем: V

Стиль объяснения должен быть обучающим, ясным и очень подробным.

**ВАЖНОЕ ПРАВИЛО ФОРМАТИРОВАНИЯ:** Все математические формулы, переменные, векторы и числа в тексте ОБЯЗАТЕЛЬНО заключай в одинарные знаки доллара (\`$...\`). Например: \`Объем тетраэдра $V$ равен...\`, \`вектор $\\vec{AB}$\`, \`формула $V = \\frac{1}{6} |(\\vec{AB} \\times \\vec{AC}) \\cdot \\vec{AD}|$\`. Используй стандартные команды LaTeX: \`\\vec{...}\` для векторов, \`\\times\` для векторного произведения, \`\\cdot\` для скалярного произведения, \`\\frac{a}{b}\` для дробей.
`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        throw new Error("Failed to get explanation from Gemini.");
    }
}

export async function getVerticesFromImage(imageData: string, mimeType: string): Promise<{ [key: string]: Vertex }> {
    const prompt = `
    Analyze the provided image.
    Identify the coordinates for the four vertices (A, B, C, D) of the tetrahedron shown.
    The coordinates might be written near the vertices.
    Return the result as a single, valid JSON object that matches the provided schema.
    The JSON object should map vertex labels ("a", "b", "c", "d") to their coordinates.
    For example: {"a": {"x": "1", "y": "2", "z": "3"}, "b": ...}.
    If you cannot confidently determine the coordinates for all four vertices from the image, return an empty JSON object: {}.
    `;

    const imagePart = {
      inlineData: {
        data: imageData,
        mimeType: mimeType,
      },
    };

    const textPart = {
        text: prompt
    };

    const vertexSchema = {
        type: Type.OBJECT,
        properties: {
            x: { type: Type.STRING },
            y: { type: Type.STRING },
            z: { type: Type.STRING },
        },
        required: ["x", "y", "z"]
    };

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [textPart, imagePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        a: vertexSchema,
                        b: vertexSchema,
                        c: vertexSchema,
                        d: vertexSchema,
                    },
                }
            }
        });

        const jsonText = response.text.trim();
        const parsedJson = JSON.parse(jsonText);
        
        if (Object.keys(parsedJson).length === 0) {
            throw new Error("Could not find tetrahedron vertices in the image.");
        }

        if (parsedJson && parsedJson.a && parsedJson.b && parsedJson.c && parsedJson.d) {
            return parsedJson;
        } else {
            throw new Error("Invalid or incomplete vertex data returned from analysis.");
        }
    } catch (error) {
        console.error("Error calling Gemini API for image analysis:", error);
        throw new Error("Failed to analyze the image with Gemini.");
    }
}