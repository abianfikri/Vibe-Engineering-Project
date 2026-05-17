import React, { useState, useRef, useEffect } from 'react';
import { Head, router } from '@inertiajs/react';
import axios from 'axios';

export default function Photobooth() {
    // Sesi state
    const [step, setStep] = useState(1); // 1: Config, 2: Camera, 3: Review/Send, 4: Success
    
    // Konfigurasi state
    const [gridType, setGridType] = useState(4); // Default 4 grid (2x2)
    const [themeId, setThemeId] = useState('theme_1'); // theme_1: Pastel, theme_2: Retro, theme_3: Dark
    const [orientationMode, setOrientationMode] = useState('portrait'); // portrait, landscape, square
    const [effectType, setEffectType] = useState('normal'); // normal, grayscale, sepia, vintage
    
    // Camera state
    const [capturedPhotos, setCapturedPhotos] = useState([]);
    const [isCapturing, setIsCapturing] = useState(false);
    const [countdown, setCountdown] = useState(null);
    const [currentShotIdx, setCurrentShotIdx] = useState(0);
    const [flashActive, setFlashActive] = useState(false);
    const [stream, setStream] = useState(null);
    const [isMockCamera, setIsMockCamera] = useState(false);
    
    // WhatsApp/Sending state
    const [whatsappNumber, setWhatsappNumber] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [finalImageUrl, setFinalImageUrl] = useState('');
    const [errorMessage, setErrorMessage] = useState('');

    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    // Hitung jumlah foto yang dibutuhkan berdasarkan grid
    const getRequiredPhotoCount = () => {
        return gridType; // Untuk grid 1=1, 2=2, 3=3, 4=4
    };

    // Bersihkan stream webcam saat berpindah step
    useEffect(() => {
        if (step !== 2 && stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    }, [step]);

    // Mengaktifkan Webcam
    const startWebcam = async () => {
        setCapturedPhotos([]);
        setCurrentShotIdx(0);
        setIsMockCamera(false);
        setStep(2);
        try {
            const mediaStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                },
                audio: false
            });
            setStream(mediaStream);
            if (videoRef.current) {
                videoRef.current.srcObject = mediaStream;
            }
        } catch (err) {
            console.error('Gagal mengakses kamera, menggunakan simulator mode:', err);
            setIsMockCamera(true);
            setErrorMessage('Webcam fisik tidak terdeteksi. Mengaktifkan Mode Simulator Kamera Virtual secara otomatis.');
            setTimeout(() => setErrorMessage(''), 5000);
        }
    };

    // Jalankan urutan jepret otomatis (Auto-sequence)
    const runCaptureSequence = () => {
        if (isCapturing) return;
        setIsCapturing(true);
        captureNextShot(0, []);
    };

    const captureNextShot = (shotIndex, currentPhotos) => {
        setCurrentShotIdx(shotIndex + 1);
        let count = 3;
        setCountdown(count);

        const timer = setInterval(() => {
            count -= 1;
            if (count > 0) {
                setCountdown(count);
            } else {
                clearInterval(timer);
                setCountdown(null);
                
                // Efek Flash Kamera
                setFlashActive(true);
                setTimeout(() => setFlashActive(false), 200);

                // Jepret foto dari video stream
                const photoBase64 = takeSnap();
                const updatedPhotos = [...currentPhotos, photoBase64];
                setCapturedPhotos(updatedPhotos);

                // Cek apakah masih butuh foto berikutnya
                const requiredCount = getRequiredPhotoCount();
                if (shotIndex + 1 < requiredCount) {
                    // Beri jeda 1.5 detik sebelum jepretan berikutnya
                    setTimeout(() => {
                        captureNextShot(shotIndex + 1, updatedPhotos);
                    }, 1500);
                } else {
                    // Sequence selesai, matikan webcam dan lanjut ke preview
                    setIsCapturing(false);
                    setTimeout(() => {
                        setStep(3);
                    }, 1000);
                }
            }
        }, 1000);
    };

    // Menggambar video frame ke Canvas dan mengambil base64 string
    const takeSnap = () => {
        if (isMockCamera) {
            if (!canvasRef.current) return null;
            const canvas = canvasRef.current;
            const ctx = canvas.getContext('2d');

            let destW = 600;
            let destH = 600;

            if (orientationMode === 'portrait') {
                destW = 450;
                destH = 600;
            } else if (orientationMode === 'landscape') {
                destW = 600;
                destH = 450;
            } else {
                destW = 500;
                destH = 500;
            }

            canvas.width = destW;
            canvas.height = destH;

            // Draw a beautiful dynamic neon gradient
            const grad = ctx.createLinearGradient(0, 0, destW, destH);
            const shotColors = [
                ['#6366f1', '#ec4899'], // Indigo to Pink
                ['#10b981', '#3b82f6'], // Emerald to Blue
                ['#f59e0b', '#ef4444'], // Amber to Red
                ['#8b5cf6', '#ec4899']  // Violet to Pink
            ];
            const currentColors = shotColors[capturedPhotos.length % shotColors.length];
            grad.addColorStop(0, currentColors[0]);
            grad.addColorStop(1, currentColors[1]);
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, destW, destH);

            // Add cute concentric circles in the background
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(destW / 2, destH / 2, Math.min(destW, destH) * 0.35, 0, Math.PI * 2);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(destW / 2, destH / 2, Math.min(destW, destH) * 0.2, 0, Math.PI * 2);
            ctx.stroke();

            // Draw a cute emoji smiley or camera outline in the center
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.font = `bold ${Math.min(destW, destH) * 0.15}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const smileys = ['📸', '⚡', '✨', '🤩', '🥳', '😎'];
            const emoji = smileys[capturedPhotos.length % smileys.length];
            ctx.fillText(emoji, destW / 2, destH / 2 - 10);

            // Add text overlay
            ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
            ctx.font = `bold ${Math.min(destW, destH) * 0.05}px sans-serif`;
            ctx.fillText(`SMILE! SHOT #${capturedPhotos.length + 1}`, destW / 2, destH / 2 + Math.min(destW, destH) * 0.15);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.font = `normal ${Math.min(destW, destH) * 0.035}px monospace`;
            ctx.fillText(new Date().toLocaleTimeString(), destW / 2, destH / 2 + Math.min(destW, destH) * 0.22);

            return canvas.toDataURL('image/png');
        }

        if (!videoRef.current || !canvasRef.current) return null;

        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        // Menentukan ukuran gambar berdasarkan aspek rasio pilihan
        let destW = 600;
        let destH = 600;

        if (orientationMode === 'portrait') {
            destW = 450;
            destH = 600;
        } else if (orientationMode === 'landscape') {
            destW = 600;
            destH = 450;
        } else {
            destW = 500;
            destH = 500;
        }

        canvas.width = destW;
        canvas.height = destH;

        // Potong video (crop) agar sesuai dengan aspek rasio target
        const vW = video.videoWidth;
        const vH = video.videoHeight;
        const targetRatio = destW / destH;
        const videoRatio = vW / vH;

        let srcX = 0;
        let srcY = 0;
        let srcW = vW;
        let srcH = vH;

        if (videoRatio > targetRatio) {
            // Video lebih lebar, potong sisi kiri/kanan
            srcW = vH * targetRatio;
            srcX = (vW - srcW) / 2;
        } else {
            // Video lebih tinggi, potong atas/bawah
            srcH = vW / targetRatio;
            srcY = (vH - srcH) / 2;
        }

        // Gambar mirror effect (cermin) agar natural saat berfoto
        ctx.translate(destW, 0);
        ctx.scale(-1, 1);

        ctx.drawImage(video, srcX, srcY, srcW, srcH, 0, 0, destW, destH);
        
        // Reset transformasi
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        return canvas.toDataURL('image/png');
    };

    // Kirim data ke API Laravel
    const submitPhotos = async (e) => {
        e.preventDefault();
        if (!whatsappNumber) {
            setErrorMessage('Nomor WhatsApp wajib diisi.');
            return;
        }

        setIsLoading(true);
        setErrorMessage('');

        try {
            const response = await axios.post('/api/photobooth', {
                whatsapp_number: whatsappNumber,
                grid_type: gridType,
                photo_count: getRequiredPhotoCount(),
                theme_id: themeId,
                orientation_mode: orientationMode,
                effect_type: effectType,
                images: capturedPhotos
            });

            if (response.data.success) {
                setFinalImageUrl(response.data.image_url);
                setStep(4);
            } else {
                setErrorMessage(response.data.message || 'Terjadi kesalahan saat memproses foto.');
            }
        } catch (err) {
            console.error(err);
            setErrorMessage(err.response?.data?.message || 'Gagal mengirim data. Pastikan format nomor WhatsApp benar (Contoh: 08123456789 atau 628123456789).');
        } finally {
            setIsLoading(false);
        }
    };

    // Menentukan aspek rasio kontainer live preview kamera di CSS
    const getCameraAspectRatioClass = () => {
        if (orientationMode === 'portrait') return 'aspect-[3/4] max-h-[500px]';
        if (orientationMode === 'landscape') return 'aspect-[4/3] max-h-[400px]';
        return 'aspect-[1/1] max-h-[400px]';
    };

    // CSS filter efek untuk live camera preview
    const getFilterClass = () => {
        if (effectType === 'grayscale') return 'grayscale';
        if (effectType === 'sepia') return 'sepia contrast-125';
        if (effectType === 'vintage') return 'sepia-[0.3] saturate-125 hue-rotate-15 brightness-110';
        return '';
    };

    // Skema Warna Tema untuk pratinjau mini
    const getThemeColors = (id) => {
        if (id === 'theme_1') return 'bg-violet-50 text-indigo-700 border-indigo-200';
        if (id === 'theme_2') return 'bg-amber-50 text-amber-900 border-amber-200';
        return 'bg-gray-800 text-white border-gray-700';
    };

    // Helper to generate free WhatsApp Click-to-Chat URL
    const getWaMeUrl = () => {
        let cleanNum = whatsappNumber.replace(/\D/g, ''); // strip non-numeric characters
        if (cleanNum.startsWith('0')) {
            cleanNum = '62' + cleanNum.substring(1);
        } else if (cleanNum.startsWith('8')) {
            cleanNum = '62' + cleanNum;
        }
        const message = encodeURIComponent(`Halo! Ini adalah foto keseruan Anda dari Antigravity Photobooth! 🎉\n\nSilakan download foto Anda di sini:\n${finalImageUrl}\n\nTerima kasih telah mencoba!`);
        return `https://wa.me/${cleanNum}?text=${message}`;
    };

    return (
        <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between font-sans selection:bg-indigo-500 selection:text-white">
            <Head title="Premium Guest Photobooth" />

            {/* Header */}
            <header className="border-b border-slate-800/80 bg-slate-950/40 backdrop-blur-md sticky top-0 z-50 px-6 py-4">
                <div className="max-w-6xl mx-auto flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-violet-500 flex items-center justify-center shadow-lg shadow-indigo-500/20">
                            <span className="font-black text-white text-lg tracking-wider">AG</span>
                        </div>
                        <div>
                            <h1 className="font-extrabold tracking-tight text-white leading-none">ANTIGRAVITY</h1>
                            <p className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold mt-1">Self-Service Photobooth</p>
                        </div>
                    </div>
                    <span className="px-3 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center space-x-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                        <span>Guest Mode (No Login)</span>
                    </span>
                </div>
            </header>

            {/* Konten Utama */}
            <main className="flex-1 py-12 px-6 flex items-center justify-center">
                <div className="w-full max-w-4xl">
                    
                    {/* Error Banner */}
                    {errorMessage && (
                        <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-sm flex items-start space-x-3 animate-fade-in">
                            <svg className="w-5 h-5 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {/* STEP 1: CONFIGURATION */}
                    {step === 1 && (
                        <div className="grid md:grid-cols-12 gap-8 items-start">
                            {/* Panel Kiri: Form Kustomisasi */}
                            <div className="md:col-span-7 bg-slate-950/40 border border-slate-800/80 backdrop-blur-xl rounded-3xl p-8 shadow-2xl">
                                <h2 className="text-2xl font-black text-white mb-6 tracking-tight flex items-center space-x-2">
                                    <span className="text-indigo-400">01.</span>
                                    <span>Kustomisasi Photobooth</span>
                                </h2>

                                <div className="space-y-6">
                                    {/* 1. Grid Type */}
                                    <div>
                                        <label className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-3">Tata Letak (Grid)</label>
                                        <div className="grid grid-cols-4 gap-3">
                                            {[1, 2, 3, 4].map(num => (
                                                <button
                                                    key={num}
                                                    onClick={() => setGridType(num)}
                                                    className={`py-3 px-4 rounded-xl border font-bold text-sm transition-all duration-200 ${
                                                        gridType === num 
                                                        ? 'bg-indigo-600/20 border-indigo-500 text-white shadow-lg shadow-indigo-500/10' 
                                                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    {num} Grid
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 2. Theme */}
                                    <div>
                                        <label className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-3">Pilihan Tema Frame</label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {[
                                                { id: 'theme_1', name: 'Pastel Lilac' },
                                                { id: 'theme_2', name: 'Retro Amber' },
                                                { id: 'theme_3', name: 'Charcoal Dark' },
                                            ].map(t => (
                                                <button
                                                    key={t.id}
                                                    onClick={() => setThemeId(t.id)}
                                                    className={`py-3 px-3 rounded-xl border font-bold text-sm transition-all duration-200 ${
                                                        themeId === t.id 
                                                        ? 'bg-violet-600/20 border-violet-500 text-white shadow-lg shadow-violet-500/10' 
                                                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    {t.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 3. Orientation */}
                                    <div>
                                        <label className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-3">Dimensi Foto (Orientasi)</label>
                                        <div className="grid grid-cols-3 gap-3">
                                            {[
                                                { id: 'portrait', name: 'Portrait (3:4)' },
                                                { id: 'landscape', name: 'Landscape (4:3)' },
                                                { id: 'square', name: 'Square (1:1)' }
                                            ].map(o => (
                                                <button
                                                    key={o.id}
                                                    onClick={() => setOrientationMode(o.id)}
                                                    className={`py-3 px-3 rounded-xl border font-bold text-xs transition-all duration-200 ${
                                                        orientationMode === o.id 
                                                        ? 'bg-pink-600/20 border-pink-500 text-white shadow-lg shadow-pink-500/10' 
                                                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    {o.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* 4. Filter Effect */}
                                    <div>
                                        <label className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-3">Filter Efek Foto</label>
                                        <div className="grid grid-cols-4 gap-3">
                                            {[
                                                { id: 'normal', name: 'Normal' },
                                                { id: 'grayscale', name: 'B&W' },
                                                { id: 'sepia', name: 'Sepia' },
                                                { id: 'vintage', name: 'Vintage' }
                                            ].map(e => (
                                                <button
                                                    key={e.id}
                                                    onClick={() => setEffectType(e.id)}
                                                    className={`py-3 px-2 rounded-xl border font-bold text-xs transition-all duration-200 ${
                                                        effectType === e.id 
                                                        ? 'bg-emerald-600/20 border-emerald-500 text-white shadow-lg shadow-emerald-500/10' 
                                                        : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-400 hover:text-white'
                                                    }`}
                                                >
                                                    {e.name}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <button
                                    onClick={startWebcam}
                                    className="w-full mt-8 py-4 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:from-indigo-600 hover:via-purple-600 hover:to-pink-600 text-white font-extrabold rounded-2xl shadow-xl shadow-indigo-500/20 transform active:scale-98 transition-all duration-150 flex items-center justify-center space-x-2 text-base"
                                >
                                    <svg className="w-5 h-5 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                    <span>Buka Studio Foto Kamera</span>
                                </button>
                            </div>

                            {/* Panel Kanan: Interactive Preview */}
                            <div className="md:col-span-5 flex flex-col items-center">
                                <span className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-4">Pratinjau Layout Hasil</span>
                                <div className={`w-full max-w-[280px] rounded-2xl p-4 border transition-all duration-300 shadow-2xl flex flex-col justify-between ${getThemeColors(themeId)}`}>
                                    
                                    {/* Grid Photo Mockups */}
                                    <div className="space-y-2">
                                        {gridType === 1 && (
                                            <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 1</div>
                                        )}
                                        {gridType === 2 && (
                                            <div className="space-y-2">
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 1</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 2</div>
                                            </div>
                                        )}
                                        {gridType === 3 && (
                                            <div className="space-y-2">
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 1</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 2</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-xs font-black opacity-60 ${getFilterClass()}`}>FOTO 3</div>
                                            </div>
                                        )}
                                        {gridType === 4 && (
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-[10px] font-black opacity-60 ${getFilterClass()}`}>FOTO 1</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-[10px] font-black opacity-60 ${getFilterClass()}`}>FOTO 2</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-[10px] font-black opacity-60 ${getFilterClass()}`}>FOTO 3</div>
                                                <div className={`w-full aspect-[3/4] rounded bg-slate-400/20 border border-slate-400/10 flex items-center justify-center text-[10px] font-black opacity-60 ${getFilterClass()}`}>FOTO 4</div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Branding Mockup */}
                                    <div className="text-center pt-5 pb-1">
                                        <div className="text-[10px] font-black tracking-wider leading-none">ANTIGRAVITY PHOTO</div>
                                        <div className="text-[6px] tracking-widest font-bold opacity-75 mt-1">VIBE ENGINEERING</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: CAMERA CAPTURING SCREEN */}
                    {step === 2 && (
                        <div className="flex flex-col items-center max-w-2xl mx-auto bg-slate-950/40 border border-slate-800/80 backdrop-blur-xl rounded-3xl p-8 shadow-2xl relative overflow-hidden">
                            {/* Flash overlay */}
                            <div className={`absolute inset-0 bg-white z-50 pointer-events-none transition-opacity duration-150 ${flashActive ? 'opacity-100' : 'opacity-0'}`}></div>

                            <h2 className="text-2xl font-black text-white mb-6 tracking-tight text-center">
                                {isCapturing 
                                    ? `Berpose lah! Jepretan ${capturedPhotos.length + 1} dari ${getRequiredPhotoCount()}`
                                    : 'Kamera Siap'
                                }
                            </h2>

                            {/* Live Video Feed Container */}
                            <div className={`w-full max-w-lg bg-black rounded-2xl overflow-hidden border border-slate-850 shadow-2xl relative flex items-center justify-center overflow-hidden ${getCameraAspectRatioClass()}`}>
                                {isMockCamera ? (
                                    <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-indigo-950 to-pink-950 flex flex-col items-center justify-center p-6 text-center">
                                        {/* Animated scanner overlay */}
                                        <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-indigo-400 to-transparent top-0 animate-bounce" style={{ animationDuration: '4s' }}></div>
                                        <svg className="w-16 h-16 text-indigo-400/80 mb-4 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                        </svg>
                                        <span className="text-sm font-black text-indigo-350 uppercase tracking-widest leading-none">WEBCAM SIMULATOR ACTIVE</span>
                                        <span className="text-xs text-slate-500 font-bold mt-2">Mode Virtual Grafis - Sesi Simulasi</span>
                                    </div>
                                ) : (
                                    <video
                                        ref={videoRef}
                                        autoPlay
                                        playsInline
                                        muted
                                        className={`w-full h-full object-cover transform scale-x-[-1] ${getFilterClass()}`}
                                    />
                                )}

                                {/* Countdown Overlay */}
                                {countdown !== null && (
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-20">
                                        <span className="text-8xl font-black text-white drop-shadow-2xl scale-110 animate-ping absolute">
                                            {countdown}
                                        </span>
                                        <span className="text-8xl font-black text-white drop-shadow-2xl">
                                            {countdown}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Captured Small Previews */}
                            {capturedPhotos.length > 0 && (
                                <div className="flex justify-center space-x-3 mt-6">
                                    {capturedPhotos.map((photo, index) => (
                                        <div key={index} className="w-14 h-14 rounded-lg overflow-hidden border-2 border-indigo-500 shadow-lg">
                                            <img src={photo} alt={`Snap ${index}`} className="w-full h-full object-cover" />
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Capture Control Button */}
                            <div className="mt-8 flex space-x-4 w-full justify-center">
                                {!isCapturing ? (
                                    <>
                                        <button
                                            onClick={() => setStep(1)}
                                            className="px-6 py-4 bg-slate-900 border border-slate-800 hover:bg-slate-800 hover:text-white text-slate-400 font-bold rounded-2xl transition active:scale-98"
                                        >
                                            Kembali Pengaturan
                                        </button>
                                        <button
                                            onClick={runCaptureSequence}
                                            className="px-8 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-2xl shadow-lg shadow-indigo-500/20 transition active:scale-98 flex items-center space-x-2"
                                        >
                                            <svg className="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 20 20">
                                                <path fillRule="evenodd" d="M4 5a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2V7a2 2 0 00-2-2h-1.586a1 1 0 01-.707-.293l-1.12-1.12A1 1 0 0011.878 3H8.122a1 1 0 00-.707.293L6.293 4.707A1 1 0 015.586 5H4zm6 9a3 3 0 100-6 3 3 0 000 6z" clipRule="evenodd" />
                                            </svg>
                                            <span>Mulai Foto Beruntun!</span>
                                        </button>
                                    </>
                                ) : (
                                    <div className="py-3 px-6 bg-slate-900 border border-slate-800 rounded-full flex items-center space-x-3 text-sm text-indigo-400 font-bold">
                                        <div className="w-2.5 h-2.5 rounded-full bg-indigo-400 animate-ping"></div>
                                        <span>Proses Capture Berlangsung...</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* STEP 3: PREVIEW GRID & WHATSAPP DELIVER FORM */}
                    {step === 3 && (
                        <div className="grid md:grid-cols-12 gap-8 items-center max-w-3xl mx-auto">
                            {/* Panel Kiri: Snapshot Preview Grid */}
                            <div className="md:col-span-5 flex flex-col items-center">
                                <span className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-4">Ringkasan Foto Anda</span>
                                <div className={`w-full max-w-[280px] rounded-2xl p-4 border transition-all duration-300 shadow-2xl flex flex-col justify-between ${getThemeColors(themeId)}`}>
                                    
                                    <div className="space-y-2">
                                        {gridType === 1 && (
                                            <div className="w-full aspect-[3/4] rounded overflow-hidden shadow">
                                                <img src={capturedPhotos[0]} className="w-full h-full object-cover" />
                                            </div>
                                        )}
                                        {gridType === 2 && (
                                            <div className="space-y-2">
                                                {capturedPhotos.slice(0, 2).map((photo, i) => (
                                                    <div key={i} className="w-full aspect-[3/4] rounded overflow-hidden shadow">
                                                        <img src={photo} className="w-full h-full object-cover" />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {gridType === 3 && (
                                            <div className="space-y-2">
                                                {capturedPhotos.slice(0, 3).map((photo, i) => (
                                                    <div key={i} className="w-full aspect-[3/4] rounded overflow-hidden shadow">
                                                        <img src={photo} className="w-full h-full object-cover" />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        {gridType === 4 && (
                                            <div className="grid grid-cols-2 gap-2">
                                                {capturedPhotos.slice(0, 4).map((photo, i) => (
                                                    <div key={i} className="w-full aspect-[3/4] rounded overflow-hidden shadow">
                                                        <img src={photo} className="w-full h-full object-cover" />
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {/* Branding Mockup */}
                                    <div className="text-center pt-5 pb-1">
                                        <div className="text-[10px] font-black tracking-wider leading-none">ANTIGRAVITY PHOTO</div>
                                        <div className="text-[6px] tracking-widest font-bold opacity-75 mt-1">VIBE ENGINEERING</div>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setStep(1)}
                                    className="mt-4 text-xs font-semibold text-indigo-400 hover:text-indigo-300 underline"
                                >
                                    Ulangi Sesi Foto
                                </button>
                            </div>

                            {/* Panel Kanan: Form WhatsApp */}
                            <div className="md:col-span-7 bg-slate-950/40 border border-slate-800/80 backdrop-blur-xl rounded-3xl p-8 shadow-2xl">
                                <h2 className="text-2xl font-black text-white mb-4 tracking-tight flex items-center space-x-2">
                                    <span className="text-pink-400">02.</span>
                                    <span>Kirim Foto</span>
                                </h2>
                                <p className="text-sm text-slate-400 mb-6 leading-relaxed">
                                    Masukkan nomor WhatsApp Anda di bawah ini. Kami akan mengkompilasi foto pilihan Anda dan mengirimkan hasilnya secara otomatis melalui chat WhatsApp!
                                </p>

                                <form onSubmit={submitPhotos} className="space-y-5">
                                    <div>
                                        <label className="block text-xs uppercase tracking-widest text-slate-400 font-bold mb-2">Nomor WhatsApp</label>
                                        <div className="relative">
                                            <span className="absolute inset-y-0 left-0 pl-4 flex items-center text-slate-500 font-bold text-sm">
                                                WA
                                            </span>
                                            <input
                                                type="tel"
                                                required
                                                placeholder="Contoh: 08123456789 atau 628123456789"
                                                value={whatsappNumber}
                                                onChange={e => setWhatsappNumber(e.target.value)}
                                                disabled={isLoading}
                                                className="w-full pl-12 pr-4 py-3.5 bg-slate-900 border border-slate-800 rounded-xl text-white font-semibold text-sm placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all duration-200"
                                            />
                                        </div>
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold rounded-2xl shadow-xl shadow-emerald-500/20 transform active:scale-98 transition-all duration-150 flex items-center justify-center space-x-2 text-base disabled:opacity-50"
                                    >
                                        {isLoading ? (
                                            <>
                                                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                                </svg>
                                                <span>Mengolah Gambar & Mengirim...</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M12.011 20.29c-3.244 0-6.22-1.259-8.432-3.415l.003.001c-.131-.131-.22-.303-.251-.493l-.403-2.484c-.035-.213.031-.428.176-.587l.003-.003 1.954-2.146a.715.715 0 01.554-.239h.01a.722.722 0 01.517.202l1.62 1.583a.358.358 0 00.528-.02l5.776-6.621a.356.356 0 00-.037-.52l-1.572-1.294a.719.719 0 01-.22-.559v-.009c.005-.212.096-.407.251-.546l2.138-1.921c.159-.143.376-.205.587-.168l2.493.435c.187.033.352.124.48.254l.002.002c2.181 2.222 3.447 5.215 3.447 8.489 0 6.643-5.405 12.029-12.029 12.029zm-.011-20.29C5.367.001 0 5.368 0 12.012c0 2.112.551 4.097 1.518 5.83l-1.002 6.16c-.082.502.247.962.742 1.042l6.239 1.018A12.011 12.011 0 0012 24.023c6.644 0 12.012-5.368 12.012-12.012C24.012 5.368 18.644 0 12 0z" />
                                                </svg>
                                                <span>Kirim Foto via WhatsApp</span>
                                            </>
                                        )}
                                    </button>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: SUCCESS CONFIRMATION */}
                    {step === 4 && (
                        <div className="max-w-md mx-auto bg-slate-950/40 border border-slate-800/80 backdrop-blur-xl rounded-3xl p-8 shadow-2xl text-center flex flex-col items-center">
                            <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-6">
                                <svg className="w-8 h-8 animate-bounce" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                </svg>
                            </div>

                            <h2 className="text-3xl font-black text-white mb-3 tracking-tight">Foto Terkirim! 🚀</h2>
                            <p className="text-sm text-slate-400 mb-8 leading-relaxed">
                                Sesi photobooth berhasil diproses. Gambar grid akhir telah kami kirimkan ke nomor WhatsApp **{whatsappNumber}**. Silakan cek chat Anda!
                            </p>

                            {finalImageUrl && (
                                <div className="w-full space-y-4">
                                    <a
                                        href={`/photobooth/download/${finalImageUrl.split('/').pop()}`}
                                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold rounded-2xl shadow-xl shadow-indigo-500/20 transition flex items-center justify-center space-x-2 text-sm"
                                    >
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                        </svg>
                                        <span>Download Foto Langsung</span>
                                    </a>

                                    <a
                                        href={getWaMeUrl()}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-extrabold rounded-2xl shadow-xl shadow-emerald-500/20 transition flex items-center justify-center space-x-2 text-sm"
                                    >
                                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M12.011 20.29c-3.244 0-6.22-1.259-8.432-3.415l.003.001c-.131-.131-.22-.303-.251-.493l-.403-2.484c-.035-.213.031-.428.176-.587l.003-.003 1.954-2.146a.715.715 0 01.554-.239h.01a.722.722 0 01.517.202l1.62 1.583a.358.358 0 00.528-.02l5.776-6.621a.356.356 0 00-.037-.52l-1.572-1.294a.719.719 0 01-.22-.559v-.009c.005-.212.096-.407.251-.546l2.138-1.921c.159-.143.376-.205.587-.168l2.493.435c.187.033.352.124.48.254l.002.002c2.181 2.222 3.447 5.215 3.447 8.489 0 6.643-5.405 12.029-12.029 12.029zm-.011-20.29C5.367.001 0 5.368 0 12.012c0 2.112.551 4.097 1.518 5.83l-1.002 6.16c-.082.502.247.962.742 1.042l6.239 1.018A12.011 12.011 0 0012 24.023c6.644 0 12.012-5.368 12.012-12.012C24.012 5.368 18.644 0 12 0z" />
                                        </svg>
                                        <span>Buka WhatsApp & Kirim Sekarang</span>
                                    </a>
                                    
                                    <button
                                        onClick={() => {
                                            setStep(1);
                                            setCapturedPhotos([]);
                                            setWhatsappNumber('');
                                        }}
                                        className="w-full py-4 bg-slate-900 border border-slate-800 hover:bg-slate-850 text-slate-300 font-bold rounded-2xl transition text-sm"
                                    >
                                        Mulai Berfoto Lagi
                                    </button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </main>

            {/* Footer */}
            <footer className="border-t border-slate-800/80 bg-slate-950/20 py-6 text-center text-xs text-slate-500">
                <div className="max-w-6xl mx-auto px-6">
                    <p>© 2026 Antigravity Photobooth. Dikembangkan dengan Laravel 13, Inertia & React.</p>
                </div>
            </footer>

            {/* Hidden canvas for webcam frame captures */}
            <canvas ref={canvasRef} className="hidden" />
        </div>
    );
}
