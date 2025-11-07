import React from 'react';
import type { Vertex, VertexErrors } from '../types';

interface VertexInputProps {
  label: string;
  vertexKey: string;
  coordinates: Vertex;
  errors: VertexErrors;
  onChange: (vertexKey: string, coord: keyof Vertex, value: string) => void;
}

const CoordinateInput: React.FC<{
  id: string;
  label: string;
  value: string;
  error?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}> = ({ id, label, value, error, onChange }) => {
  const hasError = !!error;
  const baseClasses = "block w-full px-3 py-2 bg-slate-700/50 border rounded-md shadow-sm placeholder-slate-400 focus:outline-none sm:text-sm peer";
  const normalClasses = "border-slate-600 focus:ring-2 focus:ring-cyan-500 focus:border-cyan-500";
  const errorClasses = "border-red-500 focus:ring-2 focus:ring-red-500 focus:border-red-500";
  
  const labelBaseClasses = "absolute text-sm duration-300 transform -translate-y-4 scale-75 top-2 z-10 origin-[0] bg-transparent px-2 peer-placeholder-shown:scale-100 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:top-1/2 peer-focus:top-2 peer-focus:scale-75 peer-focus:-translate-y-4 start-1";
  const labelNormalClasses = "text-slate-400 peer-focus:text-cyan-400";
  const labelErrorClasses = "text-red-400 peer-focus:text-red-400";

  return (
    <div className="h-16">
      <div className="relative">
        <input
          type="text" // Change to text to allow for more flexible validation of partial inputs
          inputMode="decimal"
          id={id}
          name={id}
          value={value}
          onChange={onChange}
          className={`${baseClasses} ${hasError ? errorClasses : normalClasses}`}
          placeholder=" " // Required for peer to work
          aria-invalid={hasError}
          aria-describedby={hasError ? `${id}-error` : undefined}
        />
        <label
          htmlFor={id}
          className={`${labelBaseClasses} ${hasError ? labelErrorClasses : labelNormalClasses}`}
        >
          {label}
        </label>
      </div>
      {hasError && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};

const VertexInput: React.FC<VertexInputProps> = ({ label, vertexKey, coordinates, errors, onChange }) => {
  const handleChange = (coord: keyof Vertex) => (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(vertexKey, coord, e.target.value);
  };

  return (
    <div className="p-4 bg-slate-800 rounded-lg border border-slate-700 space-y-3">
      <h3 className="font-bold text-lg text-white text-center">{label}</h3>
      <div className="space-y-3">
        <CoordinateInput
          id={`${vertexKey}-x`}
          label="X"
          value={coordinates.x}
          error={errors.x}
          onChange={handleChange('x')}
        />
        <CoordinateInput
          id={`${vertexKey}-y`}
          label="Y"
          value={coordinates.y}
          error={errors.y}
          onChange={handleChange('y')}
        />
        <CoordinateInput
          id={`${vertexKey}-z`}
          label="Z"
          value={coordinates.z}
          error={errors.z}
          onChange={handleChange('z')}
        />
      </div>
    </div>
  );
};

export default VertexInput;