# Mobile control prototypes

Start the Vite dev server with `npm run dev -- --host 0.0.0.0`. Open `/prototypes/mobile-controls/` on the server. On a phone connected to the same network, use the Network URL that Vite prints.

Tap **Launch**, then **Roll** to start driving. Use the three buttons at the top to switch layouts without restarting the run. Try holding a steering button and Jump or Brake with the other thumb.

| Layout | Steering | Other controls |
| --- | --- | --- |
| A · Corners | Low on opposite edges. Keeps the track clear in both orientations. | Roll and Brake stack above the left arrow. Jump sits above the right arrow. Pause is at the top left. |
| B · Midway | Compact buttons farther up on each edge. In portrait, they overlap the track edges. | A separate row below the arrows in portrait. In landscape, Jump and Brake are below the right arrow. |
| C · Edge pads | Tall edge buttons give your thumbs more room to land. In portrait, they cover more of the outer lanes than Midway. | Same placement as Midway. |

[Screenshots in portrait](portrait.jpg) · [Screenshots in landscape](landscape.jpg)

These are review prototypes. They reuse the game and leave its default controls and production build unchanged.
