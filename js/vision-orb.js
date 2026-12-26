/* KJRSEVA AI v4.0.0 — Camera Vision, Screen Capture, Fluid Orb / Jarvis HUD & Voice Call */

// ===== JARVIS VISUAL EYE & CAMERA VISION LOGIC =====
async function openCameraVisionModal() {
    const modal = document.getElementById('cameraVisionModal');
    const video = document.getElementById('cameraFeedVideo');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast("Camera API unavailable here. Open via HTTPS or use the Image Upload button.", 4200);
        return;
    }
    try {
        // Try mobile-friendly environment camera first
        try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ 
                video: { facingMode: { ideal: "environment" } } 
            });
        } catch(e) {
            cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
        video.srcObject = cameraStream;
        modal.style.display = 'flex';
    } catch (err) {
        showToast("Camera unavailable: " + err.message + " — use Image Upload instead.", 4200);
    }
}

function closeCameraVisionModal() {
    const modal = document.getElementById('cameraVisionModal');
    const video = document.getElementById('cameraFeedVideo');
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }
    video.srcObject = null;
    modal.style.display = 'none';
}

function snapPhotoFromCamera() {
    const video = document.getElementById('cameraFeedVideo');
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    attachedImageBase64 = canvas.toDataURL('image/jpeg', 0.85);
    attachedImageName = 'Camera_Capture_' + Date.now() + '.jpg';
    showAttachedImagePreview(attachedImageBase64, attachedImageName);
    closeCameraVisionModal();

    // Focus and suggest prompt
    const input = document.getElementById('chatInput');
    if (!input.value) {
        input.value = "Please analyze this camera photo in detail:";
    }
    input.focus();
}

async function captureScreenVision() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
        showToast("Screen capture is Desktop-only. On mobile, use Camera or Image Upload.", 4200);
        return;
    }
    try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const video = document.createElement('video');
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;

        await new Promise((resolve) => {
            if (video.readyState >= 1 && video.videoWidth > 0) return resolve();
            video.onloadedmetadata = () => resolve();
            setTimeout(resolve, 600);
        });
        await video.play();

        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

        stream.getTracks().forEach(t => t.stop());
        video.srcObject = null;

        attachedImageBase64 = canvas.toDataURL('image/jpeg', 0.8);
        attachedImageName = 'Screen_Capture_' + Date.now() + '.jpg';
        showAttachedImagePreview(attachedImageBase64, attachedImageName);

        const input = document.getElementById('chatInput');
        if (!input.value) {
            input.value = "Inspect this screen capture and explain what you see:";
        }
        input.focus();
    } catch (err) {
        console.warn("Screen capture cancelled or unavailable:", err);
    }
}

function handleImageFileUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
        attachedImageBase64 = evt.target.result;
        attachedImageName = file.name;
        showAttachedImagePreview(attachedImageBase64, attachedImageName);
        const input = document.getElementById('chatInput');
        if (!input.value) {
            input.value = `Analyze and extract data from this image (${file.name}):`;
        }
        input.focus();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
}

function showAttachedImagePreview(dataUrl, name) {
    const bar = document.getElementById('imagePreviewBar');
    const thumb = document.getElementById('imagePreviewThumb');
    const label = document.getElementById('imagePreviewName');
    thumb.src = dataUrl;
    label.innerText = name;
    bar.style.display = 'flex';
}

function removeAttachedImage() {
    attachedImageBase64 = null;
    attachedImageName = '';
    document.getElementById('imagePreviewBar').style.display = 'none';
    document.getElementById('imageFileInput').value = '';
}

// HUD VISUAL MODE SWITCHER
function setHudVisualMode(mode) {
    hudVisualMode = mode;
    document.getElementById('btnModeOrb').className = 'hud-mode-btn ' + (mode === 'orb' ? 'active' : '');
    document.getElementById('btnModeHud').className = 'hud-mode-btn ' + (mode === 'hud' ? 'active' : '');
    document.getElementById('btnModeVideo').className = 'hud-mode-btn ' + (mode === 'video' ? 'active' : '');

    const videoBg = document.getElementById('callVideoBg');
    if (mode === 'video') {
        startCallVideo();
    } else {
        stopCallVideo();
    }
}

async function toggleCallVideoMode() {
    if (hudVisualMode === 'video') {
        setHudVisualMode('hud');
    } else {
        setHudVisualMode('video');
    }
}

async function startCallVideo() {
    const videoBg = document.getElementById('callVideoBg');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast("Camera API unavailable in this browser.");
        setHudVisualMode('hud');
        return;
    }
    try {
        if (!callVideoStream) {
            try {
                callVideoStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'user' } } });
            } catch (e) {
                callVideoStream = await navigator.mediaDevices.getUserMedia({ video: true });
            }
        }
        videoBg.srcObject = callVideoStream;
        videoBg.style.display = 'block';
    } catch (err) {
        showToast("Camera unavailable: " + err.message);
        setHudVisualMode('hud');
    }
}

function stopCallVideo() {
    const videoBg = document.getElementById('callVideoBg');
    if (callVideoStream) {
        callVideoStream.getTracks().forEach(t => t.stop());
        callVideoStream = null;
    }
    videoBg.srcObject = null;
    videoBg.style.display = 'none';
}

// ===== CHATGPT ADVANCED FLUID ORB VISUALIZER ENGINE =====
function initVoiceOrbVisualizer() {
    const canvas = document.getElementById('voiceOrbCanvas');
    const ctx = canvas.getContext('2d');
    let angle = 0;
    let hudAngle1 = 0;
    let hudAngle2 = 0;

    function renderOrb() {
        if (!inCallMode) {
            orbAnimRunning = false;
            return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;

        angle += (orbState === 'thinking' ? 0.08 : (orbState === 'speaking' ? 0.05 : 0.02));
        hudAngle1 += (orbState === 'thinking' ? 0.04 : 0.015);
        hudAngle2 -= (orbState === 'thinking' ? 0.03 : 0.01);

        if (hudVisualMode === 'hud' || hudVisualMode === 'video') {
            // ===== JARVIS HOLOGRAPHIC HUD / ARC REACTOR =====
            ctx.save();

            // Outer segmented ring
            ctx.beginPath();
            ctx.arc(cx, cy, 115, hudAngle1, hudAngle1 + Math.PI * 1.4);
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.7)';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(cx, cy, 115, hudAngle1 + Math.PI * 1.55, hudAngle1 + Math.PI * 1.95);
            ctx.strokeStyle = 'rgba(139, 92, 246, 0.7)';
            ctx.lineWidth = 2.5;
            ctx.stroke();

            // Intermediate dashed ring
            ctx.beginPath();
            ctx.setLineDash([8, 6]);
            ctx.arc(cx, cy, 96, hudAngle2, hudAngle2 + Math.PI * 2);
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.45)';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            ctx.setLineDash([]);

            // Degree Tick Marks
            ctx.fillStyle = 'rgba(0, 242, 254, 0.75)';
            ctx.font = '9px monospace';
            ctx.fillText('0°', cx + 120, cy + 3);
            ctx.fillText('90°', cx - 8, cy + 130);
            ctx.fillText('180°', cx - 140, cy + 3);
            ctx.fillText('270°', cx - 12, cy - 120);

            // Crosshair Reticle
            ctx.beginPath();
            ctx.moveTo(cx - 30, cy); ctx.lineTo(cx + 30, cy);
            ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy + 30);
            ctx.strokeStyle = 'rgba(0, 242, 254, 0.25)';
            ctx.lineWidth = 1;
            ctx.stroke();

            // Center Glowing Core (Arc Reactor)
            let coreRadius = (orbState === 'speaking' ? 44 + Math.sin(angle * 6) * 12 : (orbState === 'listening' ? 40 + Math.sin(angle * 2) * 5 : 36));
            const coreGrad = ctx.createRadialGradient(cx, cy, 5, cx, cy, coreRadius + 15);
            coreGrad.addColorStop(0, '#ffffff');
            coreGrad.addColorStop(0.3, '#00f2fe');
            coreGrad.addColorStop(0.7, orbState === 'thinking' ? '#8b5cf6' : '#3b82f6');
            coreGrad.addColorStop(1, 'transparent');

            ctx.beginPath();
            ctx.arc(cx, cy, coreRadius, 0, Math.PI * 2);
            ctx.fillStyle = coreGrad;
            ctx.fill();

            // Equalizer Audio Spectrum Bars (16 radial bars)
            const barCount = 18;
            for (let i = 0; i < barCount; i++) {
                const barAngle = (i * (Math.PI * 2 / barCount)) + hudAngle1 * 0.5;
                let barHeight = (orbState === 'speaking' ? 12 + Math.sin(angle * 4 + i) * 16 : (orbState === 'listening' ? 6 + Math.sin(angle + i) * 6 : 4));
                const bx1 = cx + Math.cos(barAngle) * (coreRadius + 8);
                const by1 = cy + Math.sin(barAngle) * (coreRadius + 8);
                const bx2 = cx + Math.cos(barAngle) * (coreRadius + 8 + barHeight);
                const by2 = cy + Math.sin(barAngle) * (coreRadius + 8 + barHeight);

                ctx.beginPath();
                ctx.moveTo(bx1, by1);
                ctx.lineTo(bx2, by2);
                ctx.strokeStyle = i % 2 === 0 ? '#00f2fe' : '#a78bfa';
                ctx.lineWidth = 2.5;
                ctx.stroke();
            }

            // Telemetry Text
            ctx.fillStyle = '#00f2fe';
            ctx.font = '8px monospace';
            ctx.fillText('JARVIS OPTIC HUD', cx - 44, cy - 65);
            ctx.fillText(orbState === 'speaking' ? 'AUDIO: TRANSMITTING' : (orbState === 'thinking' ? 'CORE: PROCESSING' : 'SENSORS: ACTIVE'), cx - 48, cy + 74);

            ctx.restore();
        } else {
            // ===== CHATGPT FLUID ORB =====

        // Pulse radius based on state

        // Pulsing radius based on state
        let baseRadius = 80;
        if (orbState === 'listening') {
            baseRadius = 85 + Math.sin(angle * 2) * 8;
        } else if (orbState === 'thinking') {
            baseRadius = 75 + Math.sin(angle * 4) * 6;
        } else if (orbState === 'speaking') {
            baseRadius = 90 + Math.sin(angle * 6) * 15;
        }

        // 4-Node Multi-Color Glowing Gradient Orb
        const gradient = ctx.createRadialGradient(
            cx + Math.cos(angle) * 20, 
            cy + Math.sin(angle) * 20, 
            10, 
            cx, 
            cy, 
            baseRadius + 30
        );

        if (orbState === 'listening') {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.25, '#00f2fe');
            gradient.addColorStop(0.65, '#3b82f6');
            gradient.addColorStop(1, 'transparent');
        } else if (orbState === 'thinking') {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.3, '#c084fc');
            gradient.addColorStop(0.7, '#8b5cf6');
            gradient.addColorStop(1, 'transparent');
        } else if (orbState === 'speaking') {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.2, '#38bdf8');
            gradient.addColorStop(0.6, '#00f2fe');
            gradient.addColorStop(0.9, '#6366f1');
            gradient.addColorStop(1, 'transparent');
        } else {
            gradient.addColorStop(0, '#ffffff');
            gradient.addColorStop(0.3, '#38bdf8');
            gradient.addColorStop(0.7, '#1e3a8a');
            gradient.addColorStop(1, 'transparent');
        }

        ctx.beginPath();
        ctx.arc(cx, cy, baseRadius + 20, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Swirling Particles / Fluid Nodes
        const nodeCount = 4;
        for (let i = 0; i < nodeCount; i++) {
            const nodeAngle = angle + (i * (Math.PI * 2 / nodeCount));
            const nx = cx + Math.cos(nodeAngle) * (baseRadius * 0.65);
            const ny = cy + Math.sin(nodeAngle) * (baseRadius * 0.65);

            ctx.beginPath();
            ctx.arc(nx, ny, 14, 0, Math.PI * 2);
            ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 242, 254, 0.85)' : 'rgba(139, 92, 246, 0.85)';
            ctx.fill();
        }
        } // End of else (fluid orb)

        requestAnimationFrame(renderOrb);
    }
    window._startOrbLoop = function() {
        if (!orbAnimRunning) {
            orbAnimRunning = true;
            requestAnimationFrame(renderOrb);
        }
    };
}

let micWatchdogInterval = null;
let interimSendTimer = null;
let pendingInterimText = '';
let micPermissionDenied = false;
let lastUtteranceText = '';
let lastUtteranceTime = 0;

function clearMicTimers() {
    if (interimSendTimer) {
        clearTimeout(interimSendTimer);
        interimSendTimer = null;
    }
    pendingInterimText = '';
}

function submitSpokenPhrase(rawPhrase) {
    const spoken = String(rawPhrase || '').trim();
    if (!spoken || !inCallMode || isSpeaking || isCallMuted) return;
    if (isGenerating) {
        const st = document.getElementById('callStatusText');
        if (st) st.innerHTML = '<i class="fa-solid fa-hourglass-half"></i> <span>Ek second, jawaab aa raha hai...</span>';
        return;
    }
    // Duplicate guard (Android Chrome sometimes emits the same final phrase twice)
    const now = Date.now();
    if (spoken.toLowerCase() === lastUtteranceText && (now - lastUtteranceTime) < 2500) {
        return;
    }
    lastUtteranceText = spoken.toLowerCase();
    lastUtteranceTime = now;
    clearMicTimers();

    const cmdResult = tryHandleVoiceCommand(spoken);
    if (cmdResult.handled) {
        orbState = 'listening';
        if (cmdResult.reply) speakCallResponse(cmdResult.reply);
        return;
    }
    orbState = 'thinking';
    const st = document.getElementById('callStatusText');
    if (st) st.innerHTML = '<i class="fa-solid fa-brain"></i> <span>Soch raha hoon...</span>';
    sendMessage(spoken);
}

// VOICE CALL CONTROL LOGIC
function startVoiceCallMode() {
    // Stop inline input mic to prevent dual-mic conflict
    if (inputSpeechRec) {
        try { inputSpeechRec.stop(); } catch(e) {}
        inputSpeechRec = null;
        const micIcon = document.getElementById('inputMicIcon');
        if (micIcon) micIcon.style.color = '';
    }

    inCallMode = true;
    isCallMuted = false;
    isSpeaking = false;
    if (typeof unlockHumanSpeech === 'function') unlockHumanSpeech();
    micPermissionDenied = false;
    lastUtteranceText = '';
    lastUtteranceTime = 0;
    orbState = 'listening';

    const muteBtn = document.getElementById('callMuteBtn');
    if (muteBtn) {
        muteBtn.className = 'call-circle-btn active-mic';
        muteBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
    }

    updateCallModelLabel();
    document.getElementById('callDurationTimer').innerText = '00:00';
    document.getElementById('callSubtitles').innerText = '"Sun raha hoon... Hindi ya English mein boliye!"';
    document.getElementById('callStatusText').innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Sun raha hoon... boliye</span>';
    document.getElementById('voiceCallModal').style.display = 'flex';
    if (window._startOrbLoop) window._startOrbLoop();

    callSeconds = 0;
    clearInterval(callTimerInterval);
    callTimerInterval = setInterval(() => {
        callSeconds++;
        const mins = String(Math.floor(callSeconds / 60)).padStart(2, '0');
        const secs = String(callSeconds % 60).padStart(2, '0');
        document.getElementById('callDurationTimer').innerText = `${mins}:${secs}`;
    }, 1000);

    // Watchdog auto-revives mic if Android Chrome / Edge silently drops it
    clearInterval(micWatchdogInterval);
    micWatchdogInterval = setInterval(() => {
        if (inCallMode && !isSpeaking && !isCallMuted && !isListening && !micPermissionDenied && !isGenerating) {
            startCallSpeechRecognition();
        }
    }, 2500);

    startCallSpeechRecognition();
}

function endVoiceCallMode() {
    inCallMode = false;
    isSpeaking = false;
    isCallMuted = false;
    micPermissionDenied = false;
    clearMicTimers();
    clearInterval(micWatchdogInterval);
    micWatchdogInterval = null;
    document.getElementById('voiceCallModal').style.display = 'none';
    clearInterval(callTimerInterval);
    stopCallSpeechRecognition();
    if (typeof cancelHumanSpeech === 'function') {
        cancelHumanSpeech();
    } else if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
    }
    orbState = 'idle';
    stopCallVideo();
    setHudVisualMode('orb');
}

function startCallSpeechRecognition() {
    if (!inCallMode || isSpeaking || isCallMuted) return;
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        showToast("Speech recognition needs Google Chrome or Microsoft Edge.", 4200);
        return;
    }

    // Always clean up any previous instance to avoid InvalidStateError on restart
    stopCallSpeechRecognition();

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    recognition = rec;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = getVoicePrefs().lang || 'hi-IN'; // Default Hindi, supports Hinglish & English

    rec.onstart = function() {
        if (recognition !== rec) return;
        isListening = true;
        micPermissionDenied = false;
        if (!isSpeaking && !isGenerating) {
            orbState = 'listening';
            const st = document.getElementById('callStatusText');
            if (st) st.innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Sun raha hoon... boliye</span>';
        }
    };

    rec.onresult = function(event) {
        if (recognition !== rec || isSpeaking || isCallMuted) return;
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
                finalTranscript += event.results[i][0].transcript;
            } else {
                interimTranscript += event.results[i][0].transcript;
            }
        }

        const currentText = (finalTranscript || interimTranscript).trim();
        if (currentText) {
            const sub = document.getElementById('callSubtitles');
            if (sub) sub.innerText = `"${currentText}"`;
        }

        if (finalTranscript.trim()) {
            submitSpokenPhrase(finalTranscript.trim());
            return;
        }

        // Silence auto-send fallback (fixes Android Chrome hanging on interim results!)
        if (interimTranscript.trim()) {
            pendingInterimText = interimTranscript.trim();
            if (interimSendTimer) clearTimeout(interimSendTimer);
            interimSendTimer = setTimeout(() => {
                if (pendingInterimText && inCallMode && !isSpeaking && !isCallMuted && !isGenerating) {
                    const phrase = pendingInterimText;
                    pendingInterimText = '';
                    submitSpokenPhrase(phrase);
                }
            }, 1500);
        }
    };

    rec.onerror = function(event) {
        if (recognition !== rec) return;
        const err = event.error;
        if (err === 'no-speech' || err === 'aborted') {
            // Normal silence timeout — let onend/watchdog smoothly revive a fresh instance
            return;
        }
        console.warn("Speech recognition notice:", err);
        const st = document.getElementById('callStatusText');
        if (err === 'not-allowed' || err === 'service-not-allowed') {
            micPermissionDenied = true;
            stopCallSpeechRecognition();
            if (st) st.innerHTML = '<i class="fa-solid fa-microphone-slash"></i> <span>Mic permission blocked — Allow mic & tap orb</span>';
            showToast('Please allow Microphone permission in browser address bar.', 4500);
        } else if (err === 'audio-capture') {
            stopCallSpeechRecognition();
            if (st) st.innerHTML = '<i class="fa-solid fa-microphone-slash"></i> <span>No microphone found / busy. Tap orb to retry.</span>';
        } else if (err === 'network') {
            if (st) st.innerHTML = '<i class="fa-solid fa-wifi"></i> <span>Voice network hiccup — reconnecting...</span>';
        }
    };

    rec.onend = function() {
        if (recognition !== rec) return;
        isListening = false;
        recognition = null;
        // Always spawn a FRESH instance (fixes dead-instance restart bug on Android Chrome & Edge!)
        if (inCallMode && !isSpeaking && !isCallMuted && !micPermissionDenied) {
            setTimeout(() => {
                if (inCallMode && !isSpeaking && !isCallMuted && !isListening && !micPermissionDenied) {
                    startCallSpeechRecognition();
                }
            }, 250);
        }
    };

    try {
        rec.start();
    } catch (e) {
        isListening = false;
        recognition = null;
        setTimeout(() => {
            if (inCallMode && !isSpeaking && !isCallMuted && !isListening && !micPermissionDenied) {
                startCallSpeechRecognition();
            }
        }, 500);
    }
}

function stopCallSpeechRecognition() {
    clearMicTimers();
    if (recognition) {
        const old = recognition;
        recognition = null;
        old.onstart = null;
        old.onend = null;
        old.onerror = null;
        old.onresult = null;
        try { old.stop(); } catch(e) {}
    }
    isListening = false;
}

function speakCallResponse(text) {
    stopCallSpeechRecognition();
    const clean = cleanTextForHumanSpeech(text);
    const shortSub = clean.length > 220 ? clean.slice(0, 220) + '...' : (clean || String(text || '').slice(0, 220));
    const subEl = document.getElementById('callSubtitles');
    const stEl = document.getElementById('callStatusText');
    // Always display AI reply immediately even if browser blocks or lacks speech audio!
    if (subEl && shortSub) subEl.innerText = shortSub;

    if (!('speechSynthesis' in window)) {
        isSpeaking = false;
        orbState = 'listening';
        if (stEl) stEl.innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Audio unavailable — reply shown above</span>';
        setTimeout(() => { if (inCallMode && !isCallMuted && !isSpeaking) startCallSpeechRecognition(); }, 800);
        return;
    }
    isSpeaking = true;
    orbState = 'speaking';
    if (stEl) stEl.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>KJRSEVA AI Speaking...</span>';

    speakHumanText(text, {
        onStart: () => {
            isSpeaking = true;
            orbState = 'speaking';
            if (stEl) stEl.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>KJRSEVA AI Speaking...</span>';
            if (subEl && shortSub) subEl.innerText = shortSub;
        },
        onEnd: () => {
            isSpeaking = false;
            if (!inCallMode) return;
            if (isCallMuted) {
                orbState = 'idle';
                if (stEl) stEl.innerHTML = '<i class="fa-solid fa-microphone-slash"></i> <span>Microphone Muted</span>';
            } else {
                orbState = 'listening';
                if (stEl) stEl.innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Sun raha hoon... boliye</span>';
                startCallSpeechRecognition();
            }
        }
    });
}

function handleOrbClick() {
    if (typeof unlockHumanSpeech === 'function') unlockHumanSpeech();
    if (isSpeaking) {
        interruptCallSpeaker();
    } else if (!isCallMuted) {
        // Tap orb anytime to force-wake the microphone immediately!
        micPermissionDenied = false;
        orbState = 'listening';
        const st = document.getElementById('callStatusText');
        if (st) st.innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Mic restarted — boliye...</span>';
        startCallSpeechRecognition();
    }
}

function interruptCallSpeaker() {
    cancelHumanSpeech();
    isSpeaking = false;
    if (isCallMuted) {
        orbState = 'idle';
        document.getElementById('callStatusText').innerHTML = '<i class="fa-solid fa-microphone-slash"></i> <span>Stopped (Mic Muted)</span>';
        document.getElementById('callSubtitles').innerText = 'Tap Mute to unmute and speak.';
    } else {
        orbState = 'listening';
        document.getElementById('callStatusText').innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Listening...</span>';
        document.getElementById('callSubtitles').innerText = 'Interrupted. Speak your next question!';
        startCallSpeechRecognition();
    }
}

function toggleCallMute() {
    isCallMuted = !isCallMuted;
    const btn = document.getElementById('callMuteBtn');
    if (isCallMuted) {
        stopCallSpeechRecognition();
        if (isSpeaking && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
            isSpeaking = false;
        }
        orbState = 'idle';
        btn.className = 'call-circle-btn';
        btn.innerHTML = '<i class="fa-solid fa-microphone-slash"></i>';
        document.getElementById('callStatusText').innerHTML = '<i class="fa-solid fa-microphone-slash"></i> <span>Microphone Muted</span>';
    } else {
        orbState = 'listening';
        btn.className = 'call-circle-btn active-mic';
        btn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
        document.getElementById('callStatusText').innerHTML = '<i class="fa-solid fa-microphone"></i> <span>Listening to your voice...</span>';
        startCallSpeechRecognition();
    }
}
