# Orbital Roll

A browser arcade racer: roll an orb down a five-lane track floating in space, use the coloured tiles, jump the gaps and beat the clock. Inspired by the 1986 home-computer classic *Trailblazer*; all names, art and courses are original.

**Play:** https://nagypalg.github.io/orbital-roll/

## Controls

**Phone or tablet:** Tap **Launch**, then **Roll** to keep accelerating without holding a button. Tap Roll again to coast. Hold **Brake** to slow down. Hold ◀ or ▶ to steer while tapping **Jump** with your other thumb. Hold Jump for more height. Tap **Pause** to resume or restart the course. Turn your phone sideways for a larger view of the track.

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

## License

[MIT](LICENSE) © 2026 Gabor Nagypal
