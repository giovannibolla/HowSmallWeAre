# HowSmallWeAre

<p>
  <a href="README.it.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/italiano-scuro.svg"><img align="right" src="docs/italiano-chiaro.svg" height="38" alt="Italiano"></picture></a>
  <a href="https://giovannibolla.github.io/HowSmallWeAre/"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/open-scuro.svg"><img src="docs/open-chiaro.svg" height="38" alt="Open HowSmallWeAre"></picture></a>
</p>

A continuous zoom from the edge of the observable universe down to Earth: 17 stops and 64 side trips among galaxies, nebulae, planets, moons, probes and satellites.
The interface and the content are in Italian.

![The starting point: the observable universe, with the next destinations and the scale bar](schermate/universo.jpg)

| | |
|---|---|
| ![Milky Way](schermate/via-lattea.jpg)<br>The Milky Way | ![Outer solar system](schermate/sistema-solare.jpg)<br>The outer solar system and its side trips |
| ![Saturn](schermate/saturno.jpg)<br>Saturn, photographed by Cassini | ![Earth](schermate/terra.jpg)<br>The arrival: Earth and its satellites |
| ![Quiz](schermate/quiz.jpg)<br>The quiz, on the Carina Nebula | ![Wikipedia article](schermate/wikipedia.jpg)<br>The Wikipedia article next to the image |

## Features

- **One zoom, real sizes**: every image has its real width in metres, so each stop sits inside the previous one.
- **Scale bar**: from the whole universe to one metre, each tick is 10 times smaller.
- **Wikipedia panel**: read the article of what you are looking at.
- **Quiz**: 71 questions, starting from the ones about the place you are visiting.
- **Search**, keyboard and touch controls.

## Run it

The site is made of static files only. To run it on your computer, serve the folder, for example with Python:

```
python -m http.server 5000
```

Then open http://localhost:5000. The images are included; internet is only needed for the Wikipedia articles.

## How it works

The page draws the images with WebGL 2 in plain JavaScript, with no framework and no server. All the content is in `dati/`, so stops and questions can be changed without touching the code.

The Python script `scarica_immagini.py` is only needed to update the images: it downloads them from Wikimedia Commons, crops them and writes the credits.

The [Italian README](README.it.md) covers all the controls and how to edit the content.

## Licence

Code, texts and quiz questions: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), see [LICENSE](LICENSE).

Images come from Wikimedia Commons and keep their own licences: author, licence and source are listed in `dati/crediti.json` and shown at every stop. The screenshots keep the same licences. Wikipedia articles are CC BY-SA 4.0.
