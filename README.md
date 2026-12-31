# Orbital Roll

A browser arcade racer: roll an orb down a five-lane track floating in space, use the coloured tiles, jump the gaps and beat the clock. Inspired by the 1986 home-computer classic *Trailblazer*; all names, art and courses are original.

**Play:** https://nagypalg.github.io/orbital-roll/

## Controls

**Phone or tablet:** Tap **Launch**, then **Roll** to accelerate. Tap Roll again to coast. The steering arrows sit at the bottom left and right. **Roll** and **Brake** are above the left arrow, and **Jump** is above the right arrow. Hold Brake to slow down or Jump to gain more height. Tap **Pause** in the top left to resume or restart the course. Turn your phone sideways for a larger view of the track.

On supported browsers, the first **Launch** tap enters fullscreen. Browsers require a tap or click before the game can enter fullscreen. If fullscreen is unavailable or blocked, the game still starts.

**Keyboard:**

| Key | Action |
|---|---|
| ← → | Steer |
| ↑ ↓ | Speed up / slow down |
| Space / Enter | Jump (hold for higher) |
| P / Esc | Pause |
| R | Restart the course |

## Rules

- 7 jumps per course; unused jumps carry over, up to 9.
- The clock starts when you leave the start pad. Leftover time carries into the next course.
- Run out of time and the game is over.

| Tile | Effect |
|---|---|
| Green | Boost |
| Red | Drag (slows you down) |
| Blue | Launcher (free jump) |
| Purple | Bumper (knocks you back) |
| Amber | Mirror (left/right swapped) |
| White | Warp (top speed until you crash) |
| Black gap | Hole |

## Development

```bash
npm install
npm run dev      # local dev server
npm test         # rules, physics and course-solvability tests
npm run build    # static site in dist/
```

To test the touch layout and first-tap fullscreen on desktop, open <http://localhost:5173/?touch> and click **Launch**.

## License

[MIT](LICENSE) © 2026 Gabor Nagypal
