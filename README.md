# Steegle

Steegle is the personal portfolio of Nguyen Phan Nguyen, also known as Stephen.

This site presents my work across AI research, software engineering, data systems, creative technology, music, and storytelling. It is designed as a playful search-inspired portfolio that highlights my projects, work experience, life journey, and the kind of impact I want to build through AI.

## About Me

I am a Data Science student at Virginia Tech with interests spanning:

- AI engineering
- software engineering
- data science and analytics
- multimodal and agentic systems
- music, art, and creative technology

I enjoy building systems that connect research, product, and real-world use.

## Tech stack

<p>
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&amp;logo=javascript&amp;logoColor=20242B" alt="JavaScript" height="32">
  <img src="https://img.shields.io/badge/React-183A4B?style=flat-square&amp;logo=react&amp;logoColor=61DAFB" alt="React" height="32">
  <img src="https://img.shields.io/badge/Next.js-374357?style=flat-square&amp;logo=nextdotjs&amp;logoColor=FFFFFF" alt="Next.js" height="32">
  <img src="https://img.shields.io/badge/Tailwind%20CSS-15536B?style=flat-square&amp;logo=tailwindcss&amp;logoColor=92ECFF" alt="Tailwind CSS" height="32">
  <img src="https://img.shields.io/badge/Motion-514073?style=flat-square&amp;logo=framer&amp;logoColor=F5E6FF" alt="Motion" height="32">
  <img src="https://img.shields.io/badge/Three.js-374357?style=flat-square&amp;logo=threedotjs&amp;logoColor=FFFFFF" alt="Three.js" height="32">
  <img src="https://img.shields.io/badge/PostCSS-933720?style=flat-square&amp;logo=postcss&amp;logoColor=FFFFFF" alt="PostCSS" height="32">
  <img src="https://img.shields.io/badge/GitHub%20Actions-204D85?style=flat-square&amp;logo=githubactions&amp;logoColor=FFFFFF" alt="GitHub Actions" height="32">
  <img src="https://img.shields.io/badge/Vercel-374357?style=flat-square&amp;logo=vercel&amp;logoColor=FFFFFF" alt="Vercel" height="32">
</p>

The portfolio uses JavaScript, React, and Next.js. Tailwind CSS and PostCSS style the pages. Motion animates the interface, React Three Fiber renders the Three.js studio, and the Web Audio API powers the playable instruments and mixer.

Next.js exports a static site to `out/`. GitHub Actions deploys it to GitHub Pages, and Vercel also publishes from `main`.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production Build

```bash
npm run build
```

## Deploy

Push to `main` to deploy:

- GitHub Pages: `https://ngstephen1.github.io`
- Vercel: `https://steegle.vercel.app`

```bash
git add .
git commit -m "update portfolio"
git push origin main
```

## Acknowledgments

Thank you, Rumeza.

The studio window features a stabilized, color-graded excerpt and synchronized field audio from [Luigi Cataldi’s sunset beach footage](https://www.pexels.com/video/a-sunset-on-the-beach-with-waves-and-sand-20233052/), used under the [Pexels License](https://www.pexels.com/license/).
