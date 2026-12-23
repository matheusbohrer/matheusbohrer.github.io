# matheusbohrer.github.io

My portfolio website: [matheusbohrer.github.io](https://matheusbohrer.github.io)

![First screen: a dark museum hall with a dinosaur skeleton and the Watchman](docs/preview.jpg)

Built with Claude Code. It is plain HTML, CSS and JavaScript, with no libraries and no build step.

## The hall on the first screen

You light the hall with your cursor or finger. The Watchman, a monster from [our Roblox game](https://www.roblox.com/games/138287666250284), moves only while your light is off him.

- The hall and the Watchman's four poses were rendered once in Blender from the game's models, as color, surface direction and depth images.
- [`js/hall.js`](js/hall.js) relights those images on every frame in WebGL. Shadows come from following each light ray through the depth image, at half size, and are then smoothed without crossing edges.
- The 3D models are not in this repository, and the hall images come to about 700 KB.
- Without WebGL, or with reduced motion turned on, visitors see a still picture.

## Two things to try

- **Repair dial:** a timing bug I found while playing the game, with its rules before and after the fix.
- **MQTT boards:** a simulation of the four ESP32 boards from [FerroviaX-IoT](https://github.com/matheusbohrer/FerroviaX-IoT). Topics and lights follow the firmware.

## Run it

```bash
python3 -m http.server
```

Then open <http://localhost:8000>.

## Credits

The fonts are League Gothic and Libre Franklin, under the [SIL Open Font License](fonts/OFL.txt). Game art and models belong to The Watchman's team. The land outlines on the map come from Natural Earth.
