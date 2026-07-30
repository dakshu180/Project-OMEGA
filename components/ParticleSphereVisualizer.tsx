import React, { useRef, useMemo, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';

interface ParticleSphereVisualizerProps {
    isActive: boolean;
    analyserOut: AnalyserNode | null;
    analyserIn?: AnalyserNode | null;
}

const ParticleSphere = ({ isActive, analyserOut, analyserIn }: { isActive: boolean; analyserOut: AnalyserNode | null; analyserIn?: AnalyserNode | null }) => {
    const pointsRef = useRef<THREE.Points>(null);
    const count = 4000; // Number of particles
    const radius = 2;

    // Create initial positions for a sphere
    const particlesPosition = useMemo(() => {
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            // Random point on sphere surface (or inside for volume)
            // Using spherical coordinates to Cartesian
            const u = Math.random();
            const v = Math.random();
            const theta_angle = 2 * Math.PI * u;
            const phi_angle = Math.acos(2 * v - 1);

            const x = radius * Math.sin(phi_angle) * Math.cos(theta_angle);
            const y = radius * Math.sin(phi_angle) * Math.sin(theta_angle);
            const z = radius * Math.cos(phi_angle);

            positions[i * 3] = x;
            positions[i * 3 + 1] = y;
            positions[i * 3 + 2] = z;
        }
        return positions;
    }, [count, radius]);

    // Store original positions to reference for displacement
    const originalPositions = useMemo(() => particlesPosition.slice(), [particlesPosition]);

    const dataArray = useMemo(() => new Uint8Array(analyserOut?.frequencyBinCount || 128), [analyserOut]);
    const inputDataArray = useMemo(() => new Uint8Array(analyserIn?.frequencyBinCount || 128), [analyserIn]);

    // Track current scale for smooth transition
    const currentScale = useRef(0.2);
    // Track current color for smooth transition
    const currentColor = useRef(new THREE.Color("#555555"));

    useFrame((state) => {
        if (!pointsRef.current) return;

        const time = state.clock.getElapsedTime();

        // Rotate the entire sphere slowly
        pointsRef.current.rotation.y = time * 0.05;
        pointsRef.current.rotation.z = time * 0.02;

        // Audio Reactivity
        let averageFreq = 0;
        let isUserSpeaking = false;

        // Check User Input Volume first
        if (isActive && analyserIn) {
            analyserIn.getByteFrequencyData(inputDataArray);
            let inputSum = 0;
            for (let i = 0; i < inputDataArray.length; i++) {
                inputSum += inputDataArray[i];
            }
            const inputAvg = inputSum / inputDataArray.length;
            // Threshold for "User Speaking"
            // Lowered threshold for better sensitivity
            if (inputAvg > 5) {
                isUserSpeaking = true;
            }
        }

        if (isActive && analyserOut) {
            analyserOut.getByteFrequencyData(dataArray);
            // Get average frequency for overall scale/pulse
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
                sum += dataArray[i];
            }
            averageFreq = sum / dataArray.length;
        }

        // --- Collapse / Expand Logic ---
        // Target scale: Small ball (0.2) when idle, Big sphere (1.0) when active (Reduced from 1.2)
        const targetBaseScale = isActive ? 1.0 : 0.2;

        // Smoothly interpolate current scale towards target
        currentScale.current = THREE.MathUtils.lerp(currentScale.current, targetBaseScale, 0.05);

        // --- Color Logic ---
        const targetColor = new THREE.Color();
        if (!isActive) {
            targetColor.set("#555555"); // Idle Grey
        } else if (isUserSpeaking) {
            targetColor.set("#ffffff"); // User Speaking White
        } else {
            targetColor.set("#00ffff"); // Assistant Speaking/Listening Cyan
        }

        currentColor.current.lerp(targetColor, 0.1);

        // Update material color
        if (pointsRef.current.material instanceof THREE.PointsMaterial) {
            pointsRef.current.material.color.copy(currentColor.current);
        }

        const positions = pointsRef.current.geometry.attributes.position.array as Float32Array;

        // Animate particles
        for (let i = 0; i < count; i++) {
            const ix = i * 3;
            const iy = i * 3 + 1;
            const iz = i * 3 + 2;

            // Base position
            const ox = originalPositions[ix];
            const oy = originalPositions[iy];
            const oz = originalPositions[iz];

            // Per-particle noise/movement

            // Map particle index to frequency bin roughly
            const freqIndex = i % dataArray.length;
            const freqValue = isActive ? dataArray[freqIndex] : 0;

            // Displacement is relative to the current scale
            // When collapsed, displacement should be minimal or zero to keep it a tight ball
            // When active, displacement is more pronounced
            const displacementIntensity = isActive ? 0.5 : 0.05;
            const displacement = (freqValue / 255) * displacementIntensity;

            // Breathing effect when idle
            const breathing = Math.sin(time * 2 + i * 0.01) * 0.05;

            // Final scale for this particle
            // Base scale (expansion state) + Audio Displacement + Breathing (only if not active to avoid noise)
            const particleScale = currentScale.current + displacement + (isActive ? 0 : breathing);

            positions[ix] = ox * particleScale;
            positions[iy] = oy * particleScale;
            positions[iz] = oz * particleScale;
        }

        pointsRef.current.geometry.attributes.position.needsUpdate = true;
    });

    return (
        <points ref={pointsRef}>
            <bufferGeometry>
                <bufferAttribute
                    attach="attributes-position"
                    count={particlesPosition.length / 3}
                    array={particlesPosition}
                    itemSize={3}
                />
            </bufferGeometry>
            <pointsMaterial
                size={0.03}
                color="#555555" // Initial color, controlled by useFrame
                transparent
                opacity={0.8}
                sizeAttenuation
                blending={THREE.AdditiveBlending}
            />
        </points>
    );
};

const ParticleSphereVisualizer: React.FC<ParticleSphereVisualizerProps> = ({ isActive, analyserOut, analyserIn }) => {
    return (
        <div className="w-full h-full relative bg-black overflow-hidden">
            <Canvas camera={{ position: [0, 0, 6], fov: 45 }}>
                <PerspectiveCamera makeDefault position={[0, 0, 8]} />
                <ambientLight intensity={0.5} />

                <ParticleSphere isActive={isActive} analyserOut={analyserOut} analyserIn={analyserIn} />

                <OrbitControls enableZoom={false} enablePan={false} autoRotate={false} />
            </Canvas>

            {/* Overlay Text similar to previous visualizer for consistency */}
            <div className="absolute bottom-4 left-0 right-0 text-center pointer-events-none">
                <div className={`inline-block px-4 py-1 rounded-full border ${isActive ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400' : 'bg-white/5 border-white/10 text-slate-500'} backdrop-blur-md transition-all duration-300`}>
                    <span className="text-[10px] font-mono tracking-[0.2em] font-bold">
                        {isActive ? 'LISTENING' : 'IDLE'}
                    </span>
                </div>
            </div>
        </div>
    );
};

export default ParticleSphereVisualizer;
