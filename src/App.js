import React, { useEffect, useRef, useState } from 'react';
import './App.css';

import * as THREE from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';

function App() {
  const [mood, setMood] = useState('');
  const [loading, setLoading] = useState(false);

  // 0: Welcome, 1: Prompt Input, 2: Sliders, 3: Preview/Loading, 4: Ready
  const [step, setStep] = useState(0);

  // NEW: sliders (1..10)
  const [sliders, setSliders] = useState({
    joy: 5,
    sadness: 5,
    anger: 5,
    calm: 5,
    energy: 5,
  });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // STL Preview (Three.js)
  const mountRef = useRef(null);
  const rendererRef = useRef(null);
  const animRef = useRef(null);
  const meshRef = useRef(null);

  // public/preview.stl
  const PREVIEW_STL_URL = process.env.PUBLIC_URL + '/preview.stl';

  useEffect(() => {
    if (step !== 3) return;

    const mount = mountRef.current;
    if (!mount) return;

    // temizle
    mount.innerHTML = '';

    const width = 220;
    const height = 220;

    // Scene
    const scene = new THREE.Scene();

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 2000);
    camera.position.set(0, 0, 120);
    camera.lookAt(0, 0, 0);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(window.devicePixelRatio || 1);
    renderer.setClearAlpha(0);
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const dir = new THREE.DirectionalLight(0xffffff, 0.9);
    dir.position.set(80, 120, 160);
    scene.add(dir);

    // Load STL
    const loader = new STLLoader();

    loader.load(
      PREVIEW_STL_URL,
      (geometry) => {
        geometry.computeVertexNormals();
        geometry.center();

        const material = new THREE.MeshStandardMaterial({
          color: 0xff7a00,
          metalness: 0.15,
          roughness: 0.65,
        });

        const mesh = new THREE.Mesh(geometry, material);

        mesh.scale.set(1.5, 1.5, 1.5);

        scene.add(mesh);
        meshRef.current = mesh;

        // --- Kamera Fit ---
        const box = new THREE.Box3().setFromObject(mesh);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z);
        const fov = (camera.fov * Math.PI) / 180;
        let cameraZ = Math.abs((maxDim / 2) / Math.tan(fov / 2));
        cameraZ *= 1.6;

        camera.position.set(center.x, center.y, cameraZ);
        camera.near = cameraZ / 100;
        camera.far = cameraZ * 100;
        camera.updateProjectionMatrix();
        camera.lookAt(center);

        // Animate
        const animate = () => {
          animRef.current = requestAnimationFrame(animate);
          if (meshRef.current) {
            meshRef.current.rotation.y += 0.01;
            meshRef.current.rotation.x += 0.004;
          }
          renderer.render(scene, camera);
        };
        animate();
      },
      undefined,
      (err) => {
        console.error('STL load error:', err);
      }
    );

    // Cleanup
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);

      if (meshRef.current) {
        if (meshRef.current.geometry) meshRef.current.geometry.dispose();
        if (meshRef.current.material) meshRef.current.material.dispose();
        meshRef.current = null;
      }

      if (rendererRef.current) {
        rendererRef.current.dispose();
        rendererRef.current = null;
      }

      if (mount) mount.innerHTML = '';
    };
  }, [step, PREVIEW_STL_URL]);

  const goToSliders = () => {
    if (!mood.trim()) return alert("Lütfen nasıl hissettiğini yaz!");
    setStep(2);
  };

  const generateKeychain = async () => {
    if (!mood.trim()) return alert("Lütfen nasıl hissettiğini yaz!");

    setStep(3);
    setLoading(true);

    try {
      const response = await fetch('http://127.0.0.1:5000/scad', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: mood,
          sliders: sliders, // NEW
        }),
      });

      if (!response.ok) {
        let msg = "Sunucu hatası";
        try {
          const err = await response.json();
          msg = err.error || msg;
        } catch (_) {}
        alert("Hata: " + msg);
        setStep(2);
        return;
      }

      // dosyayı indir
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `anahtarlik_${Date.now()}.scad`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      await sleep(900);

      setStep(4);
    } catch (error) {
      console.error("Hata:", error);
      alert("Backend sunucusuna bağlanılamadı. Terminalde python3 app.py çalışıyor mu kontrol et!");
      setStep(2);
    } finally {
      setLoading(false);
    }
  };

  const resetFlow = () => {
    setMood('');
    setLoading(false);
    setSliders({ joy: 5, sadness: 5, anger: 5, calm: 5, energy: 5 });
    setStep(1);
  };

  const SliderRow = ({ label, keyName, hint }) => {
    const value = sliders[keyName];

    return (
      <div className="slider-row">
        <div className="slider-top">
          <div className="slider-label">
            <span className="slider-title">{label}</span>
            <span className="slider-hint">{hint}</span>
          </div>
          <div className="slider-chip">{value}</div>
        </div>

        <input
          className="slider"
          type="range"
          min="1"
          max="10"
          value={value}
          onChange={(e) =>
            setSliders((prev) => ({ ...prev, [keyName]: Number(e.target.value) }))
          }
        />

        <div className="slider-scale">
          <span>1</span>
          <span>-10</span>
        </div>
      </div>
    );
  };

  return (
    <div className="App">
      <div className="container">

        {/* STEP 0 - WELCOME / HOW IT WORKS */}
        {step === 0 && (
          <div className="card">
            <h1>Welcome to Tangible Empathy</h1>
            <p className="subtitle">
              In a few steps, we’ll generate a personalized 3D keychain based on your mood.
            </p>

            <div style={{ textAlign: "left", maxWidth: 420, margin: "18px auto 0", color: "#444", lineHeight: 1.5 }}>
              <ol style={{ paddingLeft: 18, margin: 0 }}>
                <li style={{ marginBottom: 10 }}>
                  <b>Describe your mood</b> in a few sentences.
                </li>
                <li style={{ marginBottom: 10 }}>
                  Adjust <b>5 feeling sliders</b> to guide the shape.
                </li>
                <li style={{ marginBottom: 10 }}>
                  We show a <b>3D preview</b> while generating your design.
                </li>
                <li>
                  Your design will be <b>downloaded as a .scad</b> file automatically.
                </li>
              </ol>
              <p style={{ marginTop: 14, fontSize: 13, color: "#666" }}>
                Tip: Keep the text natural — like you’re telling a friend how you feel.
              </p>
            </div>

            <button className="btn-generate" onClick={() => setStep(1)} disabled={loading}>
              Get Started
            </button>
          </div>
        )}

        {/* STEP 1 - PROMPT INPUT */}
        {step === 1 && (
          <div className="card">
            <h1>How are you feeling today?</h1>
            <p className="subtitle">
              Describe your mood in a few sentences, then we’ll fine-tune it with sliders.
            </p>

            <textarea
              value={mood}
              onChange={(e) => setMood(e.target.value)}
              placeholder="Tell us about your mood..."
            />

            <button className="btn-generate" onClick={goToSliders} disabled={loading}>
              Next
            </button>
          </div>
        )}

        {/* STEP 2 - SLIDERS */}
        {step === 2 && (
          <div className="card">
            <h1>Fine-tune your feelings</h1>
            <p className="subtitle">
              Move the sliders (1–10). These values will influence the geometry.
            </p>

            <div className="sliders-grid">
              <SliderRow label="Joy" keyName="joy"  />
              <SliderRow label="Sadness" keyName="sadness"  />
              <SliderRow label="Anger" keyName="anger"  />
              <SliderRow label="Calm" keyName="calm"  />
              <SliderRow label="Energy" keyName="energy"  />
            </div>

            <button className="btn-generate" onClick={generateKeychain} disabled={loading}>
              {loading ? "Generating..." : "Generate Keychain"}
            </button>

            <button className="btn-back" onClick={() => setStep(1)} style={{ marginTop: 14 }}>
              Back
            </button>
          </div>
        )}

        {/* STEP 3 - PREVIEW / LOADING */}
        {step === 3 && (
          <div className="card">
            <h1>Your keychain preview</h1>
            <p className="subtitle">
              We’re generating your unique design…
            </p>

            <div style={{ margin: "24px 0", display: "flex", justifyContent: "center" }}>
              <div
                ref={mountRef}
                style={{
                  width: 220,
                  height: 220,
                  borderRadius: 16,
                  background: "#f3f3f3",
                  overflow: "hidden"
                }}
              />
            </div>

            <button className="btn-generate" disabled>
              Generating...
            </button>

            <button className="btn-back" onClick={resetFlow} style={{ marginTop: 14 }}>
              Cancel
            </button>
          </div>
        )}

        {/* STEP 4 - READY */}
        {step === 4 && (
          <div className="card">
            <h1>Your keychain is ready!</h1>

            <div className="success-icon-container">
              <svg className="success-check" viewBox="0 0 52 52">
                <circle className="success-check-circle" cx="26" cy="26" r="25" fill="none" />
                <path className="success-check-check" fill="none" d="M14.1 27.2l7.1 7.2 16.7-16.8" />
              </svg>
            </div>

            <p>Your unique keychain design has been downloaded as a .scad file.</p>

            <button className="btn-back" onClick={resetFlow}>
              Create Another
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

export default App;
