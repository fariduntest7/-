import React, { useEffect, useRef } from 'react';

// Inform TypeScript about the katex object on the window
declare global {
  interface Window {
    katex: any;
  }
}

interface KatexDisplayProps {
  latex: string;
}

const KatexDisplay: React.FC<KatexDisplayProps> = ({ latex }) => {
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (containerRef.current && window.katex) {
      try {
        window.katex.render(latex, containerRef.current, {
          throwOnError: false,
          displayMode: false,
        });
      } catch (e) {
        console.error('KaTeX rendering error:', e);
        // Fallback to showing the raw text if KaTeX fails
        containerRef.current.textContent = `$${latex}$`;
      }
    }
  }, [latex]);

  return <span ref={containerRef} />;
};

const parseLine = (line: string) => {
  // Split the line by '$' to separate text from LaTeX
  const parts = line.split('$');
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      // This is a LaTeX part
      return <KatexDisplay key={index} latex={part} />;
    } else {
      // This is a plain text part, check for bolding
      const boldParts = part.split('**');
      return boldParts.map((boldPart, boldIndex) => {
        if (boldIndex % 2 === 1) {
          return <strong key={boldIndex} className="font-bold text-white">{boldPart}</strong>;
        }
        return boldPart;
      });
    }
  });
};


const SolutionRenderer: React.FC<{ text: string }> = ({ text }) => {
  if (!text) return null;
  const lines = text.split('\n').filter(line => line.trim() !== '');

  return (
    <div className="bg-slate-900/70 p-6 rounded-lg text-slate-300 leading-relaxed text-lg prose prose-invert prose-p:my-2 prose-h3:my-4">
      {lines.map((line, index) => {
        const trimmedLine = line.trim();
        if (trimmedLine.startsWith('**') && trimmedLine.endsWith('**')) {
          const content = trimmedLine.slice(2, -2);
          return (
            <h3 key={index} className="text-xl font-bold text-cyan-400 mt-6 mb-3 border-b border-slate-700 pb-2">
              {parseLine(content)}
            </h3>
          );
        }
        
        if (trimmedLine.startsWith('* ')) {
          const content = trimmedLine.slice(2);
          return (
            <div key={index} className="flex items-start my-2">
              <span className="text-cyan-400 mr-3 mt-1">•</span>
              <p className="flex-1">{parseLine(content)}</p>
            </div>
          );
        }
        
        return <p key={index}>{parseLine(line)}</p>;
      })}
    </div>
  );
};

export default SolutionRenderer;