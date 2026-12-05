(() => {
  const root = document.getElementById('overlay');
  const holder = document.querySelector('.brand-intro-bats');
  if (!root || !holder) return;

  // Replace the low-detail WebGL bat models with a photographic animated sprite.
  const oldCanvas = holder.querySelector('.brand-bats-webgl');
  if (oldCanvas) oldCanvas.remove();

  const style = document.createElement('style');
  style.textContent = `
    .brand-intro-bats { overflow: visible; }
    .brand-photo-bat {
      position: absolute;
      z-index: 2;
      display: block;
      width: var(--bat-size, 112px);
      height: var(--bat-size, 112px);
      object-fit: contain;
      pointer-events: none;
      opacity: 0;
      filter: drop-shadow(0 5px 10px rgba(0,0,0,.9)) drop-shadow(0 0 8px rgba(120,8,24,.32));
      animation: ghiel-photo-bat-flight 3.85s cubic-bezier(.2,.65,.3,1) both;
      animation-play-state: paused;
      will-change: transform, opacity;
    }
    .brand-intro-running .brand-photo-bat { animation-play-state: running; }
    .brand-loop-running .brand-photo-bat { animation-play-state: running; animation-duration: 8.5s; animation-timing-function: linear; animation-iteration-count: infinite; animation-delay: var(--bat-loop-delay,0s); }
    @keyframes ghiel-photo-bat-flight {
      0% { opacity: 0; transform: translate3d(var(--bat-from-x),var(--bat-from-y),0) scale(.42) rotate(var(--bat-tilt)); }
      12% { opacity: .98; }
      72% { opacity: .92; }
      100% { opacity: 0; transform: translate3d(var(--bat-to-x),var(--bat-to-y),0) scale(var(--bat-scale)) rotate(calc(var(--bat-tilt) * -1)); }
    }
    @media (prefers-reduced-motion: reduce) {
      .brand-intro-running .brand-photo-bat { animation-duration: 3.85s; }
    }
  `;
  document.head.appendChild(style);

  const asset = './assets/images/ghiel-bat-flight.gif';
  const flight = [
    { top: '3%', size: '104px', from: '-28vw', fy: '18px', to: '112vw', ty: '-24px', scale: '1.18', tilt: '-9deg' },
    { top: '24%', size: '126px', from: '-34vw', fy: '-22px', to: '116vw', ty: '10px', scale: '1.28', tilt: '7deg' },
    { top: '43%', size: '88px', from: '-22vw', fy: '12px', to: '110vw', ty: '-18px', scale: '1.1', tilt: '-5deg' },
    { top: '12%', size: '78px', from: '112vw', fy: '22px', to: '-32vw', ty: '-12px', scale: '.92', tilt: '8deg' },
    { top: '37%', size: '96px', from: '118vw', fy: '-16px', to: '-30vw', ty: '18px', scale: '1.05', tilt: '-7deg' }
  ];

  const bats = flight.map((spec) => {
    const img = document.createElement('img');
    img.className = 'brand-photo-bat';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.decoding = 'async';
    img.src = asset;
    img.style.top = spec.top;
    img.style.setProperty('--bat-size', spec.size);
    img.style.setProperty('--bat-from-x', spec.from);
    img.style.setProperty('--bat-from-y', spec.fy);
    img.style.setProperty('--bat-to-x', spec.to);
    img.style.setProperty('--bat-to-y', spec.ty);
    img.style.setProperty('--bat-scale', spec.scale);
    img.style.setProperty('--bat-tilt', spec.tilt);
    img.style.setProperty('--bat-loop-delay', (-flight.indexOf(spec)*1.55)+'s');
    holder.appendChild(img);
    return img;
  });

  let wasRunning = false;
  const syncIntro = () => {
    const running = root.classList.contains('brand-intro-running');
    if (running && !wasRunning) {
      // Restart every animated GIF on the same frame the smoke intro begins.
      bats.forEach((img) => {
        img.style.animation = 'none';
        img.src = asset + '?intro=' + Math.round(performance.now());
        void img.offsetWidth;
        img.style.animation = '';
      });
    }
    wasRunning = running;
  };
  new MutationObserver(syncIntro).observe(root, { attributes: true, attributeFilter: ['class'] });
  syncIntro();
})();
