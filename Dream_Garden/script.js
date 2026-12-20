const canvas = document.getElementById("animationCanvas");
const ctx = canvas.getContext("2d", { alpha: false });

const startScreen = document.getElementById("startScreen");
const startButton = document.getElementById("startButton");
const statusText = document.getElementById("status");
const intro = document.getElementById("intro");

const reference = new Image();
reference.src = "assets/dream_garden_reference.jpg";

let W = 0;
let H = 0;
let particles = [];
let started = false;
let ready = false;
let startTime = 0;
let youtubePlayer = null;
let youtubeReady = false;
let lastStatus = "";
let finalLayer = document.createElement("canvas");

const MAX_PARTICLES = 36000;
const FORM_DURATION = 7;

function random(min, max) {
    return Math.random() * (max - min) + min;
}

function setStatus(message) {
    if (statusText && lastStatus !== message) {
        statusText.textContent = message;
        lastStatus = message;
    }
}

function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (reference.complete && reference.naturalWidth > 0) {
        buildParticles();
    }
}

window.addEventListener("resize", resizeCanvas);

function buildParticles() {
    if (!W || !H || !reference.naturalWidth) return;

    ready = false;
    particles = [];

    const imageRatio =
        reference.naturalWidth / reference.naturalHeight;

    const screenRatio = W / H;

    let drawW;
    let drawH;

    if (imageRatio > screenRatio) {
        drawW = W;
        drawH = W / imageRatio;
    } else {
        drawH = H;
        drawW = H * imageRatio;
    }

    const offsetX = (W - drawW) / 2;
    const offsetY = (H - drawH) / 2;

    const off = document.createElement("canvas");
    off.width = W;
    off.height = H;

    const sampleCtx = off.getContext("2d", {
        willReadFrequently: true
    });

    sampleCtx.fillStyle = "#020305";
    sampleCtx.fillRect(0, 0, W, H);

    sampleCtx.imageSmoothingEnabled = true;
    sampleCtx.imageSmoothingQuality = "high";

    sampleCtx.drawImage(
        reference,
        offsetX,
        offsetY,
        drawW,
        drawH
    );

    const imageData = sampleCtx.getImageData(
        0, 0, W, H
    ).data;

    const step = Math.max(
        3.5,
        Math.sqrt((drawW * drawH) / MAX_PARTICLES)
    );

    const targets = [];

    for (let y = offsetY + step / 2;
         y < offsetY + drawH;
         y += step) {

        for (let x = offsetX + step / 2;
             x < offsetX + drawW;
             x += step) {

            const px = Math.min(W - 1, Math.floor(x));
            const py = Math.min(H - 1, Math.floor(y));

            const index = (py * W + px) * 4;

            const r = imageData[index];
            const g = imageData[index + 1];
            const b = imageData[index + 2];

            targets.push({
                x: x + random(-0.35, 0.35),
                y: y + random(-0.35, 0.35),
                color: `rgb(${r},${g},${b})`
            });
        }
    }

    particles = targets.map(point => ({
        x: random(0, W),
        y: random(0, H),

        startX: 0,
        startY: 0,

        targetX: point.x,
        targetY: point.y,

        color: point.color,

        size: random(1.35, 2.15),
        phase: random(0, Math.PI * 2),
        initialized: false
    }));

    buildFinalLayer();

    ready = true;

    console.log(
        "Dream Garden particles:",
        particles.length
    );

    setStatus("The garden is waiting for you...");
}

function buildFinalLayer() {
    finalLayer.width = W;
    finalLayer.height = H;

    const layerCtx = finalLayer.getContext("2d");

    layerCtx.fillStyle = "#020305";
    layerCtx.fillRect(0, 0, W, H);

    for (const p of particles) {
        layerCtx.fillStyle = p.color;
        layerCtx.beginPath();
        layerCtx.arc(
            p.targetX,
            p.targetY,
            p.size,
            0,
            Math.PI * 2
        );
        layerCtx.fill();
    }
}

function drawBackground() {
    ctx.fillStyle = "#020305";
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(
        W / 2,
        H / 2,
        10,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.7
    );

    glow.addColorStop(0, "rgba(25,55,50,0.16)");
    glow.addColorStop(1, "rgba(0,0,0,0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
}

function drawScattered(time) {
    for (const p of particles) {
        const x =
            p.x + Math.sin(time * 0.0004 + p.phase) * 3;

        const y =
            p.y + Math.cos(time * 0.0005 + p.phase) * 3;

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

function drawForming(time) {
    const elapsed = (time - startTime) / 1000;

    const progress = Math.min(
        1,
        Math.max(0, elapsed / FORM_DURATION)
    );

    const ease = progress * progress * (3 - 2 * progress);

    for (const p of particles) {
        if (!p.initialized) {
            p.startX = p.x;
            p.startY = p.y;
            p.initialized = true;
        }

        const x =
            p.startX + (p.targetX - p.startX) * ease;

        const y =
            p.startY + (p.targetY - p.startY) * ease;

        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    if (progress < 1) {
        setStatus("Thousands of particles are gathering...");
    } else {
        setStatus("Dream Garden is alive...");
    }

    return progress;
}

/* Flying particle birds */

function drawBird(time, centerX, centerY, scale, phase) {
    const flap = Math.sin(time * 0.006 + phase);

    const wingLift = flap * 9 * scale;

    const birdPoints = [];

    // Bird body
    for (let i = 0; i < 13; i++) {
        const angle = (i / 13) * Math.PI * 2;

        birdPoints.push({
            x: Math.cos(angle) * 7 * scale,
            y: Math.sin(angle) * 3.5 * scale,
            color: "#d9fff4"
        });
    }

    // Head
    for (let i = 0; i < 7; i++) {
        const angle = (i / 7) * Math.PI * 2;

        birdPoints.push({
            x: 7 * scale + Math.cos(angle) * 3 * scale,
            y: -2 * scale + Math.sin(angle) * 3 * scale,
            color: "#aafff2"
        });
    }

    // Left wing
    for (let i = 0; i <= 15; i++) {
        const t = i / 15;

        birdPoints.push({
            x: -2 * scale - t * 23 * scale,
            y: -t * 12 * scale - wingLift * t,
            color: i % 3 === 0 ? "#ffffff" : "#64e8e2"
        });
    }

    // Right wing
    for (let i = 0; i <= 15; i++) {
        const t = i / 15;

        birdPoints.push({
            x: 2 * scale + t * 23 * scale,
            y: -t * 12 * scale - wingLift * t,
            color: i % 3 === 0 ? "#ffffff" : "#64e8e2"
        });
    }

    // Tail
    for (let i = 0; i < 5; i++) {
        birdPoints.push({
            x: -10 * scale - i * 2 * scale,
            y: i * 1.5 * scale,
            color: "#8ef5e5"
        });
    }

    for (const point of birdPoints) {
        const x = centerX + point.x;
        const y = centerY + point.y;

        ctx.globalAlpha = 0.95;
        ctx.fillStyle = point.color;

        ctx.beginPath();
        ctx.arc(
            x,
            y,
            Math.max(1.1, scale * 1.25),
            0,
            Math.PI * 2
        );
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

function drawBirds(time) {
    const travel = (time * 0.025) % (W + 300);

    const birds = [
        {
            x: travel - 100,
            y: H * 0.19,
            scale: 0.9,
            phase: 0
        },
        {
            x: (travel * 0.72 + W * 0.42) % (W + 250) - 100,
            y: H * 0.25,
            scale: 0.65,
            phase: 2
        },
        {
            x: (travel * 0.55 + W * 0.75) % (W + 250) - 100,
            y: H * 0.14,
            scale: 0.55,
            phase: 4
        }
    ];

    for (const bird of birds) {
        drawBird(
            time,
            bird.x,
            bird.y + Math.sin(time * 0.001 + bird.phase) * 5,
            bird.scale,
            bird.phase
        );
    }
}

function animate(time) {
    requestAnimationFrame(animate);

    drawBackground();

    if (!ready) {
        ctx.fillStyle = "#d8e8e0";
        ctx.font = "15px Arial";
        ctx.textAlign = "center";
        ctx.fillText(
            "Preparing the particles...",
            W / 2,
            H / 2
        );
        return;
    }

    if (!started) {
        drawScattered(time);
        return;
    }

    const progress = drawForming(time);

    if (progress >= 1) {
        ctx.globalAlpha = 1;
        ctx.drawImage(finalLayer, 0, 0);

        drawBirds(time);
    }
}

function startExperience() {
    if (!ready || started) return;

    started = true;
    startTime = performance.now();

    startScreen.style.display = "none";

    if (intro) {
        intro.style.display = "none";
    }

    setStatus("The journey begins...");

    if (youtubeReady && youtubePlayer) {
        youtubePlayer.playVideo();
    }
}

startButton.addEventListener("click", startExperience);

reference.onload = function () {
    buildParticles();
};

reference.onerror = function () {
    ready = false;

    setStatus(
        "Image not found: check the assets folder."
    );

    console.error(
        "Cannot load assets/dream_garden_reference.jpg"
    );
};

window.onYouTubeIframeAPIReady = function () {
    youtubePlayer = new YT.Player("youtubePlayer", {
        height: "1",
        width: "1",

        videoId: "tVSRk39VGQE",

        playerVars: {
            autoplay: 0,
            controls: 0,
            playsinline: 1
        },

        events: {
            onReady: function () {
                youtubeReady = true;

                if (started) {
                    youtubePlayer.playVideo();
                }
            }
        }
    });
};

resizeCanvas();
requestAnimationFrame(animate);