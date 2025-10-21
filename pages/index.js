import { useEffect, useRef, useState } from 'react'

export default function Home() {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [started, setStarted] = useState(false)
  const [score, setScore] = useState(0)
  const [gameOver, setGameOver] = useState(false)
  const stateRef = useRef({})

  useEffect(() => {
    // initialize state
    stateRef.current = {
      player: { x: 150, y: 180, w: 28, h: 10, speed: 3 },
      bullets: [],
      aliens: [],
      alienDir: 1,
      lastShot: 0,
      tick: 0
    }
    // resize canvas to monitor screen area (we'll use 320x240 virtual)
    const canvas = canvasRef.current
    canvas.width = 320
    canvas.height = 240

    const handleKey = (e) => {
      const st = stateRef.current
      if (!started && e.code === 'Space') {
        startGame()
      } else if (gameOver && e.key.toLowerCase() === 'r') {
        startGame()
      } else if (e.code === 'Space' && started && !gameOver) {
        const now = performance.now()
        if (now - st.lastShot > 220) {
          st.bullets.push({ x: st.player.x + st.player.w/2 - 2, y: st.player.y - 6, w:4, h:6 })
          st.lastShot = now
        }
      } else if (e.code === 'ArrowLeft') {
        st.player.left = true
      } else if (e.code === 'ArrowRight') {
        st.player.right = true
      }
    }
    const handleKeyUp = (e) => {
      const st = stateRef.current
      if (e.code === 'ArrowLeft') st.player.left = false
      if (e.code === 'ArrowRight') st.player.right = false
    }

    window.addEventListener('keydown', handleKey)
    window.addEventListener('keyup', handleKeyUp)

    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [started, gameOver])

  useEffect(() => {
    let raf
    const loop = () => {
      step()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  function startGame() {
    const st = stateRef.current
    st.bullets = []
    st.aliens = []
    st.alienDir = 1
    st.tick = 0
    setScore(0)
    setGameOver(false)
    setStarted(true)
    // spawn alien rows
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        st.aliens.push({ x: 16 + c*36, y: 10 + r*22, w: 20, h: 12, alive: true })
      }
    }
  }

  function step() {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    const st = stateRef.current

    // clear screen (virtual)
    ctx.fillStyle = 'black'
    ctx.fillRect(0,0,320,240)

    // HUD / retro text
    ctx.fillStyle = '#7CFC00' // lime
    ctx.font = '10px monospace'
    ctx.fillText('INTAKE WINDOW ACTIVE', 8, 12)
    ctx.fillText('PRESELECTED SUBJECTS: DEFEND', 8, 24)
    ctx.fillText('SCORE: ' + String(score).padStart(4,'0'), 220, 12)

    if (!started) {
      ctx.font = '12px monospace'
      ctx.fillText('PRESS [SPACE] TO BEGIN', 80, 120)
      drawCanvasToScreen(ctx)
      return
    }

    // move player
    if (st.player.left) st.player.x -= st.player.speed
    if (st.player.right) st.player.x += st.player.speed
    st.player.x = Math.max(6, Math.min(320 - st.player.w - 6, st.player.x))

    // draw player
    ctx.fillStyle = '#7CFC00'
    ctx.fillRect(st.player.x, st.player.y, st.player.w, st.player.h)
    // small antenna
    ctx.fillRect(st.player.x + st.player.w/2 - 1, st.player.y - 4, 2, 4)

    // bullets
    for (let i = st.bullets.length -1; i >= 0; i--) {
      const b = st.bullets[i]
      b.y -= 6
      ctx.fillRect(b.x, b.y, b.w, b.h)
      if (b.y + b.h < 0) st.bullets.splice(i,1)
    }

    // aliens movement (simple side to side, step down occasionally)
    st.tick++
    if (st.tick % 30 === 0) {
      // check edges
      let minX = Infinity, maxX = -Infinity
      st.aliens.forEach(a => { if (a.alive) { minX = Math.min(minX,a.x); maxX = Math.max(maxX,a.x) } })
      if (minX === Infinity) {
        // all dead -> win / respawn with faster
        st.aliens = []
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 8; c++) {
            st.aliens.push({ x: 16 + c*36, y: 10 + r*22, w: 20, h: 12, alive: true })
          }
        }
        // speed up slightly
        st.alienDir *= 1.02
      } else {
        if (maxX + st.alienDir*8 > 300 || minX + st.alienDir*8 < 6) {
          // step down and reverse
          st.aliens.forEach(a => { a.y += 12 })
          st.alienDir *= -1
        } else {
          st.aliens.forEach(a => { a.x += st.alienDir*8 })
        }
      }
    }

    // draw aliens
    ctx.fillStyle = '#00FF66'
    for (let ai = st.aliens.length -1; ai >= 0; ai--) {
      const a = st.aliens[ai]
      if (!a.alive) continue
      // simple death if reaches bottom
      if (a.y + a.h >= st.player.y) {
        // game over
        setGameOver(true)
        setStarted(false)
      }
      // draw alien shape (pixel-ish)
      ctx.fillRect(a.x, a.y, a.w, a.h)
      ctx.clearRect(a.x+4, a.y+2, a.w-8, a.h-6) // create mouth hole
    }

    // collisions
    for (let i = st.bullets.length -1; i >= 0; i--) {
      const b = st.bullets[i]
      for (let j = 0; j < st.aliens.length; j++) {
        const a = st.aliens[j]
        if (!a.alive) continue
        if (b.x < a.x + a.w && b.x + b.w > a.x && b.y < a.y + a.h && b.y + b.h > a.y) {
          // hit
          a.alive = false
          st.bullets.splice(i,1)
          setScore(s => s + 10)
          break
        }
      }
    }

    // occasional alien shoots (not implemented heavy)
    if (Math.random() < 0.01) {
      // pick random alive alien
      const alive = st.aliens.filter(a=>a.alive)
      if (alive.length) {
        const shooter = alive[Math.floor(Math.random()*alive.length)]
        // alien bullet as falling rectangle
        st.bullets.push({ x: shooter.x + shooter.w/2 -2, y: shooter.y + shooter.h, w:4, h:6, friendly:false })
      }
    }

    // draw any alien bullets (friendly:false)
    // separate rendering loop to avoid mixing with player bullets; we treat bullets with friendly===false as downwards
    for (let i = st.bullets.length -1; i >= 0; i--) {
      const b = st.bullets[i]
      if (b.friendly === false) {
        b.y += 3
        ctx.fillRect(b.x, b.y, b.w, b.h)
        // check collision with player
        if (b.y + b.h >= st.player.y && b.x < st.player.x + st.player.w && b.x + b.w > st.player.x) {
          // hit player
          setGameOver(true)
          setStarted(false)
        }
        if (b.y > 240) st.bullets.splice(i,1)
      }
    }

    // draw CRT scanlines effect (subtle)
    ctx.fillStyle = 'rgba(0,0,0,0.06)'
    for (let y = 0; y < 240; y += 2) {
      ctx.fillRect(0, y, 320, 1)
    }

    if (gameOver) {
      // overlay game over text
      ctx.fillStyle = '#FF5555'
      ctx.font = '14px monospace'
      ctx.fillText('SUBJECT OBSERVED', 86, 110)
      ctx.fillText('PRESS [R] TO RESTART', 70, 135)
      ctx.fillStyle = '#7CFC00'
      ctx.fillText('SCORE: ' + String(score).padStart(4,'0'), 120, 155)
    }

    drawCanvasToScreen(ctx)
  }

  // draws the virtual canvas content inside the monitor area on screen
  function drawCanvasToScreen(ctxVirtual) {
    // we will render the virtual canvas onto an offscreen, then draw scaled inside the monitor element
    const canvas = canvasRef.current
    const container = containerRef.current
    const screen = document.getElementById('monitor-screen')
    if (!screen) return
    // get the bounding box of the monitor screen area
    const rect = screen.getBoundingClientRect()
    // create temporary image
    const dataURL = canvas.toDataURL()
    const img = new Image()
    img.src = dataURL
    img.onload = () => {
      // draw into the visible screen area (use CSS to fit)
      // we simply set as background-image of the screen div for crisp pixel scaling controlled by CSS
      screen.style.backgroundImage = `url(${dataURL})`
      screen.style.backgroundSize = 'contain'
      screen.style.backgroundRepeat = 'no-repeat'
      screen.style.backgroundPosition = 'center'
    }
  }

  return (
    <div ref={containerRef} className="page-root">
      <div className="monitor-wrap">
        <img src="/monitor.png" className="monitor-image" alt="monitor" />
        <div id="monitor-screen" className="monitor-screen"></div>
      </div>

      {/* hidden canvas (virtual 320x240) */}
      <canvas ref={canvasRef} style={{display:'none'}}></canvas>

      <div className="credits">
        <p>Use ← → to move — SPACE to shoot. Press SPACE to start.</p>
      </div>
    </div>
  )
}
