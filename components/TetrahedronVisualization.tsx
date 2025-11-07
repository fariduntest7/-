import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Vector3D } from '../types';
import { ResetIcon, PlusIcon, MinusIcon, AxesIcon, WireframeIcon, VectorIcon } from './icons';

interface TetrahedronVisualizationProps {
  vertices: { [key: string]: Vector3D } | null;
  vectors: { ab: Vector3D, ac: Vector3D, ad: Vector3D } | null;
}

const TetrahedronVisualization: React.FC<TetrahedronVisualizationProps> = ({ vertices, vectors }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const tetrahedronRef = useRef<THREE.Mesh | null>(null);
  const edgesRef = useRef<THREE.LineSegments | null>(null);
  const axesHelperRef = useRef<THREE.AxesHelper | null>(null);
  const vectorGroupRef = useRef<THREE.Group | null>(null);
  const [showAxes, setShowAxes] = useState(true);
  const [isWireframe, setIsWireframe] = useState(false);
  const [showVectors, setShowVectors] = useState(true);

  useEffect(() => {
    if (!mountRef.current) return;

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    const camera = new THREE.PerspectiveCamera(75, mountRef.current.clientWidth / mountRef.current.clientHeight, 0.1, 1000);
    camera.position.set(2, 3, 5);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    mountRef.current.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controlsRef.current = controls;

    const ambientLight = new THREE.AmbientLight(0x404040, 3);
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 2);
    directionalLight.position.set(5, 5, 5).normalize();
    scene.add(directionalLight);
    
    const axesHelper = new THREE.AxesHelper(5);
    axesHelperRef.current = axesHelper;
    scene.add(axesHelper);
    
    vectorGroupRef.current = new THREE.Group();
    scene.add(vectorGroupRef.current);

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
        if (!mountRef.current) return;
        const width = mountRef.current.clientWidth;
        const height = mountRef.current.clientHeight;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      mountRef.current?.removeChild(renderer.domElement);
      controls.dispose();
    };
  }, []);

  const clearSceneObjects = (scene: THREE.Scene) => {
    if (tetrahedronRef.current) {
        scene.remove(tetrahedronRef.current);
        tetrahedronRef.current.geometry.dispose();
        (tetrahedronRef.current.material as THREE.Material).dispose();
        tetrahedronRef.current = null;
    }
    if (edgesRef.current) {
        scene.remove(edgesRef.current);
        edgesRef.current.geometry.dispose();
        (edgesRef.current.material as THREE.Material).dispose();
        edgesRef.current = null;
    }
  }

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    clearSceneObjects(scene);

    if (!vertices) return;
    
    const { a, b, c, d } = vertices;
    const points = [ new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z), new THREE.Vector3(c.x, c.y, c.z), new THREE.Vector3(d.x, d.y, d.z) ];
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    geometry.setIndex([ 0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2 ]);
    geometry.computeVertexNormals();
    
    const material = new THREE.MeshStandardMaterial({ color: 0x22d3ee, metalness: 0.3, roughness: 0.6, transparent: true, opacity: 0.9, wireframe: isWireframe });
    const tetrahedron = new THREE.Mesh(geometry, material);
    tetrahedronRef.current = tetrahedron;
    scene.add(tetrahedron);

    const edges = new THREE.EdgesGeometry(geometry);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 }));
    edgesRef.current = line;
    tetrahedron.add(line);

  }, [vertices, isWireframe]);

  useEffect(() => {
    const vectorGroup = vectorGroupRef.current;
    if (!vectorGroup || !vertices || !vectors) {
        if (vectorGroup) {
            while(vectorGroup.children.length > 0) vectorGroup.remove(vectorGroup.children[0]);
        }
        return;
    }
    
    while(vectorGroup.children.length > 0) vectorGroup.remove(vectorGroup.children[0]);
    
    vectorGroup.visible = showVectors;

    if (showVectors) {
        const { a } = vertices;
        const { ab, ac, ad } = vectors;
        const origin = new THREE.Vector3(a.x, a.y, a.z);
        
        const vecAB = new THREE.Vector3(ab.x, ab.y, ab.z);
        const arrowAB = new THREE.ArrowHelper(vecAB.clone().normalize(), origin, vecAB.length(), 0xff7777); // Red
        
        const vecAC = new THREE.Vector3(ac.x, ac.y, ac.z);
        const arrowAC = new THREE.ArrowHelper(vecAC.clone().normalize(), origin, vecAC.length(), 0x77ff77); // Green

        const vecAD = new THREE.Vector3(ad.x, ad.y, ad.z);
        const arrowAD = new THREE.ArrowHelper(vecAD.clone().normalize(), origin, vecAD.length(), 0x7777ff); // Blue

        vectorGroup.add(arrowAB, arrowAC, arrowAD);
    }

  }, [vertices, vectors, showVectors]);


  useEffect(() => { if (axesHelperRef.current) axesHelperRef.current.visible = showAxes; }, [showAxes]);
  
  const handleResetView = () => controlsRef.current?.reset();
  const handleZoomIn = () => controlsRef.current?.dollyIn(1.2);
  const handleZoomOut = () => controlsRef.current?.dollyOut(1.2);
  const handleToggleAxes = () => setShowAxes(prev => !prev);
  const handleToggleWireframe = () => setIsWireframe(prev => !prev);
  const handleToggleVectors = () => setShowVectors(prev => !prev);

  return (
    <div className="relative bg-slate-800/50 rounded-2xl shadow-2xl shadow-slate-950/50 border border-slate-700 p-4 w-full h-[30rem] lg:h-full min-h-[24rem]">
        <div ref={mountRef} className="w-full h-full rounded-lg"></div>
        {!vertices && (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 pointer-events-none">
                <p>Введите корректные координаты для отображения 3D-модели</p>
            </div>
        )}
        <div className="absolute top-4 right-4 flex flex-col gap-2">
             <button onClick={handleResetView} title="Сбросить вид" className="bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200"><ResetIcon className="w-5 h-5" /></button>
             <button onClick={handleZoomIn} title="Приблизить" className="bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200"><PlusIcon className="w-5 h-5" /></button>
             <button onClick={handleZoomOut} title="Отдалить" className="bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200"><MinusIcon className="w-5 h-5" /></button>
             <button onClick={handleToggleAxes} title={showAxes ? 'Скрыть оси' : 'Показать оси'} className={`bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200 ${!showAxes && 'opacity-50'}`}><AxesIcon className="w-5 h-5" /></button>
             <button onClick={handleToggleVectors} title={showVectors ? 'Скрыть векторы' : 'Показать векторы'} className={`bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200 ${!showVectors && 'opacity-50'}`}><VectorIcon className="w-5 h-5" /></button>
             <button onClick={handleToggleWireframe} title={isWireframe ? 'Сплошной вид' : 'Каркасный вид'} className={`bg-slate-700/50 hover:bg-slate-600/80 rounded-full p-2 text-white transition-colors duration-200 ${isWireframe && 'bg-cyan-500/50'}`}><WireframeIcon className="w-5 h-5" /></button>
        </div>
    </div>
  );
};

export default TetrahedronVisualization;
