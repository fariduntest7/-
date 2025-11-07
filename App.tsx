import React, { useState, useCallback, useEffect, useRef } from 'react';
import type { Vertex, Vector3D, VertexErrors, EdgeLengths } from './types';
import { getVolumeExplanation, getVerticesFromImage } from './services/geminiService';
import VertexInput from './components/VertexInput';
import TetrahedronVisualization from './components/TetrahedronVisualization';
import SolutionRenderer from './components/SolutionRenderer';
import { TetrahedronIcon, LoaderIcon, SparklesIcon, CalculatorIcon, ImageIcon, AreaIcon, RulerIcon, DiceIcon } from './components/icons';

const getInitialVertices = (): { [key: string]: Vertex } => {
  try {
    const savedVertices = localStorage.getItem('tetrahedronVertices');
    if (savedVertices) {
      const parsed = JSON.parse(savedVertices);
      // Basic validation
      if (parsed && typeof parsed === 'object' && 'a' in parsed && 'b' in parsed && 'c' in parsed && 'd' in parsed) {
        return parsed;
      }
    }
  } catch (error) {
    console.error("Failed to parse vertices from localStorage", error);
  }
  // Default state if nothing is saved or data is corrupt
  return {
    a: { x: '0', y: '0', z: '0' },
    b: { x: '3', y: '1', z: '1' },
    c: { x: '1', y: '4', z: '2' },
    d: { x: '1', y: '1', z: '4' },
  };
};

const initialErrors = {
    a: { x: '', y: '', z: '' },
    b: { x: '', y: '', z: '' },
    c: { x: '', y: '', z: '' },
    d: { x: '', y: '', z: '' },
};

const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const result = (reader.result as string).split(',')[1];
            if (result) {
                resolve(result);
            } else {
                reject(new Error("Failed to convert file to base64."));
            }
        };
        reader.onerror = error => reject(error);
    });
};

const App: React.FC = () => {
  const [vertices, setVertices] = useState(getInitialVertices);
  const [errors, setErrors] = useState<{ [key: string]: VertexErrors }>(initialErrors);
  const [isFormValid, setIsFormValid] = useState(true);
  const [renderedVertices, setRenderedVertices] = useState<{ [key: string]: Vector3D } | null>(null);
  const [calculatedVectors, setCalculatedVectors] = useState<{ ab: Vector3D, ac: Vector3D, ad: Vector3D } | null>(null);
  const [volume, setVolume] = useState<number | null>(null);
  const [surfaceArea, setSurfaceArea] = useState<number | null>(null);
  const [edgeLengths, setEdgeLengths] = useState<EdgeLengths | null>(null);
  const [explanation, setExplanation] = useState<string>('');
  const [isLoadingExplanation, setIsLoadingExplanation] = useState<boolean>(false);
  const [loadingMessage, setLoadingMessage] = useState<string>('');
  const [isAnalyzingImage, setIsAnalyzingImage] = useState<boolean>(false);
  const [topLevelError, setTopLevelError] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // FIX: Use ReturnType<typeof setInterval> for browser-compatible interval ID type.
  const loadingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleVertexChange = useCallback((vertexKey: string, coord: keyof Vertex, value: string) => {
    setVertices(prev => ({
      ...prev,
      [vertexKey]: { ...prev[vertexKey], [coord]: value }
    }));
    if (explanation) setExplanation('');
    if (topLevelError) setTopLevelError('');
  }, [explanation, topLevelError]);
  
  // Effect for real-time validation and calculation
  useEffect(() => {
    const newErrors = JSON.parse(JSON.stringify(initialErrors));
    const parsed: { [key: string]: Vector3D } = {};
    let allValid = true;

    for (const key in vertices) {
      const v = vertices[key] as Vertex;
      const vErrors = newErrors[key] as VertexErrors;
      
      (Object.keys(v) as Array<keyof Vertex>).forEach(coord => {
        const value = v[coord];
        if (value.trim() === '') {
          vErrors[coord] = 'Обязательное';
          allValid = false;
        } else if (isNaN(parseFloat(value)) || !isFinite(Number(value))) {
          vErrors[coord] = 'Не число';
          allValid = false;
        }
      });
      
      if (allValid) {
         parsed[key] = { 
            x: parseFloat(v.x), 
            y: parseFloat(v.y), 
            z: parseFloat(v.z) 
         };
      }
    }
    
    setErrors(newErrors);
    setIsFormValid(allValid);

    if (allValid) {
      setRenderedVertices(parsed);
      const { a, b, c, d } = parsed;
      
      // Vectors from A
      const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
      const ac = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z };
      const ad = { x: d.x - a.x, y: d.y - a.y, z: d.z - a.z };
      setCalculatedVectors({ ab, ac, ad });
      
      // Volume
      const crossProduct = { x: ab.y * ac.z - ab.z * ac.y, y: ab.z * ac.x - ab.x * ac.z, z: ab.x * ac.y - ab.y * ac.x };
      const dotProduct = crossProduct.x * ad.x + crossProduct.y * ad.y + crossProduct.z * ad.z;
      setVolume(Math.abs(dotProduct) / 6.0);
      
      // Edge Lengths & Surface Area
      const bc = { x: c.x - b.x, y: c.y - b.y, z: c.z - b.z };
      const bd = { x: d.x - b.x, y: d.y - b.y, z: d.z - b.z };
      const cd = { x: d.x - c.x, y: d.y - c.y, z: d.z - c.z };

      const mag = (v: Vector3D) => Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
      setEdgeLengths({ ab: mag(ab), ac: mag(ac), ad: mag(ad), bc: mag(bc), bd: mag(bd), cd: mag(cd) });

      const cross = (u: Vector3D, v: Vector3D) => ({ x: u.y * v.z - u.z * v.y, y: u.z * v.x - u.x * v.z, z: u.x * v.y - u.y * v.x });
      const areaABC = 0.5 * mag(cross(ab, ac));
      const areaABD = 0.5 * mag(cross(ab, ad));
      const areaACD = 0.5 * mag(cross(ac, ad));
      const areaBCD = 0.5 * mag(cross(bc, bd));
      setSurfaceArea(areaABC + areaABD + areaACD + areaBCD);
      
    } else {
      setRenderedVertices(null);
      setCalculatedVectors(null);
      setVolume(null);
      setSurfaceArea(null);
      setEdgeLengths(null);
    }
  }, [vertices]);

  // Effect for saving vertices to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('tetrahedronVertices', JSON.stringify(vertices));
    } catch (error) {
      console.error("Failed to save vertices to localStorage", error);
    }
  }, [vertices]);
  
  // Effect to clean up object URL & loading interval
  useEffect(() => {
    return () => {
        if (imagePreview) URL.revokeObjectURL(imagePreview);
        if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current);
    };
  }, [imagePreview]);

  const handleGetExplanation = async () => {
    if (!isFormValid || !renderedVertices) return;

    setIsLoadingExplanation(true);
    setExplanation('');
    setTopLevelError('');
    
    const messages = ["Анализируем геометрию...", "Формулируем шаги решения...", "Оформляем математические формулы..."];
    let messageIndex = 0;
    setLoadingMessage(messages[0]);
    loadingIntervalRef.current = setInterval(() => {
        messageIndex = (messageIndex + 1) % messages.length;
        setLoadingMessage(messages[messageIndex]);
    }, 2000);

    try {
      const geminiExplanation = await getVolumeExplanation(vertices);
      setExplanation(geminiExplanation);
    } catch (e) {
      console.error(e);
      setTopLevelError('Не удалось получить объяснение от Gemini. Проверьте ключ API и повторите попытку.');
    } finally {
      if (loadingIntervalRef.current) clearInterval(loadingIntervalRef.current);
      setIsLoadingExplanation(false);
    }
  };
  
  const handleClear = () => {
    setVertices({
      a: {x:'',y:'',z:''}, b: {x:'',y:'',z:''},
      c: {x:'',y:'',z:''}, d: {x:'',y:'',z:''},
    });
    setErrors(initialErrors);
    setExplanation('');
    setTopLevelError('');
    if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
        setImagePreview(null);
    }
  };
  
  const handleRandomExample = () => {
    const rand = () => (Math.floor(Math.random() * 21) - 10).toString();
    setVertices({
        a: { x: rand(), y: rand(), z: rand() },
        b: { x: rand(), y: rand(), z: rand() },
        c: { x: rand(), y: rand(), z: rand() },
        d: { x: rand(), y: rand(), z: rand() },
    });
    setExplanation('');
    setTopLevelError('');
  };

  const handleImageFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = ''; 
    setIsAnalyzingImage(true);
    setTopLevelError('');
    setExplanation('');
    if (imagePreview) URL.revokeObjectURL(imagePreview);
    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);

    try {
        const base64String = await fileToBase64(file);
        const extractedVertices = await getVerticesFromImage(base64String, file.type);
        setVertices(extractedVertices);
    } catch (e: any) {
        console.error(e);
        const defaultError = 'Не удалось проанализировать изображение. Убедитесь, что на нем четко видны все 4 вершины и их координаты.';
        setTopLevelError(e.message?.includes("find") ? defaultError : 'Произошла ошибка при анализе изображения.');
    } finally {
        setIsAnalyzingImage(false);
    }
  };

  const formatVector = (v: Vector3D) => `(${v.x.toFixed(2)}, ${v.y.toFixed(2)}, ${v.z.toFixed(2)})`;

  return (
    <div className="min-h-screen bg-slate-900 text-slate-200 font-sans">
      <main className="container mx-auto px-4 py-8 md:py-12">
          <header className="text-center mb-8 md:mb-12">
            <div className="flex justify-center items-center gap-4">
              <TetrahedronIcon className="h-12 w-12 text-cyan-400" />
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white">
                Анализатор тетраэдра
              </h1>
            </div>
            <p className="mt-4 text-lg text-slate-400 max-w-2xl mx-auto">
              Введите координаты вершин для полного геометрического анализа, пошагового решения и 3D-визуализации.
            </p>
          </header>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="flex flex-col gap-8">
              <div className="bg-slate-800/50 rounded-2xl shadow-2xl shadow-slate-950/50 border border-slate-700 p-6 md:p-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                  {Object.keys(vertices).map(key => (
                    <VertexInput 
                      key={key} 
                      label={`Вершина ${key.toUpperCase()}`} 
                      vertexKey={key} 
                      coordinates={vertices[key]} 
                      errors={errors[key]}
                      onChange={handleVertexChange} 
                    />
                  ))}
                </div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4 flex-wrap">
                  <input type="file" ref={fileInputRef} onChange={handleImageFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
                  <button onClick={handleGetExplanation} disabled={isLoadingExplanation || isAnalyzingImage || !isFormValid} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-cyan-500 hover:bg-cyan-400 disabled:bg-cyan-700 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-lg shadow-lg shadow-cyan-500/20 transform hover:scale-105 transition-all duration-300 ease-in-out">
                    {isLoadingExplanation ? <LoaderIcon /> : <SparklesIcon />}
                    <span>{isLoadingExplanation ? loadingMessage : 'Пошаговое решение'}</span>
                  </button>
                   <button onClick={() => fileInputRef.current?.click()} disabled={isLoadingExplanation || isAnalyzingImage} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-indigo-500 hover:bg-indigo-400 disabled:bg-indigo-700 disabled:cursor-not-allowed text-white font-bold py-3 px-8 rounded-lg shadow-lg shadow-indigo-500/20 transform hover:scale-105 transition-all duration-300 ease-in-out">
                      {isAnalyzingImage ? <LoaderIcon /> : <ImageIcon />}
                      <span>{isAnalyzingImage ? 'Анализ...' : 'Из изображения'}</span>
                    </button>
                    <button onClick={handleRandomExample} disabled={isLoadingExplanation || isAnalyzingImage} className="w-full sm:w-auto flex items-center justify-center gap-2 bg-slate-600 hover:bg-slate-500 text-slate-200 font-bold py-3 px-8 rounded-lg shadow-lg shadow-slate-600/20 transform hover:scale-105 transition-transform duration-300">
                      <DiceIcon /> <span>Случайный</span>
                    </button>
                  <button onClick={handleClear} disabled={isLoadingExplanation || isAnalyzingImage} className="w-full sm:w-auto bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold py-3 px-6 rounded-lg shadow-md shadow-slate-900/50 transform hover:scale-105 transition-transform duration-300">
                    Очистить
                  </button>
                </div>
              </div>
              
              {imagePreview && (
                <div className="relative bg-slate-800/50 rounded-2xl p-4 border border-slate-700">
                    <h3 className="text-lg font-semibold text-center mb-2 text-white">Предпросмотр изображения</h3>
                    <img src={imagePreview} alt="Uploaded tetrahedron preview" className="rounded-lg max-h-64 w-auto mx-auto" />
                    <button onClick={() => { if (imagePreview) { URL.revokeObjectURL(imagePreview); setImagePreview(null);} }} className="absolute top-2 right-2 bg-slate-900/50 hover:bg-red-500/80 rounded-full p-1.5 text-white transition-colors" aria-label="Remove image">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
              )}

              {topLevelError && !(isLoadingExplanation || isAnalyzingImage) && (<div className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg text-center">{topLevelError}</div>)}
              {!isFormValid && (<div className="bg-yellow-900/50 border border-yellow-700 text-yellow-300 px-4 py-3 rounded-lg text-center">Пожалуйста, исправьте ошибки в выделенных полях.</div>)}

              {isFormValid && calculatedVectors && volume !== null && surfaceArea !== null && edgeLengths !== null && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-slate-800/50 rounded-2xl shadow-xl shadow-slate-950/50 border border-slate-700 p-6">
                        <div className="flex items-center gap-3 mb-4"><CalculatorIcon className="text-cyan-400"/><h2 className="text-xl font-bold text-white">Основные векторы</h2></div>
                        <div className="bg-slate-900/70 p-4 rounded-lg space-y-2 font-mono text-slate-300 text-sm">
                            <p>AB: <span className="text-cyan-400">{formatVector(calculatedVectors.ab)}</span></p>
                            <p>AC: <span className="text-cyan-400">{formatVector(calculatedVectors.ac)}</span></p>
                            <p>AD: <span className="text-cyan-400">{formatVector(calculatedVectors.ad)}</span></p>
                        </div>
                    </div>
                     <div className="bg-slate-800/50 rounded-2xl shadow-xl shadow-slate-950/50 border border-slate-700 p-6">
                        <h2 className="text-xl font-bold text-white mb-4">Объем</h2>
                        <div className="bg-slate-900/70 p-4 rounded-lg text-center">
                            <p className="text-3xl font-mono font-bold text-cyan-400 tracking-wider">{volume.toFixed(4)}</p>
                            <p className="text-slate-400 text-sm">куб. ед.</p>
                        </div>
                    </div>
                </div>
              )}
              {isFormValid && surfaceArea !== null && edgeLengths !== null && (
                <div className="bg-slate-800/50 rounded-2xl shadow-xl shadow-slate-950/50 border border-slate-700 p-6 md:p-8">
                   <h2 className="text-2xl font-bold text-white mb-4">Геометрические свойства</h2>
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                            <div className="flex items-center gap-3 mb-2"><AreaIcon className="text-indigo-400"/><h3 className="text-lg font-semibold text-white">Площадь поверхности</h3></div>
                            <div className="bg-slate-900/70 p-4 rounded-lg text-center">
                                <p className="text-2xl font-mono font-bold text-indigo-400">{surfaceArea.toFixed(4)}</p>
                                <p className="text-slate-400 text-sm">кв. ед.</p>
                            </div>
                        </div>
                        <div>
                            <div className="flex items-center gap-3 mb-2"><RulerIcon className="text-amber-400"/><h3 className="text-lg font-semibold text-white">Длины ребер</h3></div>
                            <div className="bg-slate-900/70 p-3 rounded-lg font-mono text-slate-300 text-xs grid grid-cols-2 gap-x-4 gap-y-1">
                                <p>AB: <span className="text-amber-400">{edgeLengths.ab.toFixed(3)}</span></p>
                                <p>AC: <span className="text-amber-400">{edgeLengths.ac.toFixed(3)}</span></p>
                                <p>AD: <span className="text-amber-400">{edgeLengths.ad.toFixed(3)}</span></p>
                                <p>BC: <span className="text-amber-400">{edgeLengths.bc.toFixed(3)}</span></p>
                                <p>BD: <span className="text-amber-400">{edgeLengths.bd.toFixed(3)}</span></p>
                                <p>CD: <span className="text-amber-400">{edgeLengths.cd.toFixed(3)}</span></p>
                            </div>
                        </div>
                   </div>
                </div>
              )}
            </div>
            <div className="row-start-1 lg:row-start-auto">
               <TetrahedronVisualization vertices={renderedVertices} vectors={calculatedVectors} />
            </div>
          </div>
          
          {explanation && (
            <div className="mt-8 bg-slate-800/50 rounded-2xl shadow-xl shadow-slate-950/50 border border-slate-700 p-6 md:p-8">
               <div className="flex items-center gap-3 mb-4"><SparklesIcon className="text-cyan-400"/><h2 className="text-2xl font-bold text-white">Пошаговое решение от Gemini</h2></div>
               <SolutionRenderer text={explanation} />
            </div>
          )}
      </main>
      <footer className="text-center py-4 text-slate-500 text-sm">
        <p>Создано с помощью React, Tailwind CSS, Three.js и Google Gemini API</p>
      </footer>
    </div>
  );
};

export default App;